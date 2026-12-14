/**
 * KIVO MATIQUE — Acceptation d'une invitation d'équipe (/api/team/accept)
 *
 * Remplace l'appel direct au RPC accept_team_invite côté navigateur :
 * - vérifie que l'utilisateur connecté est bien le destinataire ;
 * - vérifie que l'entreprise est toujours en forfait Business actif ;
 * - active le membre avec le rôle service (contourne les RLS) ;
 * - renvoie l'espace de travail (owner) à ouvrir.
 */

const { authenticateUser, supabaseFetch } = require('../_lib/supabase');
const plansConfig = require('../../js/plans.config');

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

/**
 * Informations publiques d'une invitation.
 * Servi sur /api/team/accept?__op=info (réécriture de /api/team/invite-info
 * dans vercel.json) pour rester sous la limite de 12 fonctions serverless.
 */
async function handleInviteInfo(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const token = String((req.query && req.query.token) || '').trim();
  const email = String((req.query && req.query.email) || '').trim().toLowerCase();
  if (!token) {
    return res.status(400).json({ valid: false, error: 'INVITATION_INTROUVABLE' });
  }

  const inviteRes = await supabaseFetch(
    `/team_members?invite_token=eq.${encodeURIComponent(token)}&limit=1&select=id,email,role,status,user_id`
  );
  if (inviteRes.status === 401 || inviteRes.status === 403) {
    console.error('[Team Invite Info] Lecture refusée (clé service invalide?):', inviteRes.status);
    return res.status(500).json({ valid: false, error: 'SERVICE_ROLE_INVALID' });
  }

  let member = null;
  if (inviteRes.status === 200 && Array.isArray(inviteRes.data) && inviteRes.data.length > 0) {
    member = inviteRes.data[0];
  }

  // Jeton inconnu : si une invitation existe pour cette adresse, le lien
  // cliqué est probablement un ancien e-mail (le jeton est renouvelé à chaque
  // renvoi). On renvoie un code distinct pour que l'utilisateur comprenne
  // qu'il faut ouvrir le DERNIER e-mail reçu.
  if (!member && email) {
    let staleRes = null;
    try {
      staleRes = await supabaseFetch(
        `/team_members?email=ilike.${encodeURIComponent(email)}&order=invited_at.desc&limit=1&select=id,email,user_id,role,status,invite_token,invited_at`
      );
      if (staleRes.status !== 200) {
        staleRes = await supabaseFetch(
          `/team_members?email=ilike.${encodeURIComponent(email)}&limit=1&select=id,email,user_id,role,status,invite_token`
        );
      }
    } catch (_) {}
    if (staleRes && staleRes.status === 200 && Array.isArray(staleRes.data) && staleRes.data.length > 0) {
      const stale = staleRes.data[0];
      if (stale.status === 'active') {
        return res.status(200).json({ valid: false, error: 'INVITATION_DEJA_UTILISEE' });
      }
      // L'invitation est toujours en attente : le lien cliqué est simplement
      // plus ancien que le dernier envoyé (ou le jeton a été régénéré).
      if (stale.status === 'pending' && stale.invite_token) {
        let companyName = '';
        let ownerName = '';
        try {
          const bRes = await supabaseFetch(
            `/business_settings?user_id=eq.${encodeURIComponent(stale.user_id)}&order=created_at.desc&limit=1&select=company_name,owner`
          );
          if (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) {
            companyName = bRes.data[0].company_name || '';
            ownerName = bRes.data[0].owner || '';
          }
        } catch (_) {}
        return res.status(200).json({
          valid: true,
          recovered: true,
          token: stale.invite_token,
          email: stale.email || email,
          role: stale.role || 'membre',
          companyName,
          ownerName
        });
      }
      return res.status(200).json({
        valid: false,
        error: 'INVITATION_LIEN_ANCIEN',
        expectedTokenPrefix: stale.invite_token ? String(stale.invite_token).slice(0, 8) : null,
        latestInvitedAt: stale.invited_at || null
      });
    }
    return res.status(404).json({ valid: false, error: 'INVITATION_INTROUVABLE' });
  }

  if (!member) {
    return res.status(404).json({ valid: false, error: 'INVITATION_INTROUVABLE' });
  }
  if (member.status === 'active') {
    return res.status(200).json({ valid: false, error: 'INVITATION_DEJA_UTILISEE' });
  }
  if (member.status !== 'pending') {
    return res.status(200).json({ valid: false, error: 'INVITATION_INTROUVABLE' });
  }

  let companyName = '';
  let ownerName = '';
  try {
    const bRes = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(member.user_id)}&order=created_at.desc&limit=1&select=company_name,owner`
    );
    if (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) {
      companyName = bRes.data[0].company_name || '';
      ownerName = bRes.data[0].owner || '';
    }
  } catch (_) {}

  return res.status(200).json({
    valid: true,
    email: member.email || '',
    role: member.role || 'membre',
    companyName,
    ownerName
  });
}

module.exports = async function handler(req, res) {
  if ((req.query && req.query.__op) === 'info') {
    return handleInviteInfo(req, res);
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: 'Configuration serveur incomplète.' });
  }

  const auth = await authenticateUser(req);
  if (!auth || !auth.user) {
    return res.status(401).json({ error: 'NOT_AUTHENTICATED' });
  }

  const { token, name } = req.body || {};
  if (!token || typeof token !== 'string') {
    return res.status(400).json({ error: 'INVITATION_INTROUVABLE' });
  }

  const inviteRes = await supabaseFetch(
    `/team_members?invite_token=eq.${encodeURIComponent(token)}&limit=1`
  );
  if (inviteRes.status === 401 || inviteRes.status === 403) {
    console.error('[Team Accept] Lecture refusée (clé service invalide?):', inviteRes.status);
    return res.status(500).json({ error: 'SERVICE_ROLE_INVALID' });
  }
  if (inviteRes.status !== 200 || !Array.isArray(inviteRes.data) || inviteRes.data.length === 0) {
    return res.status(404).json({ error: 'INVITATION_INTROUVABLE' });
  }

  const member = inviteRes.data[0];
  const userEmail = normalizeEmail(auth.user.email);
  const inviteEmail = normalizeEmail(member.email);

  if (inviteEmail && inviteEmail !== userEmail) {
    return res.status(403).json({ error: 'EMAIL_DIFFERENT' });
  }

  // Déjà acceptée par le même utilisateur : succès idempotent.
  if (member.status === 'active' && member.member_user_id === auth.user.id) {
    return res.status(200).json({
      success: true,
      alreadyAccepted: true,
      workspaceOwnerId: member.user_id,
      role: member.role || 'membre'
    });
  }

  if (member.status !== 'pending') {
    return res.status(409).json({ error: 'INVITATION_INTROUVABLE' });
  }

  // L'entreprise doit toujours avoir un forfait Business actif.
  const bRes = await supabaseFetch(
    `/business_settings?user_id=eq.${encodeURIComponent(member.user_id)}&order=created_at.desc&limit=1`
  );
  const ownerSettings = (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) ? bRes.data[0] : null;
  if (!ownerSettings) {
    return res.status(403).json({ error: 'EQUIPE_RESERVEE_BUSINESS' });
  }

  const evaluation = plansConfig.evaluateSubscriptionStatus({
    plan: ownerSettings.current_plan || ownerSettings.subscription_tier,
    period_end: ownerSettings.plan_expires_at || ownerSettings.plan_period_end,
    status: ownerSettings.subscription_status
  });

  if (evaluation.effectivePlan !== 'business' || evaluation.isExpired) {
    return res.status(403).json({ error: 'EQUIPE_RESERVEE_BUSINESS' });
  }

  // Vérifier qu'il reste un siège (5 inclus + sièges supplémentaires payés).
  try {
    const maxSeats = 5 + parseInt(ownerSettings.extra_seats || 0, 10);
    const seatsRes = await supabaseFetch(
      `/team_members?user_id=eq.${encodeURIComponent(member.user_id)}&status=neq.suspended&select=id`
    );
    const occupied = 1 + ((seatsRes.status === 200 && Array.isArray(seatsRes.data)) ? seatsRes.data.length : 0);
    if (occupied > maxSeats) {
      return res.status(403).json({ error: 'LIMITE_SIEGES_ATTEINTE' });
    }
  } catch (_) {}

  const safeName = String(name || '').trim().slice(0, 120) ||
    String(member.name || '').trim() ||
    (userEmail ? userEmail.split('@')[0] : 'Membre');

  const updateRes = await supabaseFetch(
    `/team_members?id=eq.${encodeURIComponent(member.id)}&status=eq.pending`,
    {
      method: 'PATCH',
      headers: { 'Prefer': 'return=representation' },
      body: {
        status: 'active',
        member_user_id: auth.user.id,
        name: safeName,
        accepted_at: new Date().toISOString()
      }
    }
  );

  if (updateRes.status < 200 || updateRes.status >= 300) {
    console.error('[Team Accept] Échec activation membre:', updateRes.status, JSON.stringify(updateRes.data || {}));
    return res.status(500).json({ error: 'ACCEPTATION_ECHOUEE' });
  }

  const updated = (Array.isArray(updateRes.data) && updateRes.data[0]) ? updateRes.data[0] : null;
  if (!updated) {
    return res.status(409).json({ error: 'INVITATION_INTROUVABLE' });
  }

  return res.status(200).json({
    success: true,
    workspaceOwnerId: member.user_id,
    companyName: ownerSettings.company_name || '',
    ownerName: ownerSettings.owner || '',
    role: member.role || 'membre'
  });
};
