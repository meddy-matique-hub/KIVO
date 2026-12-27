/**
 * KIVO CAISSE — Configuration externe (tarif mensuel, options, modèle de ticket)
 * Modifiable sans toucher au code applicatif (et surchargeable côté serveur
 * via la table Supabase `caisse_config` ou la variable CAISSE_MONTHLY_PRICE_XAF).
 * Compatible navigateur (window.KivoCaisseConfig) et Node.js (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KivoCaisseConfig = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var envPrice = (typeof process !== 'undefined' && process && process.env && process.env.CAISSE_MONTHLY_PRICE_XAF)
    ? Number(process.env.CAISSE_MONTHLY_PRICE_XAF)
    : 0;
  var envTest = (typeof process !== 'undefined' && process && process.env && process.env.CAISSE_ALLOW_TEST_MODE)
    ? String(process.env.CAISSE_ALLOW_TEST_MODE).toLowerCase() !== 'false'
    : true;

  var CONFIG = {
    appName: 'KIVO Caisse',
    // URL du backend KIVO pour les enveloppes natives (Electron / APK) en mode En ligne
    // Laisser vide sur le web (utilise l'origine courante) ou définir localStorage 'kivo_caisse_api_base'.
    apiBase: (typeof process !== 'undefined' && process && process.env && process.env.KIVO_API_BASE)
      ? process.env.KIVO_API_BASE
      : '',
    subscription: {
      planId: 'caisse',
      planName: 'KIVO Caisse Mensuel',
      currency: 'FCFA',
      gatewayCurrency: 'XAF',
      // Tarif configurable (à valider) — 0 valeur figée dans l'UI : toujours lu depuis cette config / caisse_config
      monthlyPrice: (isFinite(envPrice) && envPrice > 0) ? envPrice : 4900,
      billingCycle: 'monthly',
      periodDays: 30,
      graceDays: 3,
      warningDaysBeforeExpiry: 5,
      priceStatusNote: 'Tarif mensuel configurable (modifiable sans redéploiement via caisse_config)',
      requireOnlineSubscription: true,
      allowManualTestActivation: envTest
    },
    limits: {
      // Aucune limite artificielle : ni en mode local (toujours illimité), ni en ligne sur le volume
      onlineSalesLimit: Infinity,
      onlineTicketsLimit: Infinity,
      onlineProductsLimit: Infinity,
      localSalesLimit: Infinity,
      localTicketsLimit: Infinity,
      localProductsLimit: Infinity,
      localUsersLimit: Infinity,
      localRegistersLimit: Infinity
    },
    receiptTemplate: {
      style: 'supermarket_raw',
      title: 'RECEIPT',
      dotLeader: '.',
      separatorChar: '-',
      showLogo: false,
      showTaxDetails: true,
      showFiscalMentions: true,
      showBarcode: true,
      footerText: 'THANK YOU ! / MERCI DE VOTRE VISITE',
      labels: {
        ticket: 'TICKET',
        date: 'DATE',
        cashier: 'VENDEUR',
        subtotal: 'SUBTOTAL',
        discount: 'DISCOUNT',
        tax: 'VAT / TVA',
        total: 'TOTAL AMOUNT',
        cash: 'CASH',
        received: 'RECEIVED',
        change: 'CHANGE',
        mobile: 'MOBILE MONEY',
        card: 'CARD',
        transfer: 'TRANSFER',
        credit: 'CREDIT'
      }
    }
  };

  return CONFIG;
});
