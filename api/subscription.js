/**
 * KIVO MATIQUE — API Abonnement (/api/subscription)
 * Lecture seule du forfait actif depuis la base de données.
 */

const { authenticateUser, supabaseFetch } = require('./_lib/supabase');
const { getUserSubscription, countMonthlyDocuments, countClients, countTeamMembers } = require('./_lib/quota');
const { validatePromoCode, applyFreePromoActivation } = require('./_lib/promo');
const caisseSubHandler = require('./_lib/caisse-subscription');
const plansConfig = require('../js/plans.config');

module.exports = async function handler(req, res) {
  // Réécriture /api/caisse/subscription -> /api/subscription?__op=caisse (limite 12 fonctions Hobby)
  if ((req.query && req.query.__op === 'caisse') || String(req.url || '').split('?')[0].endsWith('/api/caisse/subscription')) {
    return caisseSubHandler(req, res);
  }

  const auth = await authenticateUser(req);
  if (!auth || !auth.user) {
    return res.status(401).json({ error: 'Non authentifié' });
  }
  const userId = auth.user.id;
  const userEmail = auth.user.email || '';

  // Actions abonnement : résiliation, reprise, code promo, passage volontaire à Gratuit.
  if (req.method === 'POST') {
    const body = req.body || {};
    const action = String(body.action || '');
    const workspace = String(body.workspace || 'personal').toLowerCase().trim();

    if (workspace === 'company') {
      return res.status(403).json({
        error: 'L\'abonnement est géré par le propriétaire de l\'entreprise.'
      });
    }

    if (action === 'preview_promo' || action === 'redeem_promo') {
      const promo = validatePromoCode(body.code, {
        userEmail,
        requestedPlan: body.planId,
        requestedCycle: body.cycle
      });
      if (!promo.valid) {
        return res.status(400).json({ error: promo.error });
      }

      if (action === 'preview_promo') {
        return res.status(200).json({
          success: true,
          valid: true,
          code: promo.code,
          planId: promo.planId,
          planName: promo.planName,
          cycle: promo.cycle,
          discountPercent: promo.discountPercent,
          isFreeActivation: promo.isFreeActivation,
          originalAmount: promo.originalAmount,
          finalAmount: promo.finalAmount,
          label: promo.label
        });
      }

      // redeem_promo
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        return res.status(500).json({ error: 'Configuration serveur incomplète.' });
      }

      if (!promo.isFreeActivation) {
        return res.status(200).json({
          success: true,
          activated: false,
          requiresPayment: true,
          code: promo.code,
          planId: promo.planId,
          planName: promo.planName,
          cycle: promo.cycle,
          discountPercent: promo.discountPercent,
          originalAmount: promo.originalAmount,
          finalAmount: promo.finalAmount,
          message: `Code promo ${promo.code} appliqué (-${promo.discountPercent}%). Poursuivez vers le paiement.`
        });
      }

      const currentSub = await getUserSubscription(userId).catch(() => null);
      const activation = await applyFreePromoActivation(userId, promo, currentSub);
      if (!activation.ok) {
        return res.status(500).json({ error: activation.error || 'Activation impossible.' });
      }

      return res.status(200).json({
        success: true,
        activated: true,
        requiresPayment: false,
        code: promo.code,
        planId: activation.planId,
        planName: activation.planName,
        cycle: activation.cycle,
        periodEnd: activation.periodEnd,
        message: `Code promo ${promo.code} validé ! Votre forfait ${activation.planName} est activé (100 % offert).`
      });
    }

    if (action === 'downgrade_to_free') {
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        return res.status(500).json({ error: 'Configuration serveur incomplète.' });
      }
      const bRes = await supabaseFetch(
        `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1`
      );
      const settings = (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) ? bRes.data[0] : null;
      if (!settings) {
        return res.status(200).json({
          success: true,
          plan: 'gratuit',
          message: 'Vous êtes déjà sur le forfait Gratuit. Toutes vos données sont conservées.'
        });
      }

      const oldPlan = plansConfig.normalizePlanId(settings.current_plan || settings.subscription_tier);
      const nowIso = new Date().toISOString();
      const downgradePayloads = [
        {
          current_plan: 'gratuit',
          subscription_tier: 'gratuit',
          subscription_status: 'active',
          extra_seats: 0,
          cancel_at_period_end: false,
          plan_expires_at: null,
          plan_period_end: null,
          updated_at: nowIso
        },
        {
          current_plan: 'gratuit',
          subscription_tier: 'gratuit',
          subscription_status: 'active',
          plan_expires_at: null,
          updated_at: nowIso
        },
        {
          current_plan: 'gratuit',
          plan_expires_at: null
        }
      ];

      let patchRes = null;
      for (const payload of downgradePayloads) {
        patchRes = await supabaseFetch(
          `/business_settings?id=eq.${encodeURIComponent(settings.id)}`,
          {
            method: 'PATCH',
            headers: { 'Prefer': 'return=representation' },
            body: payload
          }
        );
        if (patchRes.status >= 200 && patchRes.status < 300) break;
      }

      if (!patchRes || patchRes.status < 200 || patchRes.status >= 300) {
        return res.status(500).json({ error: 'Impossible de passer au forfait Gratuit pour le moment.' });
      }

      if (oldPlan === 'business') {
        await supabaseFetch(
          `/team_members?user_id=eq.${encodeURIComponent(userId)}&status=neq.suspended`,
          {
            method: 'PATCH',
            body: { status: 'suspended', updated_at: nowIso }
          }
        ).catch(() => {});
      }

      return res.status(200).json({
        success: true,
        plan: 'gratuit',
        message: 'Vous êtes repassé au forfait Gratuit sans perdre aucune donnée.'
      });
    }

    if (action !== 'cancel_at_period_end' && action !== 'resume') {
      return res.status(400).json({ error: 'Action inconnue.' });
    }

    const bRes = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1`
    );
    const settings = (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) ? bRes.data[0] : null;
    if (!settings) {
      return res.status(404).json({ error: 'Aucun abonnement à modifier.' });
    }

    const planId = plansConfig.normalizePlanId(settings.current_plan || settings.subscription_tier);
    if (planId === 'gratuit') {
      return res.status(400).json({ error: 'Le forfait Gratuit ne nécessite aucune résiliation.' });
    }

    const cancel = action === 'cancel_at_period_end';
    const patch = await supabaseFetch(
      `/business_settings?id=eq.${encodeURIComponent(settings.id)}`,
      {
        method: 'PATCH',
        headers: { 'Prefer': 'return=representation' },
        body: {
          cancel_at_period_end: cancel,
          updated_at: new Date().toISOString()
        }
      }
    );

    if (patch.status < 200 || patch.status >= 300) {
      console.error('[Subscription] Échec mise à jour résiliation:', patch.status, JSON.stringify(patch.data || {}));
      return res.status(500).json({ error: 'Impossible de mettre à jour l\'abonnement.' });
    }

    return res.status(200).json({
      success: true,
      cancelAtPeriodEnd: cancel,
      message: cancel
        ? 'Résiliation programmée : vos accès restent actifs jusqu\'à la fin de la période en cours.'
        : 'Résiliation annulée : votre abonnement sera renouvelé normalement.'
    });
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Méthode non autorisée.' });
  }

  const sub = await getUserSubscription(userId);
  const monthlyDocs = await countMonthlyDocuments(userId);
  const clientsCount = await countClients(userId);
  const membersCount = await countTeamMembers(userId);

  let paymentsHistory = [];
  try {
    const payRes = await supabaseFetch(
      `/subscription_payments?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=20`
    );
    if (payRes.status === 200 && Array.isArray(payRes.data)) {
      paymentsHistory = payRes.data;
    }
  } catch (_) {}

  let daysUntilExpiry = null;
  if (sub.periodEnd && sub.planDef.id !== 'gratuit') {
    const endMs = new Date(sub.periodEnd).getTime();
    if (!isNaN(endMs)) {
      daysUntilExpiry = Math.ceil((endMs - Date.now()) / (24 * 60 * 60 * 1000));
    }
  }

  return res.status(200).json({
    plan: sub.planDef.id,
    planName: sub.planDef.name,
    planCode: sub.planDef.code,
    cycle: sub.cycle,
    status: sub.status,
    isExpired: sub.isExpired,
    isPastDue: sub.isPastDue,
    isInGracePeriod: sub.isInGracePeriod,
    graceDaysLeft: sub.graceDaysLeft,
    daysUntilExpiry,
    periodStart: sub.periodStart,
    periodEnd: sub.periodEnd,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    extraSeats: sub.extraSeats,
    totalSeats: sub.planDef.id === 'business' ? (5 + sub.extraSeats) : 1,
    currentSeats: membersCount,
    usage: {
      documentsThisMonth: monthlyDocs,
      documentsLimit: sub.planDef.limits.docsPerMonth,
      clientsCount: clientsCount,
      clientsLimit: sub.planDef.limits.maxClients
    },
    paymentsHistory
  });
};
