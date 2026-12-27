/**
 * KIVO MATIQUE — API Vérification Paiement SasPay (/api/payments/verify)
 * Interroge SasPay puis appelle fulfill_subscription_payment côté base.
 */

const { authenticateUser, supabaseFetch } = require('../_lib/supabase');
const { verifyAndFulfillPayment, verifyAndFulfillCaissePayment } = require('../_lib/saspay');
const caisseConfig = require('../../js/caisse-config');

// Anti-spam en mémoire : 1 vérification max toutes les 3 secondes par paiement
const lastVerifyByPayment = new Map();

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const auth = await authenticateUser(req);
  if (!auth || !auth.user) {
    return res.status(401).json({ error: 'Non authentifié' });
  }
  const userId = auth.user.id;

  const { ref, kind } = req.body || {};
  if (!ref || typeof ref !== 'string') {
    return res.status(400).json({ error: 'Référence de paiement manquante.' });
  }

  if (kind === 'caisse' || String(ref).startsWith('caisse-')) {
    const cRes = await supabaseFetch(
      `/caisse_payments?id=eq.${encodeURIComponent(ref)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`
    );
    if (cRes.status !== 200 || !Array.isArray(cRes.data) || cRes.data.length === 0) {
      return res.status(404).json({ error: 'Paiement caisse introuvable.' });
    }
    const payment = cRes.data[0];
    let periodDays = (caisseConfig.subscription && caisseConfig.subscription.periodDays) || 30;
    try {
      const cfgRes = await supabaseFetch('/caisse_config?key=eq.subscription_pricing&limit=1');
      if (cfgRes.status === 200 && Array.isArray(cfgRes.data) && cfgRes.data[0] && cfgRes.data[0].value && cfgRes.data[0].value.periodDays) {
        periodDays = Number(cfgRes.data[0].value.periodDays) || periodDays;
      }
    } catch (_) {}

    const result = await verifyAndFulfillCaissePayment(payment, periodDays, supabaseFetch);
    if (result.outcome === 'SUCCESS') {
      const sRes = await supabaseFetch(`/caisse_subscriptions?user_id=eq.${encodeURIComponent(userId)}&limit=1`);
      const periodEnd = (sRes.status === 200 && Array.isArray(sRes.data) && sRes.data[0]) ? (sRes.data[0].period_end || null) : (result.periodEnd || null);
      return res.status(200).json({ status: 'SUCCESS', kind: 'caisse', periodEnd });
    }
    return res.status(200).json({ status: result.outcome, kind: 'caisse' });
  }

  const pRes = await supabaseFetch(
    `/subscription_payments?id=eq.${encodeURIComponent(ref)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`
  );
  if (pRes.status !== 200 || !Array.isArray(pRes.data) || pRes.data.length === 0) {
    return res.status(404).json({ error: 'Paiement introuvable.' });
  }

  const payment = pRes.data[0];
  const currentStatus = String(payment.status || '').toLowerCase();
  const isSeat = String(payment.plan || '').toLowerCase().trim() === 'seat';

  const buildSuccessPayload = async () => {
    if (isSeat) {
      const sRes = await supabaseFetch(
        `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1&select=extra_seats`
      );
      const extraSeats = (sRes.status === 200 && Array.isArray(sRes.data) && sRes.data[0])
        ? (parseInt(sRes.data[0].extra_seats || 0, 10) || 0)
        : null;
      return { status: 'SUCCESS', kind: 'seat', extraSeats };
    }
    const bRes = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1&select=plan_expires_at,plan_period_end`
    );
    const periodEnd = (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0])
      ? (bRes.data[0].plan_expires_at || bRes.data[0].plan_period_end || null)
      : null;
    return { status: 'SUCCESS', kind: 'subscription', periodEnd };
  };

  if (currentStatus === 'succeeded' || currentStatus === 'success') {
    return res.status(200).json(await buildSuccessPayload());
  }

  if (currentStatus === 'failed') {
    return res.status(200).json({ status: 'FAILED' });
  }

  // Limite 1 appel toutes les 3 secondes par paiement
  const now = Date.now();
  const lastCall = lastVerifyByPayment.get(payment.id) || 0;
  const dbUpdated = payment.updated_at ? Date.parse(payment.updated_at) : 0;
  if ((now - lastCall < 3000) || (dbUpdated && (now - dbUpdated < 3000))) {
    return res.status(200).json({ status: 'PENDING' });
  }
  lastVerifyByPayment.set(payment.id, now);

  const result = await verifyAndFulfillPayment(payment, supabaseFetch);

  if (result.outcome === 'SUCCESS') {
    return res.status(200).json(await buildSuccessPayload());
  }

  return res.status(200).json({ status: result.outcome });
};
