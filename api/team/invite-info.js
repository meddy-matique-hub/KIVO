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
      // plus ancien que le dernier envoyé (ou le jeton a été régénéré). On
      // récupère le jeton réellement stocké pour que le destinataire puisse
      // rejoindre l'équipe sans rester bloqué sur « lien expiré ».
      // L'acceptation exige ensuite une connexion avec la même adresse e-mail.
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
};
