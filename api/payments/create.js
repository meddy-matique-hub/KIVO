/**
 * KIVO MATIQUE — API Initialisation de Paiement SasPay (/api/payments/create)
 */

const crypto = require('crypto');
const { authenticateUser, supabaseFetch } = require('../_lib/supabase');
const { getUserSubscription } = require('../_lib/quota');
const { validatePromoCode } = require('../_lib/promo');
const { getServerPrice, getSasPayStatus, createCheckoutSession } = require('../_lib/saspay');
const plansConfig = require('../../js/plans.config');
const caisseConfig = require('../../js/caisse-config');

async function handleCaisseCheckout(req, res, auth, forceNew) {
  const userId = auth.user.id;
  const userEmail = auth.user.email || '';

  let caissePricing = Object.assign({}, caisseConfig.subscription || {});
  try {
    const cfgRes = await supabaseFetch('/caisse_config?key=eq.subscription_pricing&limit=1');
    if (cfgRes.status === 200 && Array.isArray(cfgRes.data) && cfgRes.data[0] && cfgRes.data[0].value) {
      caissePricing = Object.assign({}, caissePricing, cfgRes.data[0].value);
    }
  } catch (_) {}

  const amountNum = Number(caissePricing.monthlyPrice) || 4900;
  const currency = String(caissePricing.gatewayCurrency || 'XAF').toUpperCase();
  const periodDays = Number(caissePricing.periodDays) || 30;

  let country = '';
  let customerName = userEmail.split('@')[0] || 'Client KIVO';
  try {
    const bRes = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1&select=country,owner,company_name`
    );
    if (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data[0]) {
      country = bRes.data[0].country || '';
      customerName = bRes.data[0].owner || bRes.data[0].company_name || customerName;
    }
  } catch (_) {}

  const payStatus = getSasPayStatus(userEmail, country);
  if (!payStatus.enabled) {
    return res.status(403).json({
      error: 'Le paiement en ligne n’est pas encore activé sur ce serveur. Utilisez le mode test manuel ou contactez le support KIVO.',
      reason: payStatus.reason
    });
  }

  if (!forceNew) {
    try {
      const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const existingRes = await supabaseFetch(
        `/caisse_payments?user_id=eq.${encodeURIComponent(userId)}&status=eq.pending&created_at=gte.${encodeURIComponent(tenMinAgo)}&order=created_at.desc&limit=1&select=id,checkout_url`
      );
      if (existingRes.status === 200 && Array.isArray(existingRes.data) && existingRes.data[0] && existingRes.data[0].checkout_url) {
        return res.status(200).json({ checkoutUrl: existingRes.data[0].checkout_url, ref: existingRes.data[0].id, kind: 'caisse' });
      }
    } catch (_) {}
  }

  const paymentId = 'caisse-' + crypto.randomUUID();
  const appUrl = (process.env.APP_URL || 'https://kivo-68rg.vercel.app').replace(/\/+$/, '');
  const feeMode = process.env.SASPAY_FEE_MODE || 'DEDUCTED';

  const insertRes = await supabaseFetch('/caisse_payments', {
    method: 'POST',
    headers: { 'Prefer': 'return=representation' },
    body: {
      id: paymentId,
      user_id: userId,
      amount: amountNum,
      currency: currency,
      cycle: 'monthly',
      status: 'pending',
      is_test: false,
      metadata: { kind: 'caisse', periodDays: periodDays }
    }
  });

  if (insertRes.status < 200 || insertRes.status >= 300) {
    return res.status(500).json({
      error: 'Tables de paiement caisse absentes dans Supabase. Exécutez KIVO_CAISSE_SCHEMA.sql.'
    });
  }

  try {
    const session = await createCheckoutSession({
      amount: amountNum.toFixed(2),
      currency: currency,
      customer_email: userEmail,
      customer_name: customerName,
      description: `KIVO Caisse — Abonnement mensuel (${periodDays} jours)`,
      return_url: `${appUrl}/?ref=${encodeURIComponent(paymentId)}&kind=caisse#caisse`,
      metadata: {
        payment_ref: paymentId,
        user_id: userId,
        plan: 'caisse',
        kind: 'caisse',
        cycle: 'monthly',
        periodDays: periodDays
      },
      fee_charge_mode: feeMode
    }, paymentId);

    const checkoutUrl = session && session.checkout_url;
    const providerSessionId = session && session.id;
    if (!checkoutUrl || !providerSessionId) throw new Error('INVALID_PAYMENT_RESPONSE');

    await supabaseFetch(`/caisse_payments?id=eq.${encodeURIComponent(paymentId)}`, {
      method: 'PATCH',
      body: {
        provider_session_id: String(providerSessionId),
        checkout_url: String(checkoutUrl),
        updated_at: new Date().toISOString()
      }
    });

    return res.status(200).json({ checkoutUrl, ref: paymentId, kind: 'caisse' });
  } catch (err) {
    await supabaseFetch(`/caisse_payments?id=eq.${encodeURIComponent(paymentId)}&status=eq.pending`, {
      method: 'PATCH',
      body: { status: 'failed', updated_at: new Date().toISOString() }
    }).catch(() => {});
    return res.status(502).json({ error: 'Impossible de démarrer le paiement en ligne pour KIVO Caisse. Réessayez.' });
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const auth = await authenticateUser(req);
  if (!auth || !auth.user) {
    return res.status(401).json({ error: 'Non authentifié' });
  }
  const userId = auth.user.id;
  const userEmail = auth.user.email || '';

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: 'Configuration serveur incomplète.' });
  }

  // L'espace personnel (« Mon espace ») reste toujours libre de souscrire,
  // passer à Pro/Business ou ajouter des sièges pour sa propre entreprise.
  // Seules les requêtes effectuées dans un espace entreprise invité sont bloquées.
  const requestedWorkspace = String((req.body && req.body.workspace) || 'personal').toLowerCase().trim();
  if (requestedWorkspace === 'company') {
    return res.status(403).json({
      error: 'Votre abonnement est géré par votre entreprise. Contactez votre directeur pour modifier le forfait.'
    });
  }

  const { planId, cycle, forceNew, promoCode } = req.body || {};
  const requestedPlanId = String(planId || '').toLowerCase().trim();
  if (requestedPlanId === 'caisse') {
    return handleCaisseCheckout(req, res, auth, !!forceNew);
  }
  const isSeatPurchase = requestedPlanId === 'seat';

  // Abonnement courant : sert à valider l'achat de siège et à facturer les
  // sièges déjà actifs lors d'un renouvellement Business.
  let subscription = null;
  try {
    subscription = await getUserSubscription(userId);
  } catch (_) { }

  if (isSeatPurchase) {
    if (!subscription || subscription.planId !== 'business' || subscription.isExpired) {
      return res.status(400).json({
        error: 'L\'ajout d\'un siège supplémentaire est réservé à un forfait Business actif.'
      });
    }
    // Le siège est facturé au rythme de l'abonnement en cours (mensuel/annuel).
    // On vérifie la colonne AVANT tout encaissement : un paiement débité sans
    // pouvoir enregistrer le siège serait impossible à réconcilier.
    const seatColRes = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(userId)}&limit=1&select=extra_seats`
    );
    if (seatColRes.status !== 200) {
      console.error('[SasPay Create] Colonne extra_seats indisponible:', seatColRes.status, JSON.stringify(seatColRes.data || {}));
      return res.status(500).json({
        error: 'La configuration des sièges supplémentaires n\'est pas prête sur le serveur. Exécutez SEATS_SASPAY_FIX.sql dans Supabase puis réessayez.'
      });
    }
  }

  const billingCycle = isSeatPurchase
    ? ((subscription && (subscription.cycle === 'annual' || subscription.cycle === 'yearly')) ? 'annual' : 'monthly')
    : cycle;

  // Renouvellement Business : les sièges supplémentaires déjà actifs sont
  // facturés en même temps que le forfait (1 500 FCFA/mois ou 14 400 FCFA/an
  // par siège, selon le cycle).
  const extraSeatsToBill = (!isSeatPurchase && requestedPlanId === 'business' &&
    subscription && subscription.planId === 'business' && !subscription.isExpired)
    ? Math.max(0, parseInt(subscription.extraSeats || 0, 10) || 0)
    : 0;

  let price = getServerPrice(isSeatPurchase ? 'seat' : requestedPlanId, billingCycle, extraSeatsToBill);
  if (!price) {
    return res.status(400).json({ error: 'Forfait ou période invalide.' });
  }

  let appliedPromo = null;
  if (!isSeatPurchase && promoCode && String(promoCode).trim()) {
    const promo = validatePromoCode(promoCode, {
      userEmail,
      requestedPlan: price.planId,
      requestedCycle: price.cycle
    });
    if (!promo.valid) {
      return res.status(400).json({ error: promo.error });
    }
    if (promo.isFreeActivation) {
      return res.status(400).json({ error: 'Ce code promo offre 100 % : appliquez-le directement sans paiement.' });
    }
    const discountedNum = Math.max(100, Math.round(price.amountNum * (100 - promo.discountPercent) / 100));
    price = {
      ...price,
      amountNum: discountedNum,
      amountStr: String(discountedNum)
    };
    appliedPromo = promo;
  }

  // Lire pays et nom depuis business_settings
  let country = '';
  let customerName = userEmail.split('@')[0] || 'Client KIVO';
  try {
    const bRes = await supabaseFetch(
      `/business_settings?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1&select=country,owner,company_name`
    );
    if (bRes.status === 200 && Array.isArray(bRes.data) && bRes.data.length > 0) {
      country = bRes.data[0].country || '';
      customerName = bRes.data[0].owner || bRes.data[0].company_name || customerName;
    }
  } catch (_) { }

  const saspayStatus = getSasPayStatus(userEmail, country);
  if (!saspayStatus.enabled) {
    console.warn('[SasPay Create] Paiement désactivé:', saspayStatus.reason, '| pays entreprise =', country || '(vide)');
    const disabledMessages = {
      SASPAY_API_KEY_MISSING: 'Le paiement en ligne n\'est pas configuré sur le serveur. Contactez le support KIVO.',
      SUPABASE_SERVICE_ROLE_KEY_MISSING: 'Le paiement en ligne n\'est pas configuré sur le serveur. Contactez le support KIVO.',
      COUNTRY_NOT_SUPPORTED: 'Le paiement en ligne n\'est disponible que pour les comptes au Congo (XAF). Vérifiez le pays de votre entreprise dans vos paramètres.',
      EMAIL_NOT_ALLOWED: 'Le paiement en ligne n\'est pas encore activé pour votre compte. Contactez le support KIVO.'
    };
    return res.status(403).json({
      error: disabledMessages[saspayStatus.reason] || 'Le paiement en ligne n\'est pas disponible pour votre compte.',
      reason: saspayStatus.reason
    });
  }

  // Un changement de forfait est autorisé (Pro -> Business immédiat, même forfait =
  // renouvellement). Seule une rétrogradation Business -> Pro pendant une période
  // active est refusée, avec la date exacte de fin pour éviter un double paiement.
  try {
    if (subscription && subscription.planId === 'business' && !subscription.isExpired && price.planId === 'pro') {
      const end = subscription.periodEnd ? new Date(subscription.periodEnd) : null;
      const endLabel = (end && !isNaN(end.getTime()))
        ? end.toLocaleDateString('fr-FR')
        : 'la fin de votre période actuelle';
      return res.status(400).json({
        error: `Votre forfait Business est actif jusqu'au ${endLabel}. Le passage à Pro sera possible à cette date.`
      });
    }
  } catch (_) { }

  // La table subscription_payments utilise les valeurs historiques :
  // plan = 'Pro' | 'Business' | 'Seat' et cycle = 'monthly' | 'yearly'.
  const dbPlan = isSeatPurchase ? 'Seat' : (price.planId === 'business' ? 'Business' : 'Pro');
  const dbCycle = price.cycle === 'annual' ? 'yearly' : 'monthly';

  // Réutiliser un paiement pending de moins de 10 minutes pour le même forfait
  // et cycle — sauf si le client demande explicitement une nouvelle tentative
  // (sinon, après une session annulée, on le renvoie indéfiniment vers la même
  // page de paiement morte).
  if (!forceNew && !appliedPromo) {
    try {
      const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const existingRes = await supabaseFetch(
        `/subscription_payments?user_id=eq.${encodeURIComponent(userId)}&plan=eq.${encodeURIComponent(dbPlan)}&cycle=eq.${encodeURIComponent(dbCycle)}&status=eq.pending&created_at=gte.${encodeURIComponent(tenMinAgo)}&order=created_at.desc&limit=1&select=id,checkout_url`
      );
      if (existingRes.status === 200 && Array.isArray(existingRes.data) && existingRes.data.length > 0) {
        const existing = existingRes.data[0];
        if (existing.checkout_url) {
          return res.status(200).json({ checkoutUrl: existing.checkout_url, ref: existing.id });
        }
      }
    } catch (_) { }
  }

  // Anti-abus : plafonne le nombre de paiements réellement initiés par
  // utilisateur. Le bloc de réutilisation ci-dessus renvoie déjà l'URL d'un
  // paiement récent, donc cette limite ne concerne que les tentatives
  // répétées avec forceNew=true (ou après expiration des 10 minutes).
  // Un usage normal (2-3 essais) reste très en dessous du seuil.
  try {
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const pendingRes = await supabaseFetch(
      `/subscription_payments?user_id=eq.${encodeURIComponent(userId)}&status=eq.pending&created_at=gte.${encodeURIComponent(fifteenMinAgo)}&select=id&limit=10`
    );
    if (pendingRes.status === 200 && Array.isArray(pendingRes.data) && pendingRes.data.length >= 5) {
      return res.status(429).json({
        error: 'Trop de tentatives de paiement. Patientez quelques minutes puis réessayez.'
      });
    }
  } catch (_) { }

  const paymentId = crypto.randomUUID();
  const appUrl = (process.env.APP_URL || 'https://kivo-68rg.vercel.app').replace(/\/+$/, '');
  const feeMode = process.env.SASPAY_FEE_MODE || 'DEDUCTED';

  // Insérer la ligne pending avant d'appeler SasPay
  const insertRes = await supabaseFetch('/subscription_payments', {
    method: 'POST',
    headers: { 'Prefer': 'return=representation' },
    body: {
      id: paymentId,
      user_id: userId,
      plan: dbPlan,
      cycle: dbCycle,
      amount: price.amountNum,
      currency: price.currency,
      status: 'pending'
    }
  });

  if (insertRes.status < 200 || insertRes.status >= 300) {
    const dbError = insertRes.data || {};
    const dbMessage = typeof dbError === 'string' ? dbError : (dbError.message || '');
    const constraint = (dbMessage.match(/check constraint "([^"]+)"/i) || [])[1] || '';
    console.error('[SasPay Create] Insert subscription_payments échoué:', insertRes.status, JSON.stringify(dbError));
    if (constraint) {
      console.error('[SasPay Create] Contrainte CHECK en cause:', constraint);
    }
    return res.status(500).json({
      error: constraint
        ? `Le paiement est bloqué par une règle de la base (${constraint}).`
        : 'Impossible d\'initier le paiement.'
    });
  }

  try {
    const cycleLabel = price.cycle === 'annual' ? 'Annuel' : 'Mensuel';
    const seatSuffix = (!isSeatPurchase && price.extraSeats > 0)
      ? ` + ${price.extraSeats} siège${price.extraSeats > 1 ? 's' : ''} supplémentaire${price.extraSeats > 1 ? 's' : ''}`
      : '';
    const promoSuffix = appliedPromo ? ` [Promo ${appliedPromo.code} -${appliedPromo.discountPercent}%]` : '';
    const description = isSeatPurchase
      ? `KIVO MATIQUE — Siège supplémentaire Business (${cycleLabel})`
      : `KIVO MATIQUE — Forfait ${price.label} (${cycleLabel})${seatSuffix}${promoSuffix}`;

    const session = await createCheckoutSession({
      amount: price.amountStr,
      currency: price.currency,
      customer_email: userEmail,
      customer_name: customerName,
      description,
      return_url: `${appUrl}/?ref=${encodeURIComponent(paymentId)}#subscription-return`,
      metadata: {
        payment_ref: paymentId,
        user_id: userId,
        plan: isSeatPurchase ? 'seat' : price.planId,
        cycle: price.cycle,
        extra_seats: price.extraSeats || 0
      },
      fee_charge_mode: feeMode
    }, paymentId);

    const checkoutUrl = session?.checkout_url;
    const providerSessionId = session?.id;

    if (!checkoutUrl || !providerSessionId) {
      throw new Error('INVALID_SASPAY_RESPONSE');
    }

    await supabaseFetch(`/subscription_payments?id=eq.${encodeURIComponent(paymentId)}`, {
      method: 'PATCH',
      body: {
        provider_session_id: String(providerSessionId),
        checkout_url: String(checkoutUrl),
        updated_at: new Date().toISOString()
      }
    });

    return res.status(200).json({ checkoutUrl, ref: paymentId });
  } catch (err) {
    console.error('[SasPay Create] Échec initialisation:', err.message, err.status ? `(HTTP ${err.status})` : '');
    if (err && err.providerBody) {
      try {
        console.error('[SasPay Create] Réponse SasPay:', JSON.stringify(err.providerBody).slice(0, 800));
      } catch (_) { }
    }
    await supabaseFetch(`/subscription_payments?id=eq.${encodeURIComponent(paymentId)}&status=eq.pending`, {
      method: 'PATCH',
      body: { status: 'failed', updated_at: new Date().toISOString() }
    }).catch(() => { });

    // Extraire un motif lisible de la réponse SasPay (sans jamais renvoyer la clé).
    let providerMessage = '';
    let providerCode = '';
    try {
      const body = err && err.providerBody;
      if (body && typeof body === 'object') {
        const e = body.error && typeof body.error === 'object' ? body.error : body;
        providerMessage = String(e.message || body.message || body.detail || '').slice(0, 300);
        providerCode = String(e.code || body.code || '').slice(0, 80);
      }
    } catch (_) {}

    let message = 'Le service de paiement est momentanément indisponible. Veuillez réessayer.';
    if (err && err.status === 400) {
      message = 'Les informations de paiement ont été refusées. Vérifiez vos informations puis réessayez.';
    } else if (err && err.status === 401) {
      message = 'Le paiement en ligne est momentanément indisponible. Contactez le support KIVO.';
    } else if (err && err.status === 403) {
      message = 'Le paiement en ligne n\'est pas encore autorisé pour ce compte. Contactez le support KIVO.';
    } else if (err && err.status === 422) {
      message = 'Paiement impossible pour ce compte (pays ou devise non autorisés).';
    } else if (err && err.status === 429) {
      message = 'Trop de tentatives de paiement. Réessayez dans une minute.';
    } else if (err && err.message === 'SASPAY_API_KEY_MISSING') {
      message = 'Le paiement en ligne n\'est pas configuré sur le serveur.';
    }

    if (providerMessage) {
      message += ` Motif : ${providerMessage}`;
      if (providerCode) message += ` (${providerCode})`;
    }

    return res.status(502).json({ error: message, providerCode, providerMessage });
  }
};
