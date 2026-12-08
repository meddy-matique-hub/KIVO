/**
 * KIVO MATIQUE — Envoi des e-mails transactionnels (invitations d'équipe)
 *
 * Deux fournisseurs sont supportés, sans dépendance npm :
 *   - Resend  (RESEND_API_KEY)
 *   - Brevo   (BREVO_API_KEY)
 *
 * Si aucun fournisseur n'est configuré, la fonction retourne simplement
 * { sent: false, reason: 'NOT_CONFIGURED' } : l'application proposera alors
 * le lien d'invitation à copier / partager. On n'envoie JAMAIS l'e-mail
 * générique de Supabase, qui n'est ni designé ni en français.
 */

const https = require('https');
const url = require('url');

const FROM_FALLBACK = 'KIVO MATIQUE <onboarding@resend.dev>';

function postJson(targetUrl, headers, body) {
  return new Promise((resolve) => {
    let parsed;
    try {
      parsed = url.parse(targetUrl);
    } catch (_) {
      return resolve({ ok: false, status: 0, data: null, error: 'URL invalide' });
    }

    const payload = JSON.stringify(body);
    const req = https.request({
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.path,
      method: 'POST',
      headers: Object.assign({
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }, headers)
    }, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        let data = null;
        try { data = raw ? JSON.parse(raw) : null; } catch (_) { data = raw; }
        resolve({
          ok: res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode,
          data,
          error: res.statusCode >= 300 ? (typeof data === 'object' && data && (data.message || data.error) ? (data.message || data.error) : `HTTP ${res.statusCode}`) : ''
        });
      });
    });

    req.on('error', (err) => resolve({ ok: false, status: 0, data: null, error: err.message }));
    req.setTimeout(12000, () => {
      req.destroy(new Error('Délai d\'envoi dépassé'));
    });
    req.write(payload);
    req.end();
  });
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildInvitationEmail({ to, ownerName, companyName, inviteUrl, logoUrl }) {
  const safeTo = escapeHtml(to);
  const safeOwner = escapeHtml(ownerName || 'Le propriétaire de l\'entreprise');
  const safeCompany = escapeHtml(companyName || 'votre entreprise');
  const safeUrl = escapeHtml(inviteUrl);
  const safeLogo = logoUrl ? escapeHtml(logoUrl) : '';

  const subject = `Invitation à rejoindre ${companyName || 'une équipe'} sur KIVO MATIQUE`;

  const text = [
    'Bonjour,',
    '',
    `${ownerName || 'Le propriétaire de l\'entreprise'} vous invite à rejoindre l'équipe de ${companyName || 'son entreprise'} sur KIVO MATIQUE.`,
    '',
    'Pour accepter l\'invitation, ouvrez ce lien :',
    inviteUrl,
    '',
    `Cette invitation est réservée à ${to}. Si vous n'êtes pas concerné, ignorez simplement cet e-mail.`,
    '',
    'KIVO MATIQUE — Devis, factures et gestion d\'entreprise'
  ].join('\n');

  const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Vous êtes invité à rejoindre ${safeCompany} sur KIVO MATIQUE.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F1F5F9;">
    <tr>
      <td align="center" style="padding:36px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 10px 30px rgba(15,23,42,0.06);">
          <tr>
            <td style="background:linear-gradient(135deg,#4F46E5 0%,#7C3AED 100%);padding:${safeLogo ? '22px 32px;text-align:center;' : '28px 32px;'}">
              ${safeLogo
                ? `<div style="background:#FFFFFF;border-radius:14px;padding:12px 22px;display:inline-block;">
                     <img src="${safeLogo}" alt="KIVO MATIQUE" width="220" style="display:block;width:220px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;">
                   </div>
                   <div style="font-size:13px;color:#E0E7FF;margin-top:12px;">Invitation à rejoindre une équipe</div>`
                : `<div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#FFFFFF;">&#187;&nbsp; KIVO MATIQUE</div>
                   <div style="font-size:13px;color:#E0E7FF;margin-top:5px;">Invitation à rejoindre une équipe</div>`}
            </td>
          </tr>
          <tr>
            <td style="padding:34px 32px 8px;">
              <div style="width:52px;height:52px;border-radius:14px;background-color:#EEF2FF;text-align:center;line-height:52px;font-size:26px;">&#128231;</div>
              <h1 style="margin:18px 0 10px;font-size:22px;line-height:1.3;color:#0F172A;font-weight:800;">Vous êtes invité&nbsp;!</h1>
              <p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#475569;">Bonjour,</p>
              <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#475569;">
                <strong style="color:#0F172A;">${safeOwner}</strong> vous invite à rejoindre l'équipe de
                <strong style="color:#0F172A;">${safeCompany}</strong> sur KIVO MATIQUE.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 24px;">
                <tr>
                  <td align="center" style="border-radius:10px;background:linear-gradient(135deg,#4F46E5 0%,#7C3AED 100%);">
                    <a href="${safeUrl}" target="_blank" style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;">Rejoindre l'équipe</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 6px;font-size:13px;line-height:1.6;color:#64748B;">Le bouton ne fonctionne pas&nbsp;? Copiez ce lien dans votre navigateur&nbsp;:</p>
              <p style="margin:0 0 24px;font-size:12px;line-height:1.6;word-break:break-all;">
                <a href="${safeUrl}" target="_blank" style="color:#4F46E5;text-decoration:underline;">${safeUrl}</a>
              </p>
              <div style="border-top:1px solid #E2E8F0;padding-top:18px;">
                <p style="margin:0;font-size:13px;line-height:1.65;color:#64748B;">
                  Cette invitation est réservée à <strong style="color:#334155;">${safeTo}</strong>.
                  Si vous n'êtes pas concerné, ignorez simplement cet e-mail.
                </p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F8FAFC;padding:18px 32px;text-align:center;border-top:1px solid #E2E8F0;">
              <p style="margin:0;font-size:12px;line-height:1.6;color:#94A3B8;">KIVO MATIQUE — Devis, factures et gestion d'entreprise</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}

/**
 * Envoie l'e-mail d'invitation via le premier fournisseur configuré.
 * Ne lève jamais d'exception : retourne toujours un résultat exploitable.
 */
async function sendInvitationEmail({ to, ownerName, companyName, inviteUrl, replyTo, logoUrl }) {
  const { subject, html, text } = buildInvitationEmail({ to, ownerName, companyName, inviteUrl, logoUrl });

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const from = (process.env.INVITE_FROM_EMAIL || '').trim() || FROM_FALLBACK;
    const payload = {
      from,
      to: [to],
      subject,
      html,
      text
    };
    if (replyTo) payload.reply_to = replyTo;
    const result = await postJson('https://api.resend.com/emails', {
      'Authorization': `Bearer ${resendKey}`
    }, payload);
    if (result.ok) {
      return { sent: true, provider: 'resend' };
    }
    console.error('[Mailer] Resend a refusé l\'envoi:', result.status, result.error);
    return { sent: false, provider: 'resend', reason: 'PROVIDER_ERROR', detail: result.error };
  }

  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  if (brevoKey) {
    const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.INVITE_FROM_EMAIL || '').trim();
    if (!senderEmail) {
      return { sent: false, provider: 'brevo', reason: 'SENDER_NOT_CONFIGURED' };
    }
    const senderName = (process.env.BREVO_SENDER_NAME || 'KIVO MATIQUE').trim();
    const payload = {
      sender: { name: senderName, email: senderEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text
    };
    if (replyTo) payload.replyTo = { email: replyTo };
    const result = await postJson('https://api.brevo.com/v3/smtp/email', {
      'api-key': brevoKey
    }, payload);
    if (result.ok) {
      return { sent: true, provider: 'brevo' };
    }
    console.error('[Mailer] Brevo a refusé l\'envoi:', result.status, result.error);
    return { sent: false, provider: 'brevo', reason: 'PROVIDER_ERROR', detail: result.error };
  }

  return { sent: false, provider: null, reason: 'NOT_CONFIGURED' };
}

module.exports = {
  sendInvitationEmail,
  buildInvitationEmail
};
