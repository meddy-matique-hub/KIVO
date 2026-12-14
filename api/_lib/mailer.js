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

function buildInvitationEmail({ to, ownerName, companyName, inviteUrl, logoUrl, inviteRef }) {
  const safeTo = escapeHtml(to);
  const safeOwner = escapeHtml(ownerName || 'Le propriétaire de l\'entreprise');
  const safeCompany = escapeHtml(companyName || 'votre entreprise');
  const safeUrl = escapeHtml(inviteUrl);
  const safeLogo = logoUrl ? escapeHtml(logoUrl) : '';
  const safeRef = inviteRef ? escapeHtml(inviteRef) : '';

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

  // Dégradé de marque KIVO (cyan → indigo → violet), réutilisé partout.
  // Les textes en dégradé portent TOUJOURS une couleur de repli (color:) :
  // les clients qui ignorent background-clip affichent le dégradé en aplat.
  const BRAND_GRADIENT = 'linear-gradient(135deg,#22D3EE 0%,#6366F1 55%,#A855F7 100%)';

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
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 12px 34px rgba(15,23,42,0.10);">

          <!-- ══ EN-TÊTE NOIR + LOGO ══════════════════════════════════ -->
          <tr>
            <td style="background-color:#0A0A0F;padding:30px 32px 24px;text-align:center;">
              ${safeLogo
                ? `<img src="${safeLogo}" alt="KIVO MATIQUE" width="230" style="display:inline-block;width:230px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;">`
                : `<div style="font-size:24px;font-weight:800;letter-spacing:-0.02em;color:#FFFFFF;">&#187;&nbsp; KIVO MATIQUE</div>`}
              <div style="font-size:11px;font-weight:600;letter-spacing:0.18em;text-transform:uppercase;color:#8B8B96;margin-top:16px;">Invitation à rejoindre une équipe</div>
            </td>
          </tr>

          <!-- ══ CORPS ════════════════════════════════════════════════ -->
          <tr>
            <td style="padding:36px 34px 10px;">
              <h1 style="margin:0 0 16px;font-size:27px;line-height:1.28;color:#0F172A;font-weight:800;letter-spacing:-0.01em;">
                Vous êtes
                <span style="background:${BRAND_GRADIENT};-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:#6366F1;">invité</span>&nbsp;!
              </h1>
              <p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#475569;">Bonjour,</p>
              <p style="margin:0 0 28px;font-size:15px;line-height:1.65;color:#475569;">
                <strong style="color:#0F172A;">${safeOwner}</strong> vous invite à rejoindre l'équipe de
                <strong style="color:#0F172A;">${safeCompany}</strong> sur KIVO MATIQUE.
              </p>

              <!-- Bouton pilule en dégradé -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 28px;">
                <tr>
                  <td align="center" style="border-radius:999px;background:${BRAND_GRADIENT};box-shadow:0 10px 24px rgba(99,102,241,0.35);">
                    <a href="${safeUrl}" target="_blank" style="display:inline-block;padding:16px 42px;border-radius:999px;font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;letter-spacing:0.01em;">&#8594;&nbsp; Rejoindre l'équipe</a>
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

          <!-- ══ PIED DE PAGE NOIR ════════════════════════════════════ -->
          <tr>
            <td style="background-color:#0A0A0F;padding:26px 32px 24px;text-align:center;">
              <p style="margin:0 0 8px;font-size:15px;font-weight:600;color:#F1F5F9;">Merci d'être avec nous&nbsp;!</p>
              <p style="margin:0 0 10px;">
                <span style="background:${BRAND_GRADIENT};-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:#6366F1;font-size:17px;font-weight:800;letter-spacing:0.06em;">KIVO MATIQUE</span>
              </p>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#77778A;">Devis, factures et gestion d'entreprise${safeRef ? ` · Réf. #${safeRef}` : ''}</p>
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
 * Envoie un e-mail HTML/texte via le premier fournisseur configuré (Resend ou Brevo).
 * Ne lève jamais d'exception : retourne toujours un résultat exploitable.
 */
async function sendTransactionalEmail({ to, subject, html, text, replyTo }) {
  if (!to || !subject) {
    return { sent: false, provider: null, reason: 'INVALID_PARAMS' };
  }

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

/**
 * Envoie l'e-mail d'invitation via le premier fournisseur configuré.
 */
async function sendInvitationEmail({ to, ownerName, companyName, inviteUrl, replyTo, logoUrl, inviteRef }) {
  const { subject, html, text } = buildInvitationEmail({ to, ownerName, companyName, inviteUrl, logoUrl, inviteRef });
  return sendTransactionalEmail({ to, subject, html, text, replyTo });
}

function buildSubscriptionExpiryEmail({ ownerName, companyName, planName, daysLeft, isGracePeriod, periodEndLabel, renewUrl, freeUrl, logoUrl }) {
  const safePlan = escapeHtml(planName || 'Pro');
  const safeOwner = escapeHtml(ownerName || companyName || 'Client KIVO');
  const safeDays = Math.max(0, Number(daysLeft) || 0);
  const safeEnd = escapeHtml(periodEndLabel || 'très prochainement');
  const safeRenewUrl = escapeHtml(renewUrl || 'https://kivo-68rg.vercel.app/#pricing');
  const safeFreeUrl = escapeHtml(freeUrl || 'https://kivo-68rg.vercel.app/#settings/forfait');
  const safeLogo = logoUrl ? escapeHtml(logoUrl) : '';
  const BRAND_GRADIENT = 'linear-gradient(135deg,#22D3EE 0%,#6366F1 55%,#A855F7 100%)';

  const dayWord = safeDays > 1 ? 'jours' : 'jour';
  const subject = isGracePeriod
    ? `KIVO MATIQUE — ${safeDays} ${dayWord} restant(s) avant le passage au forfait Gratuit`
    : `KIVO MATIQUE — Votre forfait ${planName || 'Pro'} expire dans ${safeDays} ${dayWord}`;

  const headline = isGracePeriod
    ? `Dernier délai : ${safeDays} ${dayWord} avant bascule en Gratuit`
    : `Votre forfait ${safePlan} arrive à échéance (${safeDays} ${dayWord} restant${safeDays > 1 ? 's' : ''})`;

  const detailLine = isGracePeriod
    ? `Votre période de grâce se termine dans <strong>${safeDays} ${dayWord}</strong>. Sans renouvellement, votre compte repassera automatiquement sur le forfait <strong>Gratuit</strong>.`
    : `Votre forfait <strong>${safePlan}</strong> arrive à échéance le <strong>${safeEnd}</strong> (dans ${safeDays} ${dayWord}).`;

  const text = [
    `Bonjour ${ownerName || ''},`,
    '',
    isGracePeriod
      ? `Votre période de grâce pour le forfait ${planName} se termine dans ${safeDays} ${dayWord}. Sans paiement, votre compte repassera automatiquement au forfait Gratuit.`
      : `Votre forfait ${planName} arrive à échéance le ${periodEndLabel} (dans ${safeDays} ${dayWord}).`,
    '',
    'Bonne nouvelle : aucune donnée ne sera perdue (vos factures, devis, clients et paramètres restent 100 % conservés).',
    '',
    `1) Renouveler / Payer maintenant : ${renewUrl}`,
    `2) Repasser au forfait Gratuit dès maintenant : ${freeUrl}`,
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
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F1F5F9;">
    <tr>
      <td align="center" style="padding:36px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 12px 34px rgba(15,23,42,0.10);">
          <tr>
            <td style="background-color:#0A0A0F;padding:28px 32px 22px;text-align:center;">
              ${safeLogo
                ? `<img src="${safeLogo}" alt="KIVO MATIQUE" width="210" style="display:inline-block;width:210px;max-width:100%;height:auto;border:0;">`
                : `<div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#FFFFFF;">KIVO MATIQUE</div>`}
              <div style="font-size:11px;font-weight:600;letter-spacing:0.16em;text-transform:uppercase;color:#F59E0B;margin-top:14px;">Rappel d'échéance d'abonnement</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 22px;">
              <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#0F172A;font-weight:800;">${headline}</h1>
              <p style="margin:0 0 12px;font-size:15px;line-height:1.65;color:#475569;">Bonjour <strong style="color:#0F172A;">${safeOwner}</strong>,</p>
              <p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:#475569;">${detailLine}</p>
              <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;padding:14px 16px;margin:0 0 24px;font-size:13.5px;line-height:1.55;color:#065F46;">
                <strong>Vos données sont en sécurité :</strong> même si vous repassez au forfait Gratuit, toutes vos factures, devis, clients et informations d'entreprise restent 100 % conservés.
              </div>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 12px;">
                <tr>
                  <td align="center" style="border-radius:12px;background:${BRAND_GRADIENT};">
                    <a href="${safeRenewUrl}" target="_blank" style="display:block;padding:14px 24px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;">Payer / Renouveler mon forfait ${safePlan}</a>
                  </td>
                </tr>
              </table>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td align="center" style="border-radius:12px;border:1px solid #CBD5E1;background:#F8FAFC;">
                    <a href="${safeFreeUrl}" target="_blank" style="display:block;padding:13px 24px;font-size:14px;font-weight:600;color:#334155;text-decoration:none;">Repasser au forfait Gratuit (sans perdre aucune donnée)</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#0A0A0F;padding:22px 32px;text-align:center;">
              <p style="margin:0 0 6px;font-size:15px;font-weight:800;color:#FFFFFF;">KIVO MATIQUE</p>
              <p style="margin:0;font-size:12px;color:#8B8B96;">Devis, factures et gestion d'entreprise</p>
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

async function sendSubscriptionExpiryEmail(params) {
  const { subject, html, text } = buildSubscriptionExpiryEmail(params);
  return sendTransactionalEmail({
    to: params.to,
    subject,
    html,
    text
  });
}

module.exports = {
  sendTransactionalEmail,
  sendInvitationEmail,
  buildInvitationEmail,
  sendSubscriptionExpiryEmail,
  buildSubscriptionExpiryEmail
};
