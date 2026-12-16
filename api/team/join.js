/**
 * KIVO MATIQUE — Création du compte d'un invité (/api/team/join)
 *
 * ⚠️ DÉSACTIVÉ (sécurité, déc. 2026)
 *
 * Cet endpoint créait un compte Supabase DÉJÀ CONFIRMÉ (`email_confirm: true`)
 * sur simple possession du jeton d'invitation : un tiers qui interceptait le
 * lien (transfert, capture, historique) pouvait créer le compte avant l'invité,
 * choisir le mot de passe et rejoindre l'espace entreprise
 * (pré-détournement de compte / pre-hijacking).
 *
 * Le flux passe désormais par un lien de confirmation envoyé à l'adresse
 * invitée (Supabase OTP depuis accept-invite.html) : le compte n'est confirmé
 * qu'en cliquant ce lien, et le mot de passe est choisi APRÈS le clic.
 *
 * L'endpoint est conservé uniquement pour renvoyer une erreur explicite aux
 * anciens clients qui l'appelleraient encore.
 */

const https = require('https');
const url = require('url');
const { supabaseFetch, SUPABASE_URL, getServiceKeyRole } = require('../_lib/supabase');

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function adminCreateUser({ email, password, name, inviteToken }) {
  return new Promise((resolve) => {
    const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    const parsed = url.parse(`${SUPABASE_URL}/auth/v1/admin/users`);
    const payload = JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: name,
        invite_token: inviteToken
      }
    });

    const req = https.request({
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'apikey': key,
        'Authorization': `Bearer ${key}`
      }
    }, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        let data = null;
        try { data = raw ? JSON.parse(raw) : null; } catch (_) { data = raw; }
        resolve({ status: res.statusCode, data });
      });
    });

    req.on('error', (err) => resolve({ status: 0, data: null, error: err.message }));
    req.setTimeout(15000, () => req.destroy(new Error('Délai dépassé')));
    req.write(payload);
    req.end();
  });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  // Voir l'en-tête du fichier : la création directe est désactivée.
  return res.status(403).json({ error: 'EMAIL_CONFIRMATION_REQUIRED' });

  /* eslint-disable no-unreachable */
  const serviceKeyRole = getServiceKeyRole(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (serviceKeyRole === 'missing' || serviceKeyRole === 'anon') {
    console.error('[Team Join] SUPABASE_SERVICE_ROLE_KEY invalide (rôle:', serviceKeyRole + ')');
    return res.status(500).json({ error: 'SERVICE_ROLE_INVALID' });
  }

  const { token, email: rawEmail, password, name } = req.body || {};
  const email = normalizeEmail(rawEmail);

  if (!token || typeof token !== 'string') {
    return res.status(400).json({ error: 'INVITATION_INTROUVABLE' });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'EMAIL_INVALIDE' });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });
  }

  const inviteRes = await supabaseFetch(
    `/team_members?invite_token=eq.${encodeURIComponent(token)}&limit=1&select=id,email,status,user_id`
  );
  if (inviteRes.status === 401 || inviteRes.status === 403) {
    return res.status(500).json({ error: 'SERVICE_ROLE_INVALID' });
  }
  if (inviteRes.status !== 200 || !Array.isArray(inviteRes.data) || inviteRes.data.length === 0) {
    return res.status(404).json({ error: 'INVITATION_INTROUVABLE' });
  }

  const member = inviteRes.data[0];
  if (member.status !== 'pending') {
    return res.status(409).json({ error: 'INVITATION_DEJA_UTILISEE' });
  }
  if (normalizeEmail(member.email) !== email) {
    return res.status(403).json({ error: 'EMAIL_DIFFERENT' });
  }

  const safeName = String(name || '').trim().slice(0, 120) || email.split('@')[0];

  const created = await adminCreateUser({
    email,
    password,
    name: safeName,
    inviteToken: token
  });

  if (created.status >= 200 && created.status < 300) {
    return res.status(200).json({ success: true, email });
  }

  const errData = created.data || {};
  const errCode = String(errData.error_code || errData.code || '').toLowerCase();
  const errMsg = String(errData.msg || errData.message || errData.error || '').toLowerCase();

  if (created.status === 401 || created.status === 403) {
    console.error('[Team Join] Clé service refusée:', created.status, errMsg);
    return res.status(500).json({ error: 'SERVICE_ROLE_INVALID' });
  }

  if (created.status === 422 || errCode.includes('email_exists') || errMsg.includes('already')) {
    return res.status(409).json({ error: 'ACCOUNT_EXISTS' });
  }

  console.error('[Team Join] Création de compte impossible:', created.status, errMsg || created.error);
  return res.status(500).json({ error: 'ACCOUNT_CREATION_FAILED' });
};
