/**
 * KIVO MATIQUE — Diagnostic public minimal (/api/health)
 *
 * Ne renvoie AUCUN secret : uniquement des indicateurs de configuration
 * utiles pour diagnostiquer les problèmes d'invitation / de paiement.
 */

const { SUPABASE_URL, getServiceKeyRole, getKeyProjectRef } = require('./_lib/supabase');

module.exports = function handler(req, res) {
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

  return res.status(200).json({
    ok: true,
    supabaseKeyRole: getServiceKeyRole(process.env.SUPABASE_SERVICE_ROLE_KEY),
    supabaseHost,
    projectMatches,
    emailProvider,
    appUrlConfigured: !!process.env.APP_URL
  });
};
