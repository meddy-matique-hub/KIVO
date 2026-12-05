/**
 * KIVO MATIQUE — Espace de travail de l'utilisateur (/api/team/me)
 *
 * Détermine si l'utilisateur connecté est :
 * - propriétaire de son propre espace (rôle « owner ») ;
 * - membre actif d'une équipe Business (rôle « member »), auquel cas toutes
 *   les données doivent être lues/écrites dans l'espace du propriétaire.
 *
 * Le client utilise `ownerId` pour scoper ses requêtes Supabase.
 */

const { authenticateUser, supabaseFetch } = require('../_lib/supabase');
const plansConfig = require('../../js/plans.config');

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const auth = await authenticateUser(req);
  if (!auth || !auth.user) {
    return res.status(401).json({ error: 'Non authentifié' });
  }

  const userId = auth.user.id;
  const userEmail = normalizeEmail(auth.user.email);

  // 1) Réglages personnels éventuels
  //    Colonnes non sensibles uniquement : le client les utilise pour l'affichage
  //    (identité, marque, forfait). Aucun secret de paiement n'est exposé.
  const SAFE_SETTINGS_COLUMNS = [
    'id', 'company_name', 'owner', 'email', 'phone', 'website', 'industry',
    'country', 'currency', 'default_vat_rate', 'address', 'fiscal_id',
    'logo_url', 'invoice_prefix', 'quote_prefix', 'next_invoice_number',
    'next_quote_number', 'current_plan', 'subscription_tier',
    'subscription_status', 'subscription_cycle', 'plan_expires_at',
    'plan_period_end', 'plan_period_start', 'extra_seats',
    'cancel_at_period_end', 'visual_template', 'primary_color',
    'secondary_color', 'logo_size', 'logo_position', 'invoice_page_size',
    'custom_templates', 'onboarding_completed', 'created_at'
  ].join(',');

  let ownSettings = null;
  try {
    const ownRes = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1&select=${SAFE_SETTINGS_COLUMNS}`
    );
    if (ownRes.status === 200 && Array.isArray(ownRes.data) && ownRes.data[0]) {
      ownSettings = ownRes.data[0];
    }
  } catch (_) {}

  const ownPlan = ownSettings
    ? plansConfig.normalizePlanId(ownSettings.current_plan || ownSettings.subscription_tier)
    : 'gratuit';

  // 2) Appartenance à une équipe (invitation acceptée)
  let membership = null;
  try {
    const memRes = await supabaseFetch(
      `/team_members?member_user_id=eq.${encodeURIComponent(userId)}&status=eq.active&order=accepted_at.desc&limit=1`
    );
    if (memRes.status === 200 && Array.isArray(memRes.data) && memRes.data[0]) {
      membership = memRes.data[0];
    }
  } catch (_) {}

  // Un propriétaire qui a déjà un forfait payant garde son propre espace.
  // Sinon, une appartenance active fait de lui un membre de l'entreprise.
  if (membership && ownPlan === 'gratuit') {
    let ownerSettings = null;
    try {
      const bRes = await supabaseFetch(
        `/business_settings?user_id=eq.${encodeURIComponent(membership.user_id)}&order=created_at.desc&limit=1&select=${SAFE_SETTINGS_COLUMNS}`
      );
      if (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) {
        ownerSettings = bRes.data[0];
      }
    } catch (_) {}

    const evaluation = plansConfig.evaluateSubscriptionStatus({
      plan: ownerSettings && (ownerSettings.current_plan || ownerSettings.subscription_tier),
      period_end: ownerSettings && (ownerSettings.plan_expires_at || ownerSettings.plan_period_end),
      status: ownerSettings && ownerSettings.subscription_status
    });

    if (evaluation.effectivePlan !== 'business' || evaluation.isExpired) {
      return res.status(200).json({
        role: 'member',
        ownerId: membership.user_id,
        companyName: (ownerSettings && ownerSettings.company_name) || '',
        ownerName: (ownerSettings && ownerSettings.owner) || '',
        email: membership.email || userEmail,
        active: false,
        reason: 'BUSINESS_INACTIF',
        settings: ownerSettings
      });
    }

    return res.status(200).json({
      role: 'member',
      ownerId: membership.user_id,
      memberId: membership.id,
      companyName: (ownerSettings && ownerSettings.company_name) || '',
      ownerName: (ownerSettings && ownerSettings.owner) || '',
      email: membership.email || userEmail,
      active: true,
      settings: ownerSettings
    });
  }

  return res.status(200).json({
    role: 'owner',
    ownerId: userId,
    companyName: (ownSettings && ownSettings.company_name) || '',
    ownerName: (ownSettings && ownSettings.owner) || '',
    email: userEmail,
    active: true,
    settings: ownSettings
  });
};
