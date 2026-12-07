/**
 * KIVO MATIQUE — Informations publiques d'une invitation (/api/team/invite-info)
 * Permet à la page accept-invite.html de préremplir l'e-mail et de valider le lien
 * sans exposer l'identifiant du propriétaire ni le jeton d'authentification.
 */

const { supabaseFetch } = require('../_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const token = String((req.query && req.query.token) || '').trim();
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
  if (inviteRes.status !== 200 || !Array.isArray(inviteRes.data) || inviteRes.data.length === 0) {
    return res.status(404).json({ valid: false, error: 'INVITATION_INTROUVABLE' });
  }

  const member = inviteRes.data[0];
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
};
