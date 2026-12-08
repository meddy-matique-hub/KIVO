/**
 * KIVO MATIQUE — Retrait d'un membre d'équipe (/api/team/remove)
 *
 * Règle métier : SEUL LE PROPRIÉTAIRE de l'entreprise peut retirer un membre.
 * Le contrôle est fait côté serveur (service role) :
 *  - un membre ne peut jamais retirer quelqu'un (même s'il connaît l'id) ;
 *  - un propriétaire ne peut retirer qu'une ligne de SON entreprise.
 *
 * La suppression passe par le service role pour ne pas dépendre des policies
 * RLS de la table team_members (une policy absente bloquerait silencieusement
 * la suppression côté navigateur).
 */

const { authenticateUser, supabaseFetch, getServiceKeyRole } = require('../_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const serviceKeyRole = getServiceKeyRole(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (serviceKeyRole === 'missing' || serviceKeyRole === 'anon') {
    console.error('[Team Remove] SUPABASE_SERVICE_ROLE_KEY invalide (rôle:', serviceKeyRole + ')');
    return res.status(500).json({
      error: 'SERVICE_ROLE_INVALID',
      message: 'La clé Supabase du serveur n\'est pas une clé service_role.'
    });
  }

  const auth = await authenticateUser(req);
  if (!auth || !auth.user) {
    return res.status(401).json({ error: 'NOT_AUTHENTICATED' });
  }

  const userId = auth.user.id;
  const memberId = String((req.body && req.body.memberId) || '').trim();
  if (!memberId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(memberId)) {
    return res.status(400).json({ error: 'MEMBRE_INVALIDE' });
  }

  // Un membre d'équipe (non propriétaire) ne peut jamais retirer personne.
  try {
    const selfMemberRes = await supabaseFetch(
      `/team_members?member_user_id=eq.${encodeURIComponent(userId)}&status=eq.active&limit=1&select=id`
    );
    if (selfMemberRes.status === 200 && Array.isArray(selfMemberRes.data) && selfMemberRes.data.length > 0) {
      return res.status(403).json({ error: 'OWNER_ONLY' });
    }
  } catch (_) {}

  // La ligne doit appartenir à l'entreprise de l'appelant.
  let row = null;
  try {
    const rowRes = await supabaseFetch(
      `/team_members?id=eq.${encodeURIComponent(memberId)}&limit=1&select=id,user_id,email,status`
    );
    if (rowRes.status === 200 && Array.isArray(rowRes.data) && rowRes.data[0]) {
      row = rowRes.data[0];
    }
  } catch (_) {}

  if (!row) {
    return res.status(404).json({ error: 'MEMBRE_INTROUVABLE' });
  }
  if (String(row.user_id) !== String(userId)) {
    return res.status(403).json({ error: 'OWNER_ONLY' });
  }

  const delRes = await supabaseFetch(
    `/team_members?id=eq.${encodeURIComponent(memberId)}`,
    { method: 'DELETE', headers: { 'Prefer': 'return=representation' } }
  );

  if (delRes.status < 200 || delRes.status >= 300) {
    console.error('[Team Remove] Échec suppression:', delRes.status, JSON.stringify(delRes.data || {}));
    return res.status(500).json({ error: 'SUPPRESSION_ECHOUEE' });
  }

  return res.status(200).json({ ok: true, removed: memberId, email: row.email || '' });
};
