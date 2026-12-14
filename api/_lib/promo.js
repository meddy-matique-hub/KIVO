/**
 * KIVO MATIQUE — Gestion serveur des codes promo
 * Source de vérité stricte : variable d'environnement KIVO_PROMO_CODES (jamais côté client).
 *
 * Formats supportés pour KIVO_PROMO_CODES :
 *  1) JSON objet :
 *     {"MONCODE":{"plan":"business","cycle":"annual","discount":100},"PROMO50":{"plan":"any","discount":50}}
 *  2) JSON tableau :
 *     [{"code":"MONCODE","plan":"business","cycle":"monthly","discount":100}]
 *  3) Texte simple (virgules / points-virgules / retours ligne) :
 *     MONCODE100,PROFREE=pro:monthly:100,PROMO50=any:monthly:50
 *     (un code seul sans « = » active Business 100 % sur le cycle choisi)
 */

const { supabaseFetch } = require('./supabase');
const plansConfig = require('../../js/plans.config');

function normalizeCode(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

function normalizeCycle(raw) {
  const c = String(raw || '').toLowerCase().trim();
  if (c === 'annual' || c === 'yearly' || c === 'year' || c === 'an') return 'annual';
  if (c === 'monthly' || c === 'month' || c === 'mois') return 'monthly';
  return null;
}

function normalizePromoEntry(codeKey, cfg) {
  const code = normalizeCode(codeKey);
  if (!code) return null;

  const obj = (cfg && typeof cfg === 'object') ? cfg : {};
  const rawPlan = String(obj.plan || obj.tier || 'any').toLowerCase().trim();
  const plan = (rawPlan === 'pro' || rawPlan === 'business') ? rawPlan : 'any';
  const cycle = normalizeCycle(obj.cycle);
  let discount = Number(obj.discount ?? obj.discountPercent ?? obj.percent ?? 100);
  if (!Number.isFinite(discount) || discount <= 0) discount = 100;
  if (discount > 100) discount = 100;
  discount = Math.round(discount);

  const allowedEmails = Array.isArray(obj.allowedEmails || obj.emails)
    ? (obj.allowedEmails || obj.emails).map(e => String(e || '').trim().toLowerCase()).filter(Boolean)
    : [];

  const expiresAt = obj.expiresAt || obj.expires_at || null;
  const label = obj.label ? String(obj.label).trim() : '';

  return {
    code,
    plan,
    cycle,
    discount,
    allowedEmails,
    expiresAt,
    label
  };
}

function parsePromoCodes(rawInput) {
  const raw = String(rawInput !== undefined ? rawInput : (process.env.KIVO_PROMO_CODES || '')).trim();
  const map = new Map();
  if (!raw) return map;

  if (raw.startsWith('{') || raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && item.code) {
            const entry = normalizePromoEntry(item.code, item);
            if (entry) map.set(entry.code, entry);
          }
        }
        return map;
      }
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          const entry = normalizePromoEntry(k, typeof v === 'number' ? { discount: v } : v);
          if (entry) map.set(entry.code, entry);
        }
        return map;
      }
    } catch (err) {
      console.warn('[Promo] KIVO_PROMO_CODES JSON invalide, fallback texte:', err.message);
    }
  }

  // Format texte simple : CODE ou CODE=plan:cycle:discount
  const tokens = raw.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
  for (const token of tokens) {
    const eqIdx = token.indexOf('=');
    if (eqIdx === -1) {
      const entry = normalizePromoEntry(token, { plan: 'any', discount: 100 });
      if (entry) map.set(entry.code, entry);
      continue;
    }
    const codePart = token.slice(0, eqIdx).trim();
    const specPart = token.slice(eqIdx + 1).trim();
    const parts = specPart.split(':').map(p => p.trim());
    let plan = 'any';
    let cycle = null;
    let discount = 100;
    for (const p of parts) {
      if (!p) continue;
      const lower = p.toLowerCase();
      if (lower === 'pro' || lower === 'business' || lower === 'any' || lower === 'all') {
        plan = (lower === 'all') ? 'any' : lower;
      } else if (normalizeCycle(lower)) {
        cycle = normalizeCycle(lower);
      } else if (/^\d{1,3}%?$/.test(lower)) {
        discount = parseInt(lower.replace('%', ''), 10);
      }
    }
    const entry = normalizePromoEntry(codePart, { plan, cycle, discount });
    if (entry) map.set(entry.code, entry);
  }

  return map;
}

function validatePromoCode(rawCode, options = {}) {
  const code = normalizeCode(rawCode);
  if (!code) {
    return { valid: false, error: 'Veuillez saisir un code promo.' };
  }

  const codesMap = parsePromoCodes(options.rawEnv);
  if (codesMap.size === 0) {
    return { valid: false, error: 'Aucun code promo actif n\'est configuré sur le serveur.' };
  }

  const entry = codesMap.get(code);
  if (!entry) {
    return { valid: false, error: 'Ce code promo est invalide ou n\'existe pas.' };
  }

  if (entry.expiresAt) {
    const exp = new Date(entry.expiresAt);
    if (!isNaN(exp.getTime()) && exp < new Date()) {
      return { valid: false, error: 'Ce code promo a expiré.' };
    }
  }

  const userEmail = String(options.userEmail || '').trim().toLowerCase();
  if (entry.allowedEmails.length > 0 && (!userEmail || !entry.allowedEmails.includes(userEmail))) {
    return { valid: false, error: 'Ce code promo n\'est pas autorisé pour ce compte.' };
  }

  const reqPlan = String(options.requestedPlan || '').toLowerCase().trim();
  let resolvedPlan = entry.plan;
  if (resolvedPlan === 'any') {
    resolvedPlan = (reqPlan === 'pro' || reqPlan === 'business') ? reqPlan : 'business';
  } else if (reqPlan && (reqPlan === 'pro' || reqPlan === 'business') && reqPlan !== resolvedPlan) {
    const label = resolvedPlan === 'business' ? 'Business' : 'Pro';
    return { valid: false, error: `Ce code promo est valable uniquement pour le forfait ${label}.` };
  }

  const reqCycle = normalizeCycle(options.requestedCycle);
  const resolvedCycle = entry.cycle || reqCycle || 'monthly';
  const planDef = plansConfig.getPlan(resolvedPlan);

  const originalAmount = resolvedCycle === 'annual' ? planDef.pricing.annual : planDef.pricing.monthly;
  const finalAmount = entry.discount >= 100
    ? 0
    : Math.max(100, Math.round(originalAmount * (100 - entry.discount) / 100));

  return {
    valid: true,
    code: entry.code,
    planId: resolvedPlan,
    planName: planDef.name,
    cycle: resolvedCycle,
    discountPercent: entry.discount,
    isFreeActivation: entry.discount >= 100,
    originalAmount,
    finalAmount,
    label: entry.label || (entry.discount >= 100 ? '100 % offert' : `-${entry.discount}%`)
  };
}

/**
 * Active immédiatement un forfait Pro ou Business à 100 % via code promo.
 */
async function applyFreePromoActivation(userId, promo, currentSub = null) {
  const now = new Date();
  const planId = promo.planId === 'business' ? 'business' : 'pro';
  const cycle = promo.cycle === 'annual' ? 'annual' : 'monthly';
  const dbPlan = planId === 'business' ? 'Business' : 'Pro';

  const bRes = await supabaseFetch(
    `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1`
  );
  const settings = (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) ? bRes.data[0] : null;

  const existingPlan = currentSub ? currentSub.planId : plansConfig.normalizePlanId(settings && (settings.current_plan || settings.subscription_tier));
  const existingEndRaw = settings && (settings.plan_expires_at || settings.plan_period_end);
  const existingEnd = existingEndRaw ? new Date(existingEndRaw) : null;
  const shouldExtend = existingPlan === planId && existingEnd && !isNaN(existingEnd.getTime()) && existingEnd > now;

  const periodStart = shouldExtend ? existingEnd : now;
  const periodEndIso = plansConfig.calculatePeriodEnd(periodStart.toISOString(), cycle);

  const fullPayload = {
    current_plan: dbPlan,
    subscription_tier: dbPlan,
    subscription_cycle: cycle,
    plan_period_start: periodStart.toISOString(),
    plan_expires_at: periodEndIso,
    plan_period_end: periodEndIso,
    subscription_status: 'active',
    cancel_at_period_end: false,
    updated_at: now.toISOString()
  };

  const payloads = [
    fullPayload,
    {
      current_plan: dbPlan,
      subscription_tier: dbPlan,
      plan_expires_at: periodEndIso,
      plan_period_end: periodEndIso,
      subscription_status: 'active',
      updated_at: now.toISOString()
    },
    {
      current_plan: dbPlan,
      subscription_tier: dbPlan,
      plan_expires_at: periodEndIso,
      updated_at: now.toISOString()
    },
    {
      current_plan: dbPlan,
      plan_expires_at: periodEndIso
    }
  ];

  let writeRes = null;
  for (const payload of payloads) {
    writeRes = (settings && settings.id)
      ? await supabaseFetch(`/business_settings?id=eq.${encodeURIComponent(settings.id)}`, {
        method: 'PATCH',
        headers: { 'Prefer': 'return=representation' },
        body: payload
      })
      : await supabaseFetch('/business_settings', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: { user_id: userId, ...payload }
      });

    if (writeRes.status >= 200 && writeRes.status < 300) break;
  }

  if (!writeRes || writeRes.status < 200 || writeRes.status >= 300) {
    return {
      ok: false,
      error: 'Impossible d\'activer le forfait dans la base de données.'
    };
  }

  // Réactiver les membres suspendus si passage à Business
  if (planId === 'business' && existingPlan !== 'business') {
    await supabaseFetch(
      `/team_members?user_id=eq.${encodeURIComponent(userId)}&status=eq.suspended`,
      {
        method: 'PATCH',
        body: { status: 'active', updated_at: now.toISOString() }
      }
    ).catch(() => {});
  }

  // Historique non bloquant dans subscription_payments
  try {
    const crypto = require('crypto');
    await supabaseFetch('/subscription_payments', {
      method: 'POST',
      body: {
        id: crypto.randomUUID(),
        user_id: userId,
        plan: dbPlan,
        cycle: cycle === 'annual' ? 'yearly' : 'monthly',
        amount: 0,
        currency: 'XAF',
        status: 'succeeded',
        provider_payment_id: `PROMO_${promo.code}`,
        updated_at: now.toISOString()
      }
    });
  } catch (_) {}

  return {
    ok: true,
    planId,
    planName: promo.planName,
    cycle,
    periodEnd: periodEndIso
  };
}

module.exports = {
  normalizeCode,
  parsePromoCodes,
  validatePromoCode,
  applyFreePromoActivation
};
