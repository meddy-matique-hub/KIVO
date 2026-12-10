/**
 * KIVO MATIQUE — Espace de travail de l'utilisateur (/api/team/me)
 *
 * Détermine si l'utilisateur connecté est :
 * - propriétaire de son propre espace (rôle « owner ») ;
 * - membre actif d'une équipe Business (rôle « member »), auquel cas toutes
 *   les données doivent être lues/écrites dans l'espace du propriétaire.
 *
 * Une personne invitée conserve SON espace personnel : elle peut basculer
 * entre « Mon espace » et « Entreprise » avec ?workspace=personal|company.
 * Sans paramètre, on garde l'ancien comportement (l'espace entreprise prime
 * pour un membre dont le compte personnel est resté gratuit).
 *
 * Le client utilise `ownerId` pour scoper ses requêtes Supabase.
 *
 * Les réglages renvoyés sont filtrés sur une liste blanche de colonnes non
 * sensibles : aucun secret de paiement / paramètre bancaire ne doit atteindre
 * le navigateur d'un membre.
 */

const { authenticateUser, supabaseFetch } = require('../_lib/supabase');
const { normalizeMemberPermissions } = require('../_lib/permissions');
const plansConfig = require('../../js/plans.config');

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

// Colonnes utiles à l'affichage (identité, marque, forfait). Volontairement
// sans secrets : les clés/paramètres de paiement restent côté propriétaire.
const SAFE_SETTINGS_KEYS = [
  'id', 'company_name', 'owner', 'email', 'phone', 'website', 'industry',
  'country', 'currency', 'default_vat_rate', 'address', 'fiscal_id',
  'logo_url', 'invoice_prefix', 'quote_prefix', 'next_invoice_number',
  'next_quote_number', 'current_plan', 'subscription_tier',
  'subscription_status', 'subscription_cycle', 'plan_expires_at',
  'plan_period_end', 'plan_period_start', 'extra_seats',
  'cancel_at_period_end', 'visual_template', 'primary_color',
  'secondary_color', 'logo_size', 'logo_position', 'invoice_page_size',
  'custom_templates', 'onboarding_completed', 'created_at'
];

/**
 * Réduit une ligne business_settings à sa projection non sensible.
 * `select=*` est utilisé en amont pour rester tolérant aux schémas anciens
 * (une colonne absente ne fait jamais échouer la requête).
 */
function sanitizeSettings(row) {
  if (!row || typeof row !== 'object') return null;
  const out = {};
  for (const key of SAFE_SETTINGS_KEYS) {
    if (Object.prototype.hasOwnProperty.call(row, key)) {
      out[key] = row[key];
    }
  }
  return out;
}

async function fetchLatestSettings(userId) {
  try {
    const res = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1`
    );
    if (res.status === 200 && Array.isArray(res.data) && res.data[0]) {
      return res.data[0];
    }
  } catch (_) {}
  return null;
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
  const requested = String((req.query && req.query.workspace) || '').toLowerCase();
  const wantsPersonal = requested === 'personal';
  const wantsCompany = requested === 'company';

  // 1) Réglages personnels éventuels (projection non sensible)
  const ownRow = await fetchLatestSettings(userId);
  const ownSettings = sanitizeSettings(ownRow);

  const ownPlan = ownRow
    ? plansConfig.normalizePlanId(ownRow.current_plan || ownRow.subscription_tier)
    : 'gratuit';
  const personalOnboarded = !!(ownRow && ownRow.onboarding_completed === true);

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

  // 3) État de l'entreprise (pour savoir si l'espace entreprise est utilisable)
  let companyInfo = null;
  let ownerRow = null;
  let ownerSettings = null;
  let companyActive = false;
  let memberPermissions = null;
  if (membership) {
    ownerRow = await fetchLatestSettings(membership.user_id);
    ownerSettings = sanitizeSettings(ownerRow);

    const evaluation = plansConfig.evaluateSubscriptionStatus({
      plan: ownerRow && (ownerRow.current_plan || ownerRow.subscription_tier),
      period_end: ownerRow && (ownerRow.plan_expires_at || ownerRow.plan_period_end),
      status: ownerRow && ownerRow.subscription_status
    });

    const fallbackPerms = ownerRow && ownerRow.onboarding_answers && ownerRow.onboarding_answers.member_permissions
      ? ownerRow.onboarding_answers.member_permissions[membership.id]
      : null;
    memberPermissions = normalizeMemberPermissions(membership.permissions || fallbackPerms);

    companyActive = evaluation.effectivePlan === 'business' && !evaluation.isExpired;
    companyInfo = {
      available: true,
      active: companyActive,
      ownerId: membership.user_id,
      memberId: membership.id,
      name: (ownerSettings && ownerSettings.company_name) || '',
      ownerName: (ownerSettings && ownerSettings.owner) || '',
      email: membership.email || '',
      plan: 'business',
      role: membership.role || 'membre',
      permissions: memberPermissions,
      reason: companyActive ? 'OK' : 'BUSINESS_INACTIF'
    };
  }

  // 4) Choix de l'espace
  //    - ?workspace=company : l'entreprise demandée explicitement ;
  //    - ?workspace=personal : uniquement si l'utilisateur a un espace perso configuré (ou n'est pas membre) ;
  //    - sinon : entreprise par défaut pour un collaborateur gratuit / sans espace perso configuré.
  let useCompany = false;
  if (wantsCompany) {
    if (!membership) {
      return res.status(404).json({ error: 'NO_COMPANY' });
    }
    useCompany = true;
  } else if (wantsPersonal) {
    useCompany = !!(membership && !personalOnboarded && ownPlan === 'gratuit');
  } else {
    useCompany = !!(membership && (ownPlan === 'gratuit' || !personalOnboarded));
  }

  if (useCompany) {
    const meta = (auth.user && auth.user.user_metadata) || {};
    const memberName = membership.name || meta.full_name || meta.name || (userEmail ? userEmail.split('@')[0] : '');
    return res.status(200).json({
      role: 'member',
      workspace: 'company',
      ownerId: membership.user_id,
      memberId: membership.id,
      companyName: (ownerSettings && ownerSettings.company_name) || '',
      ownerName: (ownerSettings && ownerSettings.owner) || '',
      memberName,
      memberRole: membership.role || 'membre',
      email: membership.email || userEmail,
      active: companyActive,
      reason: companyActive ? 'OK' : 'BUSINESS_INACTIF',
      permissions: memberPermissions,
      settings: ownerSettings,
      personalPlan: ownPlan,
      personalOnboarded,
      personalSettings: ownSettings,
      company: companyInfo
    });
  }

  // Carte des permissions par membre pour le Directeur (fusion SQL + fallback onboarding_answers).
  const rawFallbackMap = (ownRow && ownRow.onboarding_answers && ownRow.onboarding_answers.member_permissions) || {};
  const memberPermissionsMap = {};
  Object.keys(rawFallbackMap).forEach((mid) => {
    memberPermissionsMap[mid] = normalizeMemberPermissions(rawFallbackMap[mid]);
  });
  try {
    const teamPermsRes = await supabaseFetch(
      `/team_members?user_id=eq.${encodeURIComponent(userId)}&select=id,permissions`
    );
    if (teamPermsRes.status === 200 && Array.isArray(teamPermsRes.data)) {
      teamPermsRes.data.forEach((m) => {
        if (m && m.id && m.permissions) {
          memberPermissionsMap[m.id] = normalizeMemberPermissions(m.permissions);
        }
      });
    }
  } catch (_) {}

  return res.status(200).json({
    role: 'owner',
    workspace: 'personal',
    ownerId: userId,
    companyName: personalCompanyName(ownSettings),
    ownerName: (ownSettings && ownSettings.owner) || '',
    email: userEmail,
    active: true,
    settings: ownSettings,
    personalPlan: ownPlan,
    personalOnboarded,
    memberPermissionsMap,
    company: companyInfo
  });
};

function personalCompanyName(settings) {
  return (settings && settings.company_name) || '';
}
