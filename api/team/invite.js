/**
 * KIVO MATIQUE — Création et envoi d'une invitation d'équipe (/api/team/invite)
 *
 * Remplace l'ancien flux (insertion côté navigateur + e-mail générique Supabase).
 * Avantages :
 *  - l'invitation est créée côté serveur (service role) : le jeton existe
 *    forcément quand le lien est ouvert ;
 *  - l'e-mail est designé et rédigé en français (Resend ou Brevo) ;
 *  - si aucun fournisseur n'est configuré, on ne spamme pas l'invité avec
 *    l'e-mail générique de Supabase : le lien est renvoyé pour partage.
 */

const crypto = require('crypto');
const https = require('https');
const url = require('url');
const { authenticateUser, supabaseFetch, SUPABASE_URL, getServiceKeyRole } = require('../_lib/supabase');
const { getUserSubscription, countTeamMembers } = require('../_lib/quota');
const { sendInvitationEmail } = require('../_lib/mailer');
const { normalizeMemberPermissions } = require('../_lib/permissions');

function adminCreateUserAccount({ email, password, name }) {
  return new Promise((resolve) => {
    const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    const parsed = url.parse(`${SUPABASE_URL}/auth/v1/admin/users`);
    const payload = JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name }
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

/**
 * Création directe des accès d'un collaborateur par le Directeur (Business).
 * Permet au Directeur de créer le compte (e-mail + mot de passe) sans que
 * le collaborateur ait à passer par une confirmation par e-mail.
 */
async function createDirectTeamMember(res, ownerId, body) {
  const email = normalizeEmail(body && body.email);
  const password = String((body && body.password) || '');
  const rawName = String((body && body.name) || '').trim().slice(0, 120);
  const name = rawName || (email ? email.split('@')[0] : '');

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'EMAIL_INVALIDE' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });
  }

  const subscription = await getUserSubscription(ownerId);
  if (subscription.planId !== 'business' || subscription.isExpired) {
    return res.status(403).json({ error: 'PLAN_BUSINESS_REQUIRED' });
  }

  let existing = null;
  try {
    const dupRes = await supabaseFetch(
      `/team_members?user_id=eq.${encodeURIComponent(ownerId)}&email=ilike.${encodeURIComponent(email)}&limit=1&select=id,status`
    );
    if (dupRes.status === 200 && Array.isArray(dupRes.data) && dupRes.data[0]) {
      existing = dupRes.data[0];
    }
  } catch (_) {}

  if (existing && existing.status === 'active') {
    return res.status(409).json({ error: 'ALREADY_MEMBER' });
  }

  if (!existing) {
    const occupied = await countTeamMembers(ownerId);
    const totalSeats = 5 + (subscription.extraSeats || 0);
    if (occupied >= totalSeats) {
      return res.status(403).json({ error: 'SEATS_FULL', totalSeats, occupied });
    }
  }

  const created = await adminCreateUserAccount({ email, password, name });
  if (created.status < 200 || created.status >= 300 || !created.data || !created.data.id) {
    const errData = created.data || {};
    const errCode = String(errData.error_code || errData.code || '').toLowerCase();
    const errMsg = String(errData.msg || errData.message || errData.error || '').toLowerCase();
    if (created.status === 422 || errCode.includes('email_exists') || errMsg.includes('already')) {
      return res.status(409).json({
        error: 'ACCOUNT_EXISTS',
        message: 'Un compte KIVO existe déjà avec cette adresse e-mail. Utilisez l\'onglet « Inviter par e-mail » pour lui envoyer un lien.'
      });
    }
    console.error('[Team Create] Échec création compte collaborateur:', created.status, errMsg || created.error);
    return res.status(500).json({ error: 'ACCOUNT_CREATION_FAILED' });
  }

  const newUserId = created.data.id;
  const nowIso = new Date().toISOString();
  let writeRes = null;

  if (existing && existing.id) {
    writeRes = await supabaseFetch(
      `/team_members?id=eq.${encodeURIComponent(existing.id)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: {
          status: 'active',
          member_user_id: newUserId,
          name,
          role: 'membre',
          accepted_at: nowIso
        }
      }
    );
  } else {
    writeRes = await supabaseFetch('/team_members', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        id: crypto.randomUUID(),
        user_id: ownerId,
        member_user_id: newUserId,
        email,
        role: 'membre',
        name,
        status: 'active',
        invite_token: crypto.randomUUID(),
        invited_at: nowIso,
        accepted_at: nowIso
      }
    });
  }

  if (!writeRes || writeRes.status < 200 || writeRes.status >= 300) {
    console.error('[Team Create] Échec insertion team_members:', writeRes && writeRes.status, JSON.stringify((writeRes && writeRes.data) || {}));
    return res.status(500).json({ error: 'INVITATION_ECHOUEE' });
  }

  return res.status(200).json({
    success: true,
    createdDirect: true,
    email,
    name
  });
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

/**
 * Retrait d'un membre — SEUL LE PROPRIÉTAIRE peut retirer quelqu'un.
 * Regroupé dans cette fonction pour rester sous la limite de fonctions
 * serverless de Vercel (12 sur l'offre Hobby).
 */
async function removeTeamMember(res, ownerId, memberId) {
  const id = String(memberId || '').trim();
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({ error: 'MEMBRE_INVALIDE' });
  }

  // Un membre d'équipe ne peut jamais retirer personne.
  try {
    const selfRes = await supabaseFetch(
      `/team_members?member_user_id=eq.${encodeURIComponent(ownerId)}&status=eq.active&limit=1&select=id`
    );
    if (selfRes.status === 200 && Array.isArray(selfRes.data) && selfRes.data.length > 0) {
      return res.status(403).json({ error: 'OWNER_ONLY' });
    }
  } catch (_) {}

  // La ligne doit appartenir à l'entreprise de l'appelant.
  let row = null;
  try {
    const rowRes = await supabaseFetch(
      `/team_members?id=eq.${encodeURIComponent(id)}&limit=1&select=id,user_id,email`
    );
    if (rowRes.status === 200 && Array.isArray(rowRes.data) && rowRes.data[0]) {
      row = rowRes.data[0];
    }
  } catch (_) {}

  if (!row) {
    return res.status(404).json({ error: 'MEMBRE_INTROUVABLE' });
  }
  if (String(row.user_id) !== String(ownerId)) {
    return res.status(403).json({ error: 'OWNER_ONLY' });
  }

  const delRes = await supabaseFetch(
    `/team_members?id=eq.${encodeURIComponent(id)}`,
    { method: 'DELETE', headers: { Prefer: 'return=representation' } }
  );
  if (delRes.status < 200 || delRes.status >= 300) {
    console.error('[Team Invite] Échec retrait membre:', delRes.status, JSON.stringify(delRes.data || {}));
    return res.status(500).json({ error: 'SUPPRESSION_ECHOUEE' });
  }

  return res.status(200).json({ ok: true, removed: id, email: row.email || '' });
}

async function persistMemberPermissionsFallback(ownerId, memberId, cleanPerms) {
  try {
    const settingsRes = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(ownerId)}&order=created_at.desc&limit=1&select=id,onboarding_answers`
    );
    if (settingsRes.status === 200 && Array.isArray(settingsRes.data) && settingsRes.data[0]) {
      const settingsRow = settingsRes.data[0];
      const existingAnswers = (settingsRow.onboarding_answers && typeof settingsRow.onboarding_answers === 'object')
        ? settingsRow.onboarding_answers
        : {};
      const existingMap = (existingAnswers.member_permissions && typeof existingAnswers.member_permissions === 'object')
        ? existingAnswers.member_permissions
        : {};
      const updatedAnswers = {
        ...existingAnswers,
        member_permissions: {
          ...existingMap,
          [memberId]: cleanPerms
        }
      };
      await supabaseFetch(
        `/business_settings?id=eq.${encodeURIComponent(settingsRow.id)}`,
        {
          method: 'PATCH',
          body: { onboarding_answers: updatedAnswers }
        }
      );
      return true;
    }
  } catch (_) {}
  return false;
}

/**
 * Mise à jour des permissions d'un collaborateur — réservé au Directeur (Business).
 */
async function updateMemberPermissions(res, ownerId, body) {
  const id = String((body && body.memberId) || '').trim();
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({ error: 'MEMBRE_INVALIDE' });
  }

  const subscription = await getUserSubscription(ownerId);
  if (subscription.planId !== 'business' || subscription.isExpired) {
    return res.status(403).json({ error: 'PLAN_BUSINESS_REQUIRED' });
  }

  let row = null;
  try {
    const rowRes = await supabaseFetch(
      `/team_members?id=eq.${encodeURIComponent(id)}&limit=1&select=id,user_id,email`
    );
    if (rowRes.status === 200 && Array.isArray(rowRes.data) && rowRes.data[0]) {
      row = rowRes.data[0];
    }
  } catch (_) {}

  if (!row) {
    return res.status(404).json({ error: 'MEMBRE_INTROUVABLE' });
  }
  if (String(row.user_id) !== String(ownerId)) {
    return res.status(403).json({ error: 'OWNER_ONLY' });
  }

  const cleanPerms = normalizeMemberPermissions(body && body.permissions);

  let columnUpdated = false;
  try {
    const patchRes = await supabaseFetch(
      `/team_members?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(ownerId)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: { permissions: cleanPerms }
      }
    );
    if (patchRes.status >= 200 && patchRes.status < 300) {
      columnUpdated = true;
    }
  } catch (_) {}

  const fallbackUpdated = await persistMemberPermissionsFallback(ownerId, id, cleanPerms);
  if (!columnUpdated && !fallbackUpdated) {
    return res.status(500).json({ error: 'PERMISSIONS_UPDATE_FAILED' });
  }

  return res.status(200).json({ ok: true, memberId: id, permissions: cleanPerms });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const serviceKeyRole = getServiceKeyRole(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (serviceKeyRole === 'missing' || serviceKeyRole === 'anon') {
    console.error('[Team Invite] SUPABASE_SERVICE_ROLE_KEY invalide (rôle:', serviceKeyRole + ')');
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

  // Action « retirer un membre », « créer un accès collaborateur direct » ou « permissions »
  const action = String((req.body && req.body.action) || '').toLowerCase();
  if (action === 'remove') {
    return removeTeamMember(res, userId, req.body && req.body.memberId);
  }
  if (action === 'create_member') {
    return createDirectTeamMember(res, userId, req.body);
  }
  if (action === 'update_permissions') {
    return updateMemberPermissions(res, userId, req.body);
  }

  const email = normalizeEmail(req.body && req.body.email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'EMAIL_INVALIDE' });
  }

  // Le propriétaire doit avoir un forfait Business actif.
  const subscription = await getUserSubscription(userId);
  if (subscription.planId !== 'business' || subscription.isExpired) {
    // Si l'appelant n'a pas de forfait Business actif, vérifier s'il est membre d'une équipe
    try {
      const memRes = await supabaseFetch(
        `/team_members?member_user_id=eq.${encodeURIComponent(userId)}&status=eq.active&limit=1&select=id`
      );
      if (memRes.status === 200 && Array.isArray(memRes.data) && memRes.data.length > 0) {
        return res.status(403).json({ error: 'TEAM_MEMBER' });
      }
    } catch (_) {}
    return res.status(403).json({ error: 'PLAN_BUSINESS_REQUIRED' });
  }

  // Récupère le nom de l'entreprise et du propriétaire pour l'e-mail.
  let settings = null;
  try {
    const bRes = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1&select=company_name,owner,email`
    );
    if (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) settings = bRes.data[0];
  } catch (_) {}
  const companyName = (settings && (settings.company_name || settings.owner)) || 'votre entreprise';
  const ownerName = (settings && (settings.owner || settings.company_name)) || auth.user.email || 'Votre direction';

  // Invitation existante pour cette adresse ?
  let existing = null;
  try {
    const dupRes = await supabaseFetch(
      `/team_members?user_id=eq.${encodeURIComponent(userId)}&email=ilike.${encodeURIComponent(email)}&limit=1&select=id,email,status,invite_token`
    );
    if (dupRes.status === 200 && Array.isArray(dupRes.data) && dupRes.data[0]) existing = dupRes.data[0];
  } catch (_) {}

  if (existing && existing.status === 'active') {
    return res.status(409).json({ error: 'ALREADY_MEMBER' });
  }

  let token = crypto.randomUUID();
  let memberRow = null;

  if (existing && existing.status === 'pending') {
    // Renvoi : on CONSERVE le jeton existant. Un renvoi ne doit JAMAIS
    // invalider les liens déjà envoyés à la même adresse — sinon le
    // destinataire clique sur un e-mail reçu un peu plus tôt et obtient
    // « lien obsolète ». Tous les e-mails d'une même invitation en attente
    // restent ainsi cliquables, jusqu'à l'acceptation ou le retrait.
    if (existing.invite_token) token = existing.invite_token;
    const patchRes = await supabaseFetch(
      `/team_members?id=eq.${encodeURIComponent(existing.id)}&status=eq.pending`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: {
          invite_token: token,
          invited_at: new Date().toISOString(),
          name: email.split('@')[0]
        }
      }
    );
    if (patchRes.status === 401 || patchRes.status === 403) {
      return res.status(500).json({ error: 'SERVICE_ROLE_INVALID' });
    }
    if (patchRes.status < 200 || patchRes.status >= 300 || !Array.isArray(patchRes.data) || !patchRes.data[0]) {
      console.error('[Team Invite] Échec mise à jour invitation:', patchRes.status, JSON.stringify(patchRes.data || {}));
      return res.status(500).json({ error: 'INVITATION_ECHOUEE' });
    }
    memberRow = patchRes.data[0];
  } else {
    // Nouvelle invitation : vérifie qu'il reste un siège.
    const occupied = await countTeamMembers(userId);
    const totalSeats = 5 + (subscription.extraSeats || 0);
    if (occupied >= totalSeats) {
      return res.status(403).json({
        error: 'SEATS_FULL',
        totalSeats,
        occupied
      });
    }

    const insertRes = await supabaseFetch('/team_members', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        id: crypto.randomUUID(),
        user_id: userId,
        email,
        role: 'membre',
        name: email.split('@')[0],
        status: 'pending',
        invite_token: token,
        invited_at: new Date().toISOString()
      }
    });

    if (insertRes.status === 401 || insertRes.status === 403) {
      console.error('[Team Invite] Insertion refusée (clé service invalide?):', insertRes.status, JSON.stringify(insertRes.data || {}));
      return res.status(500).json({ error: 'SERVICE_ROLE_INVALID' });
    }
    if (insertRes.status < 200 || insertRes.status >= 300 || !Array.isArray(insertRes.data) || !insertRes.data[0]) {
      console.error('[Team Invite] Échec création invitation:', insertRes.status, JSON.stringify(insertRes.data || {}));
      return res.status(500).json({ error: 'INVITATION_ECHOUEE' });
    }
    memberRow = insertRes.data[0];
  }

  // Lien d'acceptation. APP_URL est la source fiable ; sinon on déduit l'hôte.
  let appUrl = '';
  if (process.env.APP_URL) {
    appUrl = process.env.APP_URL.trim().replace(/\/+$/, '');
  } else if (req.headers && req.headers.host) {
    appUrl = `https://${req.headers.host}`;
  }
  if (!appUrl) {
    return res.status(500).json({ error: 'APP_URL_MISSING' });
  }

  const activeToken = (memberRow && memberRow.invite_token) || token;
  const inviteUrl = `${appUrl}/accept-invite.html?token=${encodeURIComponent(activeToken)}&email=${encodeURIComponent(email)}`;

  let mail = { sent: false, reason: 'NOT_CONFIGURED' };
  try {
    mail = await sendInvitationEmail({
      to: email,
      ownerName,
      companyName,
      inviteUrl,
      replyTo: auth.user.email || undefined,
      // Logo hébergé sur le site lui-même : s'affiche dans l'en-tête de l'e-mail.
      logoUrl: `${appUrl}/assets/kivo-logo-dark.png`,
      inviteRef: String(activeToken).slice(0, 8)
    });
  } catch (err) {
    console.error('[Team Invite] Erreur d\'envoi e-mail:', err && err.message);
    mail = { sent: false, reason: 'PROVIDER_ERROR' };
  }

  return res.status(200).json({
    success: true,
    inviteUrl,
    emailSent: !!mail.sent,
    provider: mail.provider || null,
    emailReason: mail.sent ? null : (mail.reason || 'NOT_CONFIGURED'),
    companyName
  });
};
