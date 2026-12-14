/**
 * KIVO MATIQUE — Support (/api/support/ticket)
 *
 * POST : crée un ticket (authentifié) → enregistre une trace dans activities
 *        et envoie un e-mail à l'équipe support avec reply-to du client.
 * GET  : renvoie les 20 derniers tickets du client.
 *
 * Aucune donnée sensible n'est renvoyée au navigateur. Si l'e-mail échoue,
 * le ticket est quand même enregistré : l'utilisateur ne perd jamais son
 * message, et l'équipe le retrouve dans la liste.
 */

const { authenticateUser, getAuthUserEmail, supabaseFetch } = require('../_lib/supabase');
const { sendTransactionalEmail } = require('../_lib/mailer');

const MAX_SUBJECT = 140;
const MAX_MESSAGE = 5000;
const MAX_PER_HOUR = 5;

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Référence courte, lisible au téléphone : KIVO-7F3K9A
 */
function makeRef() {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `KIVO-${out}`;
}

function supportInbox() {
  return String(process.env.SUPPORT_EMAIL || 'kivomatique@gmail.com').trim();
}

function buildTicketEmail({ ref, subject, message, email, name, company, plan, page, userAgent, createdAt }) {
  const rows = [
    ['Référence', ref],
    ['Sujet', subject],
    ['Compte', email],
    ['Nom / entreprise', [name, company].filter(Boolean).join(' — ') || '—'],
    ['Forfait', plan || '—'],
    ['Page', page || '—'],
    ['Envoyé le', createdAt],
    ['Navigateur', userAgent || '—']
  ];

  const text = [
    `Nouveau ticket support ${ref}`,
    '',
    message,
    '',
    '— Contexte —',
    ...rows.map(([k, v]) => `${k} : ${v}`)
  ].join('\n');

  const rowsHtml = rows.map(([k, v]) => `
    <tr>
      <td style="padding:6px 12px 6px 0;color:#64748B;font-size:12px;white-space:nowrap;vertical-align:top;">${escapeHtml(k)}</td>
      <td style="padding:6px 0;color:#0F172A;font-size:13px;">${escapeHtml(v)}</td>
    </tr>`).join('');

  const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F9;">
    <tr><td align="center" style="padding:32px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:18px;overflow:hidden;">
        <tr><td style="background:#0A0A0F;padding:22px 28px;">
          <div style="color:#FFFFFF;font-size:19px;font-weight:800;letter-spacing:-0.01em;">&#187;&nbsp; KIVO MATIQUE</div>
          <div style="color:#8B8B96;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;margin-top:10px;">Nouveau ticket support</div>
        </td></tr>
        <tr><td style="padding:24px 28px 8px;">
          <div style="display:inline-block;background:#EEF2FF;color:#4F46E5;font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;">${escapeHtml(ref)}</div>
          <h1 style="margin:14px 0 6px;font-size:19px;line-height:1.35;color:#0F172A;">${escapeHtml(subject)}</h1>
          <p style="margin:0 0 18px;color:#64748B;font-size:12px;">${escapeHtml(createdAt)}</p>
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;color:#0F172A;font-size:14px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(message)}</div>
        </td></tr>
        <tr><td style="padding:18px 28px 26px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rowsHtml}</table>
          <p style="margin:18px 0 0;color:#94A3B8;font-size:11px;line-height:1.5;">Répondre à cet e-mail écrit directement au client (reply-to configuré).</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  return { subject: `[${ref}] ${subject} — KIVO Support`, html, text };
}

async function listTickets(userId) {
  try {
    const r = await supabaseFetch(
      `/activities?user_id=eq.${encodeURIComponent(userId)}&type=eq.support_ticket&order=created_at.desc&limit=20`
    );
    if (r.status !== 200 || !Array.isArray(r.data)) return [];
    return r.data.map(row => {
      const d = (row.details && typeof row.details === 'object') ? row.details : {};
      return {
        id: row.id,
        ref: d.ref || '',
        subject: row.title || '',
        message: d.message || '',
        createdAt: row.created_at || null
      };
    });
  } catch (_) {
    return [];
  }
}

async function tooManyTickets(userId) {
  try {
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const r = await supabaseFetch(
      `/activities?user_id=eq.${encodeURIComponent(userId)}&type=eq.support_ticket&created_at=gte.${encodeURIComponent(since)}&select=id&limit=${MAX_PER_HOUR + 1}`
    );
    if (r.status === 200 && Array.isArray(r.data)) return r.data.length >= MAX_PER_HOUR;
  } catch (_) {}
  return false;
}

module.exports = async function handler(req, res) {
  const auth = await authenticateUser(req);
  if (!auth || !auth.user || !auth.user.id) {
    return res.status(401).json({ error: 'Vous devez être connecté pour contacter le support.' });
  }
  const userId = auth.user.id;

  if (req.method === 'GET') {
    const tickets = await listTickets(userId);
    return res.status(200).json({ success: true, tickets });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée.' });
  }

  const body = req.body || {};
  const subject = String(body.subject || '').trim().slice(0, MAX_SUBJECT);
  const message = String(body.message || '').trim().slice(0, MAX_MESSAGE);
  const page = String(body.page || '').trim().slice(0, 40);

  if (subject.length < 3) {
    return res.status(400).json({ error: 'Précisez un sujet (3 caractères minimum).' });
  }
  if (message.length < 5) {
    return res.status(400).json({ error: 'Décrivez votre demande (5 caractères minimum).' });
  }

  if (await tooManyTickets(userId)) {
    return res.status(429).json({
      error: 'Vous avez déjà envoyé plusieurs tickets dans l\'heure. Répondez à l\'e-mail du dernier ticket ou patientez un peu.'
    });
  }

  let settings = null;
  try {
    const bRes = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1&select=company_name,owner,current_plan`
    );
    if (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) settings = bRes.data[0];
  } catch (_) {}

  const email = (auth.user.email || await getAuthUserEmail(userId) || '').trim();
  const ref = makeRef();
  const createdAt = new Date().toISOString();

  // 1. Trace en base : le ticket reste visible côté client même si l'e-mail échoue.
  let stored = false;
  try {
    const ins = await supabaseFetch('/activities', {
      method: 'POST',
      headers: { 'Prefer': 'return=minimal' },
      body: {
        user_id: userId,
        type: 'support_ticket',
        icon: 'life-buoy',
        title: subject,
        details: { ref, message, email, page }
      }
    });
    stored = ins.status >= 200 && ins.status < 300;
  } catch (_) {}

  // 2. E-mail à l'équipe, avec reply-to du client.
  const mail = buildTicketEmail({
    ref,
    subject,
    message,
    email,
    name: settings && settings.owner,
    company: settings && settings.company_name,
    plan: settings && settings.current_plan,
    page,
    userAgent: req.headers && req.headers['user-agent'],
    createdAt: new Date(createdAt).toLocaleString('fr-FR', { timeZone: 'Africa/Brazzaville' })
  });

  let emailed = false;
  try {
    const mailRes = await sendTransactionalEmail({
      to: supportInbox(),
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      replyTo: email || undefined
    });
    emailed = !!(mailRes && mailRes.sent);
    if (!emailed) {
      console.warn('[Support] E-mail non envoyé:', mailRes && mailRes.reason);
    }
  } catch (err) {
    console.warn('[Support] Erreur envoi e-mail:', err && err.message);
  }

  return res.status(200).json({
    success: true,
    ref,
    stored,
    emailed,
    message: emailed
      ? `Ticket ${ref} reçu. Une réponse arrive par e-mail sous 24 h.`
      : `Ticket ${ref} enregistré. Nous le voyons dans KIVO et revenons vers vous.`
  });
};
