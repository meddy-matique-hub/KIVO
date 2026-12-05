/**
 * KIVO MATIQUE — API Abonnement (/api/subscription)
 * Lecture seule du forfait actif depuis la base de données.
 */

const { authenticateUser, supabaseFetch } = require('./_lib/supabase');
const { getUserSubscription, countMonthlyDocuments, countClients, countTeamMembers } = require('./_lib/quota');
const plansConfig = require('../js/plans.config');

module.exports = async function handler(req, res) {
  const auth = await authenticateUser(req);
  if (!auth || !auth.user) {
    return res.status(401).json({ error: 'Non authentifié' });
  }
  const userId = auth.user.id;

  // Résiliation / reprise de l'abonnement à la fin de la période.
  if (req.method === 'POST') {
    const action = String((req.body && req.body.action) || '');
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
