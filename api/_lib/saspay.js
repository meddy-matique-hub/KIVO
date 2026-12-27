/**
 * KIVO MATIQUE — Client SasPay Serveur
 * Live : https://api.saspay.me/api/v1 — Sandbox : https://sandbox-api.saspay.me/api/v1
 * Aucun secret dans les logs ni les réponses. Montants en chaînes décimales.
 */

const crypto = require('crypto');
const plansConfig = require('../../js/plans.config');

const SASPAY_LIVE_URL = 'https://api.saspay.me/api/v1';
const SASPAY_SANDBOX_URL = 'https://sandbox-api.saspay.me/api/v1';
const REQUEST_TIMEOUT_MS = 10000;

const SERVER_PRICES = {
  pro: {
    monthly: '3990.00',
    annual: '38280.00',
    label: 'Pro'
  },
  business: {
    monthly: '9990.00',
    annual: '95880.00',
    label: 'Business'
  },
  // Siège supplémentaire Business : facturé au même rythme que l'abonnement.
  seat: {
    monthly: '1500.00',
    annual: '14400.00',
    label: 'Siège supplémentaire'
  }
};

/**
 * Nettoie une clé API telle qu'elle peut être collée dans une variable
 * d'environnement : espaces/retours à la ligne parasites, guillemets
 * d'enrobage, préfixe « Bearer » dupliqué. Sans jamais exposer la clé.
 */
function sanitizeApiKey(raw) {
  let key = String(raw == null ? '' : raw);
  // Retirer BOM, espaces insécables, caractères « zero-width » et tout
  // caractère de contrôle : une clé copiée depuis un navigateur ou un
  // gestionnaire de mots de passe peut en contenir d'invisibles.
  key = key.replace(/[\u0000-\u0020\u007F-\u009F\u200B-\u200D\uFEFF]/g, '');
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  // Un « Bearer » déjà collé dans la valeur serait doublé par l'en-tête.
  key = key.replace(/^Bearer/i, '');
  return key;
}

let _resolvedBase = { key: '', url: '' };

function normalizeBaseUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}

function getApiBaseOverride() {
  return normalizeBaseUrl(process.env.SASPAY_BASE_URL);
}

/**
 * Environnements SasPay (deux bases distinctes, deux comptes distincts) :
 * - LIVE    : https://api.saspay.me/api/v1
 * - SANDBOX : https://sandbox-api.saspay.me/api/v1
 *
 * Le préfixe sk_test_/sk_live_ n'est qu'une étiquette : une clé sk_test_ d'un
 * compte live peut très bien fonctionner sur l'URL live. On essaie donc
 * l'environnement le plus probable d'après le préfixe, puis l'autre en cas
 * de 401. L'environnement qui accepte la clé est mémorisé.
 */
function getApiBaseCandidates() {
  const override = getApiBaseOverride();
  if (override) return [override];
  const key = sanitizeApiKey(process.env.SASPAY_API_KEY);
  const preferred = /^sk_test_/i.test(key) ? SASPAY_SANDBOX_URL : SASPAY_LIVE_URL;
  const other = preferred === SASPAY_SANDBOX_URL ? SASPAY_LIVE_URL : SASPAY_SANDBOX_URL;
  return [preferred, other];
}

function getApiBaseUrl() {
  const override = getApiBaseOverride();
  if (override) return override;
  const key = sanitizeApiKey(process.env.SASPAY_API_KEY);
  if (_resolvedBase.key === key && _resolvedBase.url) return _resolvedBase.url;
  return getApiBaseCandidates()[0];
}

function getApiKeyInfo(raw) {
  const original = String(raw == null ? '' : raw);
  const key = sanitizeApiKey(original);
  const trimmed = original.trim();
  const isTest = /^sk_test_/i.test(key);
  const isLive = /^sk_live_/i.test(key);
  const baseUrl = getApiBaseUrl();
  return {
    present: key.length > 0,
    length: key.length,
    keyType: isLive ? 'live' : (isTest ? 'test' : 'unknown'),
    environment: baseUrl.includes('sandbox') ? 'sandbox' : 'live',
    baseUrl,
    hadSurroundingWhitespace: original !== trimmed,
    hadQuotes: /^["']/.test(trimmed),
    hadBearerPrefix: /^Bearer\s+/i.test(trimmed)
  };
}

function getServerPrice(planId, cycle, extraSeats = 0) {
  const p = String(planId || '').toLowerCase().trim();
  const c = (cycle === 'annual' || cycle === 'yearly') ? 'annual' : (cycle === 'monthly' ? 'monthly' : null);
  if (!SERVER_PRICES[p] || !c) return null;

  const baseAmount = Number(SERVER_PRICES[p][c]);
  const seats = Math.max(0, parseInt(extraSeats, 10) || 0);
  // Les sièges supplémentaires ne concernent que le forfait Business. Un achat
  // de siège unitaire n'inclut évidemment aucun autre siège.
  const billableSeats = (p === 'business') ? seats : 0;
  const seatAmount = billableSeats * Number(SERVER_PRICES.seat[c]);
  const total = baseAmount + seatAmount;

  return {
    planId: p,
    cycle: c,
    amountStr: total.toFixed(2),
    amountNum: total,
    baseAmountNum: baseAmount,
    extraSeats: billableSeats,
    seatAmountNum: seatAmount,
    currency: 'XAF',
    label: SERVER_PRICES[p].label
  };
}

function isCountryCongo(country) {
  const c = String(country || '').trim().toLowerCase();
  // Congo-Brazzaville ou non renseigné (défaut Congo pour l'intégration SasPay en zone FCFA)
  return !c || c === 'cg' || c === 'congo' || c === 'congo-brazzaville' || c === 'république du congo' || c === 'republique du congo';
}

function isEmailInRollout(email) {
  const rollout = (process.env.SASPAY_ROLLOUT || '').trim();
  // Par défaut (variable absente ou vide) : paiement ouvert à tous les comptes
  // du pays supporté. Mettre une liste d'emails ou '*' pour restreindre.
  if (!rollout) return true;
  if (rollout === '*') return true;
  const userEmail = String(email || '').trim().toLowerCase();
  if (!userEmail) return false;
  const allowed = rollout.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(userEmail);
}

/**
 * Indique si SasPay peut réellement encaisser pour cet utilisateur.
 * Le paiement hébergé (Mobile Money et carte bancaire) est ouvert à tous les pays.
 */
function getSasPayStatus(email, country) {
  const keyInfo = getApiKeyInfo(process.env.SASPAY_API_KEY);
  if (!keyInfo.present) {
    return { enabled: false, reason: 'SASPAY_API_KEY_MISSING', keyInfo };
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { enabled: false, reason: 'SUPABASE_SERVICE_ROLE_KEY_MISSING', keyInfo };
  }
  if (!isEmailInRollout(email)) {
    return { enabled: false, reason: 'EMAIL_NOT_ALLOWED', keyInfo };
  }
  return { enabled: true, reason: 'OK', keyInfo };
}

function isUserEnabledForSasPay(email, country) {
  return getSasPayStatus(email, country).enabled;
}

async function saspayRequest(method, path, body = null, extraHeaders = null) {
  const apiKey = sanitizeApiKey(process.env.SASPAY_API_KEY);
  if (!apiKey) {
    throw new Error('SASPAY_API_KEY_MISSING');
  }

  const headers = {
    'Authorization': `Bearer ${apiKey}`,
    'Accept': 'application/json',
    ...(extraHeaders || {})
  };
  let bodyJson = null;
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
    bodyJson = JSON.stringify(body);
  }

  const cachedBase = _resolvedBase.key === apiKey && _resolvedBase.url ? _resolvedBase.url : null;
  const candidates = cachedBase ? [cachedBase] : getApiBaseCandidates();

  let lastError = null;

  for (let i = 0; i < candidates.length; i++) {
    const base = candidates[i];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let res;
    let parsed = null;

    try {
      const fetchOpts = { method, headers, signal: controller.signal };
      if (bodyJson !== null) fetchOpts.body = bodyJson;
      res = await fetch(`${base}${path}`, fetchOpts);
      const text = await res.text();
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch (_) {
          parsed = null;
        }
      }
    } finally {
      clearTimeout(timer);
    }

    // 401 = clé inconnue de CET environnement. Le préfixe sk_test_/sk_live_
    // n'étant qu'une étiquette, on essaie l'autre base avant d'abandonner.
    if (res.status === 401 && i < candidates.length - 1) {
      console.warn('[SasPay] Clé refusée sur', base, '— nouvel essai sur l\'autre environnement.');
      continue;
    }

    if (!res.ok) {
      const err = new Error(`SASPAY_HTTP_${res.status}`);
      err.status = res.status;
      // Conserver le corps pour les logs serveur (jamais renvoyé tel quel au client).
      err.providerBody = parsed;
      err.baseUrl = base;
      if (res.status === 401) {
        // Diagnostic non sensible : type de clé, longueur, parasites éventuels.
        console.error('[SasPay] HTTP 401 — clé API refusée.', JSON.stringify(getApiKeyInfo(process.env.SASPAY_API_KEY)));
      }
      lastError = err;
      throw err;
    }

    // Mémoriser l'environnement qui accepte cette clé.
    _resolvedBase = { key: apiKey, url: base };
    return (parsed && parsed.data !== undefined) ? parsed.data : parsed;
  }

  throw lastError || new Error('SASPAY_UNAVAILABLE');
}

async function createCheckoutSession(payload, idempotencyKey = null) {
  const headers = idempotencyKey ? { 'Idempotency-Key': String(idempotencyKey) } : null;
  return saspayRequest('POST', '/checkout-sessions/', payload, headers);
}

async function getCheckoutSessionStatus(sessionId) {
  return saspayRequest('GET', `/checkout-sessions/${encodeURIComponent(sessionId)}/status/`);
}

async function verifyPayment(paymentId) {
  return saspayRequest('GET', `/payments/${encodeURIComponent(paymentId)}/verify/`);
}

function verifyWebhookSignature(rawBodyBuffer, signatureHeader, timestampHeader) {
  const secret = process.env.SASPAY_WEBHOOK_SECRET;
  if (!secret || !signatureHeader || !timestampHeader || !rawBodyBuffer) {
    return false;
  }

  const tsNum = Number(timestampHeader);
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > 300) {
    return false;
  }

  const sig = String(signatureHeader).trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sig)) {
    return false;
  }

  const prefix = Buffer.from(`${timestampHeader}.`, 'utf8');
  const bodyBuf = Buffer.isBuffer(rawBodyBuffer) ? rawBodyBuffer : Buffer.from(String(rawBodyBuffer), 'utf8');
  const signedPayload = Buffer.concat([prefix, bodyBuf]);
  const expectedHex = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex').toLowerCase();

  const sigBuf = Buffer.from(sig, 'hex');
  const expBuf = Buffer.from(expectedHex, 'hex');
  if (sigBuf.length !== expBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Active réellement l'abonnement après un paiement SUCCESS.
 *
 * On ne dépend plus de la fonction SQL fulfill_subscription_payment (dont le
 * contenu n'est pas versionné) : on écrit nous-mêmes les dates de période.
 * L'opération est idempotente : le paiement n'est marqué « succeeded » que
 * s'il était encore « pending ».
 */
/**
 * Verrou idempotent d'un paiement : pending -> succeeded.
 * Le paiement n'est marqué « succeeded » que s'il était encore « pending »,
 * ce qui garantit qu'un webhook et une vérification simultanés ne peuvent
 * pas activer deux fois le même achat.
 */
async function claimPendingPayment(paymentRow, providerPaymentId, charged, net, now, supabaseFetch) {
  const paymentId = paymentRow.id;

  const claimBody = {
    status: 'succeeded',
    provider_payment_id: providerPaymentId ? String(providerPaymentId) : null,
    charged_amount: Number(charged) || Number(paymentRow.amount) || 0,
    net_amount: Number(net) || Number(paymentRow.amount) || 0,
    updated_at: now.toISOString()
  };

  let claimRes = await supabaseFetch(
    `/subscription_payments?id=eq.${encodeURIComponent(paymentId)}&status=eq.pending`,
    {
      method: 'PATCH',
      headers: { 'Prefer': 'return=representation' },
      body: claimBody
    }
  );

  // Certaines bases n'ont pas charged_amount/net_amount : on retente avec
  // un corps minimal pour ne jamais bloquer un paiement réellement encaissé.
  if (claimRes.status < 200 || claimRes.status >= 300) {
    claimRes = await supabaseFetch(
      `/subscription_payments?id=eq.${encodeURIComponent(paymentId)}&status=eq.pending`,
      {
        method: 'PATCH',
        headers: { 'Prefer': 'return=representation' },
        body: {
          status: 'succeeded',
          provider_payment_id: providerPaymentId ? String(providerPaymentId) : null,
          updated_at: now.toISOString()
        }
      }
    );
  }
  if (claimRes.status < 200 || claimRes.status >= 300) {
    claimRes = await supabaseFetch(
      `/subscription_payments?id=eq.${encodeURIComponent(paymentId)}&status=eq.pending`,
      {
        method: 'PATCH',
        headers: { 'Prefer': 'return=representation' },
        body: { status: 'succeeded', updated_at: now.toISOString() }
      }
    );
  }

  const claimed = claimRes.status >= 200 && claimRes.status < 300 &&
    Array.isArray(claimRes.data) && claimRes.data.length > 0;

  if (claimed) {
    return { claimed: true, status: 'succeeded' };
  }

  // Déjà traité par un webhook / un autre appel : relire le statut réel.
  const checkRes = await supabaseFetch(
    `/subscription_payments?id=eq.${encodeURIComponent(paymentId)}&select=status&limit=1`
  );
  const status = (checkRes.status === 200 && Array.isArray(checkRes.data) && checkRes.data[0])
    ? String(checkRes.data[0].status || '').toLowerCase()
    : '';

  return { claimed: false, status };
}

/**
 * Active un achat de siège supplémentaire : incrémente extra_seats sur le
 * compte Business du propriétaire. Idempotent grâce au verrou paiement.
 */
async function activateSeatPayment(paymentRow, providerPaymentId, charged, net, supabaseFetch) {
  const now = new Date();
  const claim = await claimPendingPayment(paymentRow, providerPaymentId, charged, net, now, supabaseFetch);

  if (!claim.claimed && claim.status !== 'succeeded' && claim.status !== 'success') {
    return { outcome: claim.status === 'failed' ? 'FAILED' : 'PENDING', kind: 'seat' };
  }

  const bRes = await supabaseFetch(
    `/business_settings?user_id=eq.${encodeURIComponent(paymentRow.user_id)}&order=created_at.desc&limit=1`
  );
  const settings = (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) ? bRes.data[0] : null;
  if (!settings || !settings.id) {
    if (claim.claimed) {
      await supabaseFetch(
        `/subscription_payments?id=eq.${encodeURIComponent(paymentRow.id)}&status=eq.succeeded`,
        { method: 'PATCH', body: { status: 'pending', updated_at: new Date().toISOString() } }
      ).catch(() => {});
    }
    return { outcome: 'PENDING', kind: 'seat' };
  }

  const currentSeats = Math.max(0, parseInt(settings.extra_seats || 0, 10) || 0);
  const nextSeats = currentSeats + 1;

  const writeRes = await supabaseFetch(
    `/business_settings?id=eq.${encodeURIComponent(settings.id)}`,
    {
      method: 'PATCH',
      headers: { 'Prefer': 'return=representation' },
      body: { extra_seats: nextSeats, updated_at: now.toISOString() }
    }
  );

  if (writeRes.status < 200 || writeRes.status >= 300) {
    console.error('[SasPay Fulfill] Ajout du siège échoué:', writeRes.status, JSON.stringify(writeRes.data || {}));
    if (claim.claimed) {
      await supabaseFetch(
        `/subscription_payments?id=eq.${encodeURIComponent(paymentRow.id)}&status=eq.succeeded`,
        { method: 'PATCH', body: { status: 'pending', updated_at: new Date().toISOString() } }
      ).catch(() => {});
    }
    return { outcome: 'PENDING', kind: 'seat' };
  }

  return { outcome: 'SUCCESS', kind: 'seat', extraSeats: nextSeats };
}

async function activateSubscriptionPayment(paymentRow, providerPaymentId, charged, net, supabaseFetch) {
  if (!paymentRow || !paymentRow.id || !paymentRow.user_id) {
    return { outcome: 'FAILED' };
  }

  // Achat de siège : ne touche pas aux dates d'abonnement.
  const rawPlan = String(paymentRow.plan || '').toLowerCase().trim();
  if (rawPlan === 'seat' || rawPlan === 'siège' || rawPlan === 'siege') {
    return activateSeatPayment(paymentRow, providerPaymentId, charged, net, supabaseFetch);
  }

  const paymentId = paymentRow.id;
  const userId = paymentRow.user_id;
  const planId = plansConfig.normalizePlanId(paymentRow.plan);
  const rawCycle = String(paymentRow.cycle || '').toLowerCase();
  const cycle = (rawCycle === 'yearly' || rawCycle === 'annual') ? 'annual' : 'monthly';

  if (planId === 'gratuit') {
    return { outcome: 'FAILED' };
  }

  // 1) Lire les réglages existants (avant le verrou pour pouvoir détecter
  //    une activation déjà faite lors d'un appel précédent).
  const bRes = await supabaseFetch(
    `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1`
  );
  const settings = (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) ? bRes.data[0] : null;

  const now = new Date();
  const currentPlan = plansConfig.normalizePlanId(settings && (settings.current_plan || settings.subscription_tier));
  const currentEndRaw = settings && (settings.plan_expires_at || settings.plan_period_end);
  const currentEnd = currentEndRaw ? new Date(currentEndRaw) : null;
  const alreadyActiveForThisPlan = currentPlan === planId &&
    currentEnd && !isNaN(currentEnd.getTime()) && currentEnd > now;

  // 2) Verrou idempotent : pending -> succeeded
  const claim = await claimPendingPayment(paymentRow, providerPaymentId, charged, net, now, supabaseFetch);
  const claimed = claim.claimed;

  if (!claimed) {
    // Déjà traité par un webhook / un autre appel : ne pas prolonger deux fois.
    if (claim.status === 'succeeded' || claim.status === 'success') {
      if (alreadyActiveForThisPlan) {
        return { outcome: 'SUCCESS', periodEnd: currentEnd.toISOString() };
      }
      // Paiement encaissé mais abonnement non écrit (échec précédent) :
      // on poursuit l'activation pour une période démarrant maintenant.
    } else if (claim.status === 'failed') {
      return { outcome: 'FAILED' };
    } else {
      return { outcome: 'PENDING' };
    }
  }

  // Même forfait encore actif = renouvellement : on prolonge à partir de la fin
  // de la période en cours. Changement de forfait / récupération = à partir de maintenant.
  let periodStart = now;
  if (claimed && alreadyActiveForThisPlan) {
    periodStart = currentEnd;
  }

  const periodEndIso = plansConfig.calculatePeriodEnd(periodStart.toISOString(), cycle);
  if (!periodEndIso) {
    return { outcome: 'PENDING' };
  }

  const dbPlan = planId === 'business' ? 'Business' : 'Pro';
  const fullPayload = {
    current_plan: dbPlan,
    subscription_tier: dbPlan,
    subscription_cycle: cycle,
    plan_period_start: periodStart.toISOString(),
    plan_expires_at: periodEndIso,
    plan_period_end: periodEndIso,
    subscription_status: 'active',
    cancel_at_period_end: false,
    updated_at: now.toISOString()
  };

  // Certaines bases anciennes n'ont pas toutes ces colonnes : on retente avec
  // un jeu minimal pour ne jamais bloquer un paiement déjà encaissé.
  const minimalPayload = {
    current_plan: dbPlan,
    subscription_tier: dbPlan,
    plan_expires_at: periodEndIso,
    plan_period_end: periodEndIso,
    subscription_status: 'active',
    updated_at: now.toISOString()
  };

  // Jeux de champs de plus en plus minimaux : une colonne absente ou une
  // contrainte ancienne ne doit jamais empêcher l'activation d'un paiement.
  const payloads = [
    fullPayload,
    minimalPayload,
    {
      current_plan: dbPlan,
      subscription_tier: dbPlan,
      plan_expires_at: periodEndIso,
      subscription_status: 'active',
      updated_at: now.toISOString()
    },
    {
      current_plan: dbPlan,
      plan_expires_at: periodEndIso,
      updated_at: now.toISOString()
    },
    {
      current_plan: dbPlan,
      plan_expires_at: periodEndIso
    },
    {
      current_plan: dbPlan,
      subscription_tier: dbPlan,
      plan_period_end: periodEndIso,
      subscription_status: 'active',
      updated_at: now.toISOString()
    },
    {
      current_plan: dbPlan,
      plan_period_end: periodEndIso,
      updated_at: now.toISOString()
    },
    {
      current_plan: planId,
      plan_expires_at: periodEndIso
    }
  ];

  let writeRes = null;
  for (const payload of payloads) {
    writeRes = settings && settings.id
      ? await supabaseFetch(`/business_settings?id=eq.${encodeURIComponent(settings.id)}`, {
        method: 'PATCH',
        headers: { 'Prefer': 'return=representation' },
        body: payload
      })
      : await supabaseFetch('/business_settings', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: { user_id: userId, ...payload }
      });

    if (writeRes.status >= 200 && writeRes.status < 300) break;
    console.warn('[SasPay Fulfill] Écriture abonnement refusée, nouvel essai minimal:', writeRes.status);
  }

  if (writeRes.status < 200 || writeRes.status >= 300) {
    console.error('[SasPay Fulfill] Activation abonnement échouée:', writeRes.status, JSON.stringify(writeRes.data || {}));
    // Le paiement est encaissé : on libère le verrou pour qu'une vérification
    // ultérieure puisse réécrire l'abonnement (aucun double débit possible,
    // le paiement reste unique et déjà encaissé côté SasPay).
    if (claimed) {
      await supabaseFetch(
        `/subscription_payments?id=eq.${encodeURIComponent(paymentId)}&status=eq.succeeded`,
        { method: 'PATCH', body: { status: 'pending', updated_at: new Date().toISOString() } }
      ).catch(() => {});
    }
    return { outcome: 'PENDING' };
  }

  // Retour à Business après une expiration : réactiver les membres suspendus par le cron.
  if (planId === 'business' && currentPlan !== 'business') {
    try {
      await supabaseFetch(
        `/team_members?user_id=eq.${encodeURIComponent(userId)}&status=eq.suspended`,
        {
          method: 'PATCH',
          body: { status: 'active', updated_at: now.toISOString() }
        }
      );
    } catch (err) {
      console.warn('[SasPay Fulfill] Réactivation des membres ignorée:', err && err.message);
    }
  }

  return { outcome: 'SUCCESS', periodEnd: periodEndIso };
}

async function readPeriodEnd(userId, supabaseFetch) {
  try {
    const r = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1&select=plan_expires_at,plan_period_end`
    );
    if (r.status === 200 && Array.isArray(r.data) && r.data[0]) {
      return r.data[0].plan_expires_at || r.data[0].plan_period_end || null;
    }
  } catch (_) {}
  return null;
}

/**
 * Vérifie un paiement auprès de SasPay et active l'abonnement si SUCCESS.
 * Retourne { outcome: 'SUCCESS'|'PENDING'|'FAILED', periodEnd?: string }
 */
async function verifyAndFulfillPayment(paymentRow, supabaseFetch) {
  if (!paymentRow) return { outcome: 'FAILED' };

  const currentStatus = String(paymentRow.status || '').toLowerCase();
  if (currentStatus === 'succeeded' || currentStatus === 'success') {
    return { outcome: 'SUCCESS' };
  }
  if (currentStatus === 'failed') {
    return { outcome: 'FAILED' };
  }

  const sessionId = paymentRow.provider_session_id;
  if (!sessionId) {
    return { outcome: 'PENDING' };
  }

  let sessionData = null;
  try {
    sessionData = await getCheckoutSessionStatus(sessionId);
  } catch (err) {
    if (err && (err.status === 404 || err.status === 410)) {
      return { outcome: 'FAILED' };
    }
    return { outcome: 'PENDING' };
  }

  let statusRaw = String(sessionData?.status || '').toUpperCase();
  let providerPaymentId = sessionData?.payment_id || sessionData?.payment?.id || sessionData?.transaction_id || null;
  let charged = sessionData?.charged ?? null;
  let netAmount = sessionData?.net_amount ?? null;
  let remoteAmount = sessionData?.amount ?? null;
  let remoteCurrency = sessionData?.currency ?? null;

  if (providerPaymentId) {
    try {
      const verifyData = await verifyPayment(providerPaymentId);
      if (verifyData) {
        if (verifyData.status) statusRaw = String(verifyData.status).toUpperCase();
        if (verifyData.charged !== undefined) charged = verifyData.charged;
        if (verifyData.net_amount !== undefined) netAmount = verifyData.net_amount;
        if (verifyData.amount !== undefined) remoteAmount = verifyData.amount;
        if (verifyData.currency !== undefined) remoteCurrency = verifyData.currency;
      }
    } catch (_) {
      // Conserver les données de session si verify échoue temporairement
    }
  }

  if (statusRaw === 'SUCCESS') {
    const expectedAmount = Number(paymentRow.amount);
    if (remoteAmount !== null && remoteAmount !== undefined && Number(remoteAmount) !== expectedAmount) {
      return { outcome: 'FAILED' };
    }
    if (remoteCurrency && String(remoteCurrency).toUpperCase() !== String(paymentRow.currency || 'XAF').toUpperCase()) {
      return { outcome: 'FAILED' };
    }

    return activateSubscriptionPayment(
      paymentRow,
      providerPaymentId ? String(providerPaymentId) : String(sessionId),
      charged !== null && charged !== undefined ? charged : paymentRow.amount,
      netAmount !== null && netAmount !== undefined ? netAmount : paymentRow.amount,
      supabaseFetch
    );
  }

  if (statusRaw === 'FAILED' || statusRaw === 'CANCELLED' || statusRaw === 'EXPIRED') {
    await supabaseFetch(`/subscription_payments?id=eq.${encodeURIComponent(paymentRow.id)}&status=eq.pending`, {
      method: 'PATCH',
      body: { status: 'failed', updated_at: new Date().toISOString() }
    });
    return { outcome: 'FAILED' };
  }

  return { outcome: 'PENDING' };
}

/**
 * Active un abonnement mensuel KIVO Caisse global au compte (caisse_subscriptions).
 * Idempotent : verrouille caisse_payments pending -> succeeded avant d'écrire la période.
 */
async function activateCaisseSubscriptionPayment(paymentRow, providerPaymentId, charged, net, periodDays, supabaseFetch) {
  if (!paymentRow || !paymentRow.id || !paymentRow.user_id) {
    return { outcome: 'FAILED', kind: 'caisse' };
  }
  const paymentId = paymentRow.id;
  const userId = paymentRow.user_id;
  const now = new Date();
  const days = Math.max(1, Number(periodDays) || 30);

  const claimRes = await supabaseFetch(
    `/caisse_payments?id=eq.${encodeURIComponent(paymentId)}&status=eq.pending`,
    {
      method: 'PATCH',
      headers: { 'Prefer': 'return=representation' },
      body: {
        status: 'succeeded',
        provider_payment_id: providerPaymentId ? String(providerPaymentId) : null,
        charged: Number(charged) || Number(paymentRow.amount) || 0,
        net_amount: Number(net) || Number(paymentRow.amount) || 0,
        updated_at: now.toISOString()
      }
    }
  );

  const claimed = claimRes.status >= 200 && claimRes.status < 300 &&
    Array.isArray(claimRes.data) && claimRes.data.length > 0;

  let existing = null;
  try {
    const sRes = await supabaseFetch(`/caisse_subscriptions?user_id=eq.${encodeURIComponent(userId)}&limit=1`);
    if (sRes.status === 200 && Array.isArray(sRes.data)) existing = sRes.data[0] || null;
  } catch (_) {}

  if (!claimed) {
    const chk = await supabaseFetch(`/caisse_payments?id=eq.${encodeURIComponent(paymentId)}&select=status&limit=1`);
    const st = (chk.status === 200 && Array.isArray(chk.data) && chk.data[0]) ? String(chk.data[0].status || '').toLowerCase() : '';
    if (st === 'succeeded' || st === 'success') {
      if (existing && existing.period_end && new Date(existing.period_end) > now) {
        return { outcome: 'SUCCESS', kind: 'caisse', periodEnd: existing.period_end };
      }
    } else if (st === 'failed') {
      return { outcome: 'FAILED', kind: 'caisse' };
    } else {
      return { outcome: 'PENDING', kind: 'caisse' };
    }
  }

  const curEnd = existing && existing.period_end ? new Date(existing.period_end) : null;
  const baseStart = (curEnd && !isNaN(curEnd.getTime()) && curEnd > now) ? curEnd : now;
  const periodEndIso = new Date(baseStart.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
  const periodStartIso = (existing && existing.period_start && curEnd && curEnd > now) ? existing.period_start : now.toISOString();

  const writeRes = await supabaseFetch('/caisse_subscriptions?on_conflict=user_id', {
    method: 'POST',
    headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
    body: {
      user_id: userId,
      status: 'active',
      plan_code: 'caisse_monthly',
      monthly_price: Number(paymentRow.amount) || 0,
      currency: paymentRow.currency || 'XAF',
      period_start: periodStartIso,
      period_end: periodEndIso,
      last_payment_ref: paymentId,
      is_test: false,
      updated_at: now.toISOString()
    }
  });

  if (writeRes.status < 200 || writeRes.status >= 300) {
    console.error('[Caisse Fulfill] Écriture caisse_subscriptions échouée:', writeRes.status);
    if (claimed) {
      await supabaseFetch(
        `/caisse_payments?id=eq.${encodeURIComponent(paymentId)}&status=eq.succeeded`,
        { method: 'PATCH', body: { status: 'pending', updated_at: new Date().toISOString() } }
      ).catch(() => {});
    }
    return { outcome: 'PENDING', kind: 'caisse' };
  }

  return { outcome: 'SUCCESS', kind: 'caisse', periodEnd: periodEndIso };
}

async function verifyAndFulfillCaissePayment(paymentRow, periodDays, supabaseFetch) {
  if (!paymentRow) return { outcome: 'FAILED', kind: 'caisse' };
  const currentStatus = String(paymentRow.status || '').toLowerCase();
  if (currentStatus === 'succeeded' || currentStatus === 'success') {
    return { outcome: 'SUCCESS', kind: 'caisse' };
  }
  if (currentStatus === 'failed') {
    return { outcome: 'FAILED', kind: 'caisse' };
  }
  const sessionId = paymentRow.provider_session_id;
  if (!sessionId) return { outcome: 'PENDING', kind: 'caisse' };

  let sessionData = null;
  try {
    sessionData = await getCheckoutSessionStatus(sessionId);
  } catch (err) {
    if (err && (err.status === 404 || err.status === 410)) return { outcome: 'FAILED', kind: 'caisse' };
    return { outcome: 'PENDING', kind: 'caisse' };
  }

  let statusRaw = String(sessionData?.status || '').toUpperCase();
  let providerPaymentId = sessionData?.payment_id || sessionData?.payment?.id || sessionData?.transaction_id || null;
  let charged = sessionData?.charged ?? null;
  let netAmount = sessionData?.net_amount ?? null;
  let remoteAmount = sessionData?.amount ?? null;
  let remoteCurrency = sessionData?.currency ?? null;

  if (providerPaymentId) {
    try {
      const verifyData = await verifyPayment(providerPaymentId);
      if (verifyData) {
        if (verifyData.status) statusRaw = String(verifyData.status).toUpperCase();
        if (verifyData.charged !== undefined) charged = verifyData.charged;
        if (verifyData.net_amount !== undefined) netAmount = verifyData.net_amount;
        if (verifyData.amount !== undefined) remoteAmount = verifyData.amount;
        if (verifyData.currency !== undefined) remoteCurrency = verifyData.currency;
      }
    } catch (_) {}
  }

  if (statusRaw === 'SUCCESS') {
    const expectedAmount = Number(paymentRow.amount);
    if (remoteAmount !== null && remoteAmount !== undefined && Number(remoteAmount) !== expectedAmount) {
      return { outcome: 'FAILED', kind: 'caisse' };
    }
    if (remoteCurrency && String(remoteCurrency).toUpperCase() !== String(paymentRow.currency || 'XAF').toUpperCase()) {
      return { outcome: 'FAILED', kind: 'caisse' };
    }
    return activateCaisseSubscriptionPayment(
      paymentRow,
      providerPaymentId ? String(providerPaymentId) : String(sessionId),
      charged !== null && charged !== undefined ? charged : paymentRow.amount,
      netAmount !== null && netAmount !== undefined ? netAmount : paymentRow.amount,
      periodDays,
      supabaseFetch
    );
  }

  if (statusRaw === 'FAILED' || statusRaw === 'CANCELLED' || statusRaw === 'EXPIRED') {
    await supabaseFetch(`/caisse_payments?id=eq.${encodeURIComponent(paymentRow.id)}&status=eq.pending`, {
      method: 'PATCH',
      body: { status: 'failed', updated_at: new Date().toISOString() }
    }).catch(() => {});
    return { outcome: 'FAILED', kind: 'caisse' };
  }

  return { outcome: 'PENDING', kind: 'caisse' };
}

module.exports = {
  SERVER_PRICES,
  getServerPrice,
  getApiBaseUrl,
  isCountryCongo,
  isEmailInRollout,
  getSasPayStatus,
  isUserEnabledForSasPay,
  createCheckoutSession,
  getCheckoutSessionStatus,
  verifyPayment,
  verifyWebhookSignature,
  verifyAndFulfillPayment,
  activateSubscriptionPayment,
  activateCaisseSubscriptionPayment,
  verifyAndFulfillCaissePayment
};

