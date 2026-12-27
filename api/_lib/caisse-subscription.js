/**
 * KIVO CAISSE — API Abonnement Mensuel & Config Externe (/api/caisse/subscription)
 * - Global au compte propriétaire (jamais lié à une seule entreprise).
 * - Aucun tarif codé en dur : lit `caisse_config` (Supabase) puis `js/caisse-config.js`.
 * - Supporte un mode test/validation manuelle configurable (`allowManualTestActivation`).
 */

const crypto = require('crypto');
const { authenticateUser, supabaseFetch } = require('../_lib/supabase');
const caisseConfig = require('../../js/caisse-config');

async function loadExternalCaissePricing() {
  const base = Object.assign({}, caisseConfig.subscription || {});
  try {
    const r = await supabaseFetch('/caisse_config?key=eq.subscription_pricing&limit=1');
    if (r.status === 200 && Array.isArray(r.data) && r.data[0] && r.data[0].value) {
      return Object.assign({}, base, r.data[0].value);
    }
  } catch (_) {}
  return base;
}

async function resolveOwnerUserId(authUserId, requestedScopeId) {
  const reqScope = String(requestedScopeId || '').trim();
  if (!reqScope || reqScope === authUserId) {
    return { ownerUserId: authUserId, isMember: false };
  }
  try {
    const tmRes = await supabaseFetch(
      `/team_members?user_id=eq.${encodeURIComponent(reqScope)}&member_user_id=eq.${encodeURIComponent(authUserId)}&status=eq.active&limit=1&select=permissions`
    );
    if (tmRes.status === 200 && Array.isArray(tmRes.data) && tmRes.data[0]) {
      const perms = tmRes.data[0].permissions || {};
      if (perms.caisse === true) {
        return { ownerUserId: reqScope, isMember: true };
      }
    }
  } catch (_) {}
  return { ownerUserId: authUserId, isMember: false };
}

function computeStatus(subRow, pricing) {
  const now = Date.now();
  const graceDays = Number(pricing.graceDays) || 3;
  const warnDays = Number(pricing.warningDaysBeforeExpiry) || 5;
  if (!subRow || !subRow.period_end) {
    return {
      status: 'inactive',
      isActive: false,
      isExpired: false,
      isInGrace: false,
      needsRenewal: false,
      daysLeft: 0,
      periodStart: null,
      periodEnd: null,
      isTest: false
    };
  }
  const endMs = Date.parse(subRow.period_end);
  if (isNaN(endMs)) {
    return {
      status: 'inactive',
      isActive: false,
      isExpired: false,
      isInGrace: false,
      needsRenewal: false,
      daysLeft: 0,
      periodStart: subRow.period_start || null,
      periodEnd: null,
      isTest: !!subRow.is_test
    };
  }
  const graceEndMs = endMs + graceDays * 24 * 60 * 60 * 1000;
  const daysLeft = Math.ceil((endMs - now) / (24 * 60 * 60 * 1000));
  const isPaidActive = now <= endMs;
  const isInGrace = !isPaidActive && now <= graceEndMs;
  const isActive = isPaidActive || isInGrace;
  const needsRenewal = (isPaidActive && daysLeft <= warnDays) || isInGrace;
  let status = 'expired';
  if (isPaidActive) status = needsRenewal ? 'expiring_soon' : 'active';
  else if (isInGrace) status = 'grace';

  return {
    status: status,
    isActive: isActive,
    isExpired: !isActive,
    isInGrace: isInGrace,
    needsRenewal: needsRenewal,
    daysLeft: Math.max(0, daysLeft),
    periodStart: subRow.period_start || null,
    periodEnd: subRow.period_end,
    isTest: !!subRow.is_test
  };
}

module.exports = async function handler(req, res) {
  const auth = await authenticateUser(req);
  if (!auth || !auth.user) {
    return res.status(401).json({ error: 'Non authentifié' });
  }
  const authUserId = auth.user.id;
  const scopeParam = (req.query && req.query.scope) || (req.body && req.body.scope) || '';
  const { ownerUserId, isMember } = await resolveOwnerUserId(authUserId, scopeParam);
  const pricing = await loadExternalCaissePricing();

  if (req.method === 'GET') {
    let subRow = null;
    let schemaReady = true;
    try {
      const sRes = await supabaseFetch(`/caisse_subscriptions?user_id=eq.${encodeURIComponent(ownerUserId)}&limit=1`);
      if (sRes.status === 200 && Array.isArray(sRes.data)) {
        subRow = sRes.data[0] || null;
      } else if (sRes.status === 404 || sRes.status === 400) {
        schemaReady = false;
      }
    } catch (_) {
      schemaReady = false;
    }

    let paymentsHistory = [];
    if (schemaReady && !isMember) {
      try {
        const pRes = await supabaseFetch(
          `/caisse_payments?user_id=eq.${encodeURIComponent(ownerUserId)}&order=created_at.desc&limit=15`
        );
        if (pRes.status === 200 && Array.isArray(pRes.data)) {
          paymentsHistory = pRes.data;
        }
      } catch (_) {}
    }

    const computed = computeStatus(subRow, pricing);
    return res.status(200).json({
      schemaReady,
      isMember,
      ownerUserId,
      pricing: {
        monthlyPrice: Number(pricing.monthlyPrice) || 4900,
        currency: pricing.currency || 'FCFA',
        gatewayCurrency: pricing.gatewayCurrency || 'XAF',
        periodDays: Number(pricing.periodDays) || 30,
        graceDays: Number(pricing.graceDays) || 3,
        warningDaysBeforeExpiry: Number(pricing.warningDaysBeforeExpiry) || 5,
        priceStatusNote: pricing.priceStatusNote || pricing.note || '',
        allowManualTestActivation: pricing.allowManualTestActivation !== false
      },
      subscription: computed,
      paymentsHistory
    });
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const action = String(body.action || '').trim();
    if (isMember) {
      return res.status(403).json({ error: 'Seul le compte propriétaire gère l’abonnement caisse.' });
    }
    if (action !== 'activate_test' && action !== 'renew_test') {
      return res.status(400).json({ error: 'Action non prise en charge.' });
    }
    if (pricing.allowManualTestActivation === false) {
      return res.status(403).json({ error: 'Le mode test manuel est désactivé sur ce serveur.' });
    }
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(500).json({ error: 'Configuration serveur incomplète.' });
    }

    const now = new Date();
    let existing = null;
    try {
      const curRes = await supabaseFetch(`/caisse_subscriptions?user_id=eq.${encodeURIComponent(authUserId)}&limit=1`);
      if (curRes.status === 200 && Array.isArray(curRes.data)) existing = curRes.data[0] || null;
      else if (curRes.status >= 400) {
        return res.status(500).json({ error: 'Tables caisse_subscriptions absentes : exécutez KIVO_CAISSE_SCHEMA.sql dans Supabase.' });
      }
    } catch (e) {
      return res.status(500).json({ error: 'Erreur lecture abonnement caisse.' });
    }

    const curEnd = existing && existing.period_end ? new Date(existing.period_end) : null;
    const baseStart = (curEnd && !isNaN(curEnd.getTime()) && curEnd > now) ? curEnd : now;
    const periodDays = Number(pricing.periodDays) || 30;
    const nextEnd = new Date(baseStart.getTime() + periodDays * 24 * 60 * 60 * 1000);
    const periodStartIso = (existing && existing.period_start && curEnd && curEnd > now) ? existing.period_start : now.toISOString();
    const refId = 'test-caisse-' + crypto.randomUUID();
    const monthlyPrice = Number(pricing.monthlyPrice) || 4900;
    const gatewayCur = pricing.gatewayCurrency || 'XAF';

    await supabaseFetch('/caisse_payments', {
      method: 'POST',
      body: {
        id: refId,
        user_id: authUserId,
        amount: monthlyPrice,
        currency: gatewayCur,
        cycle: 'monthly',
        status: 'succeeded',
        is_test: true,
        metadata: { mode: 'manual_test', action: action },
        created_at: now.toISOString(),
        updated_at: now.toISOString()
      }
    }).catch(() => {});

    const upsertRes = await supabaseFetch('/caisse_subscriptions?on_conflict=user_id', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
      body: {
        user_id: authUserId,
        status: 'active',
        plan_code: 'caisse_monthly',
        monthly_price: monthlyPrice,
        currency: gatewayCur,
        period_start: periodStartIso,
        period_end: nextEnd.toISOString(),
        last_payment_ref: refId,
        is_test: true,
        updated_at: now.toISOString()
      }
    });

    if (upsertRes.status < 200 || upsertRes.status >= 300) {
      return res.status(500).json({ error: 'Impossible d’enregistrer l’activation test de la caisse.' });
    }

    const saved = Array.isArray(upsertRes.data) ? upsertRes.data[0] : upsertRes.data;
    return res.status(200).json({
      success: true,
      isTest: true,
      message: 'Abonnement KIVO Caisse activé (mode test — ' + periodDays + ' jours).',
      subscription: computeStatus(saved || { period_start: periodStartIso, period_end: nextEnd.toISOString(), is_test: true }, pricing)
    });
  }

  return res.status(405).json({ error: 'Méthode non autorisée.' });
};
