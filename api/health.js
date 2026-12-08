/**
 * KIVO MATIQUE — Diagnostic public minimal (/api/health)
 *
 * Ne renvoie AUCUN secret : uniquement des indicateurs de configuration
 * utiles pour diagnostiquer les problèmes d'invitation / de paiement.
 */

const { SUPABASE_URL, getServiceKeyRole, getKeyProjectRef, supabaseFetch } = require('./_lib/supabase');

/**
 * Vérifie que les colonnes nécessaires aux invitations existent réellement
 * dans public.team_members. PostgREST renvoie 400 + PGRST204 quand une
 * colonne du select n'existe pas : c'est la cause n°1 de « Invitation
 * introuvable » alors que l'e-mail est bien parti.
 */
async function probeTeamInviteSchema() {
  try {
    const r = await supabaseFetch('/team_members?limit=1&select=id,email,role,status,user_id,invite_token');
    if (r.status === 200) return 'ok';
    if (r.status === 401 || r.status === 403) return `key_refused_${r.status}`;
    const err = (r.data && (r.data.message || r.data.details || r.data.error)) || '';
    const m = String(err).match(/column[^"]*"([a-z_]+)"/i);
    if (m) return `missing_column:${m[1]}`;
    if (r.status === 404) return 'table_missing';
    return `query_failed_${r.status}`;
  } catch (e) {
    return `probe_error:${e && e.message ? e.message : 'unknown'}`;
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const emailProvider = process.env.RESEND_API_KEY
    ? 'resend'
    : (process.env.BREVO_API_KEY ? 'brevo' : null);

  let supabaseHost = '';
  try {
    supabaseHost = new URL(SUPABASE_URL).hostname;
  } catch (_) {
    supabaseHost = '';
  }

  const keyRef = getKeyProjectRef(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const projectMatches = keyRef && supabaseHost
    ? supabaseHost === `${keyRef}.supabase.co`
    : null;

  const teamInviteSchema = await probeTeamInviteSchema();

  return res.status(200).json({
    ok: true,
    supabaseKeyRole: getServiceKeyRole(process.env.SUPABASE_SERVICE_ROLE_KEY),
    supabaseHost,
    projectMatches,
    emailProvider,
    appUrlConfigured: !!process.env.APP_URL,
    appUrl: (process.env.APP_URL || '').trim() || null,
    teamInviteSchema
  });
};
