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

module.exports = async function handler(req, res) {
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
