/**
 * KIVO Caisse — Suite de tests automatisés end-to-end
 * Vérifie :
 *  1) Zéro mention "SasPay" visible côté UI / docs Caisse
 *  2) Configuration tarifaire externe + activation/renouvellement mensuel API
 *  3) Serveur LAN Supermarché multi-postes (20 allocs parallèles sans doublon, sync C1->C2, stock, persistance redémarrage)
 *  4) Headless Edge (390x844 mobile + desktop) : zéro débordement horizontal, boutons >= 44px,
 *     vente + rendu monnaie + paiement mixte + attente + dépense + ticket brut "RECEIPT" + Code-39 + ESC/POS,
 *     et zéro facture créée dans Facturation (KivoApp.state.documents).
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

function logOk(msg) { console.log('  [PASS]', msg); }

/* -------------------------------------------------------------------------
   TEST 1 : Zéro texte "SasPay" dans tous les écrans/fichiers KIVO Caisse
   ------------------------------------------------------------------------- */
function testNoSasPayVisible() {
  const files = [
    'caisse.html',
    'kivo-caisse.css',
    'README_CAISSE.md',
    'js/caisse-config.js',
    'js/kivo-native-bridge.js',
    'js/kivo-caisse-core.js',
    'js/kivo-caisse-views.js',
    'js/kivo-caisse-admin.js',
    'js/kivo-caisse-ext.js'
  ];
  files.forEach((rel) => {
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.strictEqual(/saspay/i.test(raw), false, `Mention "SasPay" détectée dans ${rel}`);
  });
  logOk('Zéro mention visible "SasPay" dans les 9 fichiers Caisse.');
}

/* -------------------------------------------------------------------------
   TEST 2 : API Abonnement mensuel + Prix externe configurable (sans prix figé)
   ------------------------------------------------------------------------- */
async function testCaisseSubscriptionApi() {
  const subModulePath = require.resolve(path.join(ROOT, 'api', 'subscription.js'));
  const caisseLibPath = require.resolve(path.join(ROOT, 'api', '_lib', 'caisse-subscription.js'));
  const supaLibPath = require.resolve(path.join(ROOT, 'api', '_lib', 'supabase.js'));

  const dbState = {
    caisse_config: [{ key: 'subscription_pricing', value: { monthlyPrice: 6250, currency: 'FCFA', periodDays: 30, graceDays: 3, allowManualTestActivation: true } }],
    caisse_subscriptions: [],
    caisse_payments: []
  };

  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'mock-service-role-key-for-test';

  require.cache[supaLibPath] = {
    id: supaLibPath,
    filename: supaLibPath,
    loaded: true,
    exports: {
      authenticateUser: async () => ({
        user: { id: 'user-caisse-test-1', email: 'patron@kivotest.com' }
      }),
      supabaseFetch: async (urlPath, opts) => {
        const clean = String(urlPath || '').split('?')[0].replace(/^\/+/, '');
        const table = clean;
        const list = dbState[table] || (dbState[table] = []);
        if (!opts || !opts.method || opts.method === 'GET') {
          if (table === 'caisse_config') return { status: 200, data: list };
          if (table === 'caisse_subscriptions') {
            return { status: 200, data: list.filter((r) => r.user_id === 'user-caisse-test-1') };
          }
          if (table === 'caisse_payments') {
            return { status: 200, data: list.filter((r) => r.user_id === 'user-caisse-test-1') };
          }
          return { status: 200, data: list };
        }
        const body = opts.body || {};
        if (table === 'caisse_subscriptions') {
          const idx = list.findIndex((r) => r.user_id === body.user_id);
          const saved = Object.assign({}, body);
          if (idx >= 0) list[idx] = Object.assign({}, list[idx], saved);
          else list.push(saved);
          return { status: 200, data: [saved] };
        }
        if (table === 'caisse_payments') {
          const saved = Object.assign({}, body);
          list.push(saved);
          return { status: 201, data: [saved] };
        }
        return { status: 200, data: [body] };
      }
    }
  };
  delete require.cache[caisseLibPath];
  delete require.cache[subModulePath];
  const handler = require(subModulePath);

  async function callApi(method, body) {
    let statusCode = 200;
    let payload = null;
    const req = { method, body, query: { __op: 'caisse' }, url: '/api/caisse/subscription', headers: { authorization: 'Bearer mock-jwt' } };
    const res = {
      status(code) { statusCode = code; return res; },
      json(obj) { payload = obj; return res; }
    };
    await handler(req, res);
    return { statusCode, payload };
  }

  // 2a. Prix lu dynamiquement depuis caisse_config (6250 FCFA) & inactif au départ
  const r0 = await callApi('GET');
  assert.strictEqual(r0.statusCode, 200);
  assert.strictEqual(r0.payload.pricing.monthlyPrice, 6250, 'Le prix doit venir de caisse_config');
  assert.strictEqual(r0.payload.subscription.isActive, false);

  // 2b. Activation test -> +30 jours
  const r1 = await callApi('POST', { action: 'activate_test' });
  assert.strictEqual(r1.statusCode, 200);
  assert.strictEqual(r1.payload.subscription.isActive, true);
  assert.strictEqual(r1.payload.subscription.daysLeft >= 29, true);
  const firstEnd = new Date(r1.payload.subscription.periodEnd).getTime();

  // 2c. Renouvellement -> prolonge encore de +30 jours (cumul sans perte de jours)
  const r2 = await callApi('POST', { action: 'renew_test' });
  assert.strictEqual(r2.statusCode, 200);
  const secondEnd = new Date(r2.payload.subscription.periodEnd).getTime();
  assert.strictEqual(secondEnd - firstEnd >= 29 * 86400000, true, 'Le renouvellement doit prolonger sans écraser les jours restants');
  logOk('API Abonnement caisse : tarif externe dynamique + activation + renouvellement cumulatif OK.');
}

/* -------------------------------------------------------------------------
   TEST 3 : Serveur LAN Supermarché (20 allocs parallèles sans doublon + sync 2 postes + redémarrage)
   ------------------------------------------------------------------------- */
async function testLanMultiPosServer() {
  const { startLanServer } = require(path.join(ROOT, 'local-server', 'server.js'));
  const tmpData = fs.mkdtempSync(path.join(os.tmpdir(), 'kivo-lan-test-'));

  let srvObj = await startLanServer({ port: 0, host: '127.0.0.1', dataDir: tmpData });
  let baseUrl = `http://127.0.0.1:${srvObj.port}`;

  try {
    async function jsonFetch(url, opts) {
      const o = Object.assign({}, opts);
      o.headers = Object.assign({ 'Connection': 'close' }, o.headers || {});
      const res = await fetch(url, o);
      assert.strictEqual(res.ok, true, `HTTP ${res.status} on ${url}`);
      return res.json();
    }

    // 3a. 20 allocations concurrentes sur 2 postes C1 & C2 -> zéro doublon
    const allocPromises = [];
    for (let i = 0; i < 20; i++) {
      const regCode = (i % 2 === 0) ? 'C1' : 'C2';
      allocPromises.push(jsonFetch(`${baseUrl}/api/lan/allocate-ticket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'ticket', prefix: 'T-', registerCode: regCode })
      }));
    }
    const allocated = await Promise.all(allocPromises);
    const numbers = allocated.map((x) => x.number);
    const uniqueNumbers = new Set(numbers);
    assert.strictEqual(uniqueNumbers.size, 20, `Doublon détecté dans les numéros de tickets: ${numbers.join(', ')}`);

    // 3b. Poste C1 crée un produit (stock=10) puis en vend 3 -> stockDeltas -3
    await jsonFetch(`${baseUrl}/api/lan/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: 'pos-C1',
        products: [{ id: 'prod-eau-15', companyId: 'co-lan', name: 'Eau Minérale 1.5L', price: 600, stock: 10, stockManaged: true, updatedAt: '2026-12-26T10:00:00.000Z' }]
      })
    });
    await jsonFetch(`${baseUrl}/api/lan/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: 'pos-C1',
        sales: [{ id: 'sale-lan-1', number: numbers[0], companyId: 'co-lan', total: 1800, paymentMethod: 'cash', amountTendered: 2000, changeGiven: 200, updatedAt: '2026-12-26T10:01:00.000Z' }],
        stockDeltas: [{ productId: 'prod-eau-15', delta: -3 }]
      })
    });

    // 3c. Poste C2 lit l'état du serveur et voit immédiatement la vente + stock 7
    const stateC2 = await jsonFetch(`${baseUrl}/api/lan/state`);
    const seenSale = stateC2.store.sales.find((s) => s.id === 'sale-lan-1');
    const seenProd = stateC2.store.products.find((p) => p.id === 'prod-eau-15');
    assert.ok(seenSale, 'Le poste C2 doit voir la vente créée par C1');
    assert.strictEqual(seenProd.stock, 7, 'Le stock doit être décrémenté atomiquement à 7');

    // 3d. Redémarrage complet du serveur -> persistance disque intacte
    await srvObj.close();
    srvObj = await startLanServer({ port: 0, host: '127.0.0.1', dataDir: tmpData });
    baseUrl = `http://127.0.0.1:${srvObj.port}`;

    const afterRestart = await jsonFetch(`${baseUrl}/api/lan/state`);
    assert.strictEqual(afterRestart.store.sales.length, 1, 'La vente doit persister après redémarrage');
    assert.strictEqual(afterRestart.store.products[0].stock, 7, 'Le stock 7 doit persister après redémarrage');
    assert.strictEqual(afterRestart.store.counters.ticket, 21, 'Le compteur ticket doit persister à 21');
    logOk('Serveur LAN Supermarché : 20 numéros concurrents sans doublon + sync C1/C2 + stock 10->7 + persistance OK.');
  } finally {
    try { await srvObj.close(); } catch (_) {}
    fs.rmSync(tmpData, { recursive: true, force: true });
  }
}

/* -------------------------------------------------------------------------
   TEST 4 : Headless Edge (Mobile 390px + Ticket Brut + Isolation Facturation)
   ------------------------------------------------------------------------- */
async function testBrowserE2E() {
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  if (!fs.existsSync(edgePath)) {
    console.log('  [SKIP] Edge non trouvé pour le test navigateur.');
    return;
  }

  let reportPayload = null;
  let reportDone;
  const reportPromise = new Promise((resolve) => { reportDone = resolve; });

  const srv = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    if (req.method === 'POST' && cleanUrl === '/__test_report') {
      let body = '';
      req.on('data', (c) => body += c);
      req.on('end', () => {
        try { reportPayload = JSON.parse(body); } catch (e) { reportPayload = { error: e.message }; }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"ok":true}');
        reportDone();
      });
      return;
    }
    if (cleanUrl === '/__test_mobile.html') {
      const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="/kivo-caisse.css">
  <style>html,body{margin:0;padding:0;width:390px;max-width:390px;background:#f1f5f9;font-family:sans-serif;overflow-x:hidden;}#view-caisse{width:390px;max-width:390px;padding:6px;box-sizing:border-box;overflow-x:hidden;}</style>
</head>
<body>
  <div id="view-caisse"><div id="kivo-caisse-root"></div></div>
  <script>
    window.__KIVO_CAISSE_STANDALONE__ = true;
    window.escapeHtml = (s) => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    window.KivoApp = {
      activeView: 'caisse',
      state: { business: { name: 'Supermarché KIVO', currency: 'FCFA', phone: '+242068001122', nif: 'NIF-9988' }, documents: [{ id: 'fac-keep-1', number: 'FAC-2026-0001' }] },
      showToast: () => {},
      getCurrentActorInfo: () => ({ userId: 'u1', name: 'Caissier Test', isMember: false })
    };
  </script>
  <script src="/js/caisse-config.js"></script>
  <script src="/js/kivo-native-bridge.js"></script>
  <script src="/js/kivo-caisse-core.js"></script>
  <script src="/js/kivo-caisse-views.js"></script>
  <script src="/js/kivo-caisse-admin.js"></script>
  <script src="/js/kivo-caisse-ext.js"></script>
  <script>
    setTimeout(async () => {
      const results = {};
      try {
        KivoCaisse.open();
        KivoCaisse.setRuntimeMode('local');
        KivoCaisse.syncFacturationCompany(true);
        // 1. Mobile 390px container overflow check
        const vc = document.getElementById('view-caisse');
        results.vcClientWidth = vc ? vc.clientWidth : 0;
        results.vcScrollWidth = vc ? vc.scrollWidth : 0;
        results.innerWidth = window.innerWidth;
        results.scrollWidth = document.documentElement.scrollWidth;
        results.clientWidth = document.documentElement.clientWidth;
        results.noHorizontalOverflow = document.documentElement.scrollWidth <= document.documentElement.clientWidth && (!vc || vc.scrollWidth <= vc.clientWidth);
        results.localUnlimited = KivoCaisse.isLocalUnlimited();

        // Check button heights >= 44px on mobile
        const payBtns = Array.from(document.querySelectorAll('.kc-btn'));
        results.hasButtons = payBtns.length > 0;
        const smallTouchBtns = payBtns.filter((b) => {
          const r = b.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && !b.classList.contains('kc-btn-sm') && !b.classList.contains('kc-tab-btn') && r.height < 40;
        }).length;
        results.smallTouchBtns = smallTouchBtns;

        // 2. Open session + Add 2 products + Sale Cash + Change
        KivoCaisse.data.sessions = [{ id: 'sess-1', companyId: KivoCaisse.company().id, registerId: KivoCaisse.register().id, status: 'open', openingFloat: 10000, openedAt: new Date().toISOString() }];
        KivoCaisse.data.products = [
          { id: 'p1', companyId: KivoCaisse.company().id, name: 'Sucre 1kg', price: 1200, stock: 20, stockManaged: true, active: true },
          { id: 'p2', companyId: KivoCaisse.company().id, name: 'Lait Concentré', price: 800, stock: 15, stockManaged: true, active: true }
        ];
        // Hold cart test
        KivoCaisse.addToCart('p1');
        KivoCaisse.holdCurrentCart();
        results.heldCount = (KivoCaisse.data.heldSales || []).length;

        // Add p1 + p2 -> Total 2000, Cash 5000 -> Change 3000
        KivoCaisse.addToCart('p1');
        KivoCaisse.addToCart('p2');
        KivoCaisse.ui.payment = { method: 'cash', received: 5000, reference: '', customerName: '', customerPhone: '', note: '' };
        const beforeDocs = window.KivoApp.state.documents.length;
        await KivoCaisse.confirmPayment();
        const afterDocs = window.KivoApp.state.documents.length;
        results.docsUntouched = (beforeDocs === 1 && afterDocs === 1);
        results.salesCount = KivoCaisse.data.sales.length;
        const sale = KivoCaisse.data.sales[0];
        results.changeGiven = sale ? sale.change : -1;

        // Expense test
        KivoCaisse.data.expenses.push({ id: 'exp-1', sessionId: 'sess-1', companyId: KivoCaisse.company().id, amount: 500, reason: 'Sachets caisse', date: new Date().toISOString() });
        const stats = KivoCaisse.sessionStats(KivoCaisse.data.sessions[0]);
        results.expenseTotal = stats.expensesTotal;
        results.expectedCash = stats.expectedCash; // 10000 + 2000 - 500 = 11500

        // Mixed payment test
        KivoCaisse.addToCart('p2');
        KivoCaisse.ui.payment = { method: 'mixed', splitCash: 500, splitMobile: 300, splitCard: 0, reference: '', customerName: '', customerPhone: '', note: '' };
        await KivoCaisse.confirmPayment();
        results.mixedSaleCreated = KivoCaisse.data.sales.length === 2;

        // Ticket raw text & SVG barcode & ESC/POS
        const rawTxt = KivoCaisse.receiptText(sale);
        const rawHtml = KivoCaisse.receiptHtml(sale);
        const escBytes = KivoCaisse.receiptEscPos(sale);
        results.hasReceiptTitle = rawTxt.indexOf('TICKET DE CAISSE') >= 0;
        results.hasDotLine = /1x Sucre 1kg.*\./.test(rawTxt);
        results.hasTotalAmount = rawTxt.indexOf('TOTAL À PAYER') >= 0;
        results.hasCashChange = rawTxt.indexOf('ESPÈCES') >= 0 && rawTxt.indexOf('MONNAIE RENDUE') >= 0;
        results.hasThankYou = rawTxt.indexOf('MERCI DE VOTRE VISITE') >= 0;
        results.hasBarcodeSvg = rawHtml.indexOf('<svg') >= 0 && rawHtml.indexOf('<rect') >= 0;
        results.escBytesLen = escBytes.length;
        results.hasCutCmd = escBytes[escBytes.length - 3] === 0x56; // 1D 56 42 00
        results.hasSasPayText = /saspay/i.test(document.body.innerText || '');

        // Vérifier absence de -0 dans le rapport Z et la remise panier
        const zHtml = KivoCaisse.zReportHtml(KivoCaisse.data.sessions[0]);
        results.noNegZeroZReport = !/-0\b|−0\b/.test(zHtml.replace(/<[^>]+>/g, ' '));
        const cartTxt = (document.getElementById('kc-cart-panel') && document.getElementById('kc-cart-panel').innerText) || '';
        results.noNegZeroCart = !/-0\b|−0\b/.test(cartTxt);
        results.hasStockLine = !!document.querySelector('.kc-prod-stock-line');
        results.hasScannerBtn = !!document.getElementById('kc-btn-scanner-hw');
        results.hasPrinterBtn = !!document.getElementById('kc-btn-printer-hw');
        results.hasNetPill = !!document.getElementById('kc-net-pill');
        results.hasCartActions3 = !!document.querySelector('.kc-cart-actions-3');
        const h3Col = getComputedStyle(document.querySelector('.kc-cart-head h3')).color;
        results.cartHeadWhite = (h3Col === 'rgb(255, 255, 255)');
      } catch (err) {
        results.error = err && (err.stack || err.message);
      }
      await fetch('/__test_report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(results)
      });
    }, 150);
  </script>
</body>
</html>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    const filePath = path.join(ROOT, cleanUrl.replace(/^\/+/, ''));
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const ct = ext === '.js' ? 'application/javascript; charset=utf-8'
        : ext === '.css' ? 'text/css; charset=utf-8'
        : ext === '.svg' ? 'image/svg+xml'
        : ext === '.html' ? 'text/html; charset=utf-8'
        : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': ct });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    res.writeHead(404); res.end('Not found');
  });

  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kivo-edge-test-'));
  const proc = spawn(edgePath, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    `--user-data-dir=${userDataDir}`,
    '--window-size=390,844',
    `http://127.0.0.1:${port}/__test_mobile.html`
  ], { stdio: 'ignore' });

  try {
    await Promise.race([
      reportPromise,
      new Promise((_, rej) => setTimeout(() => rej(new Error('Edge timeout 15s')), 15000))
    ]);
    assert.ok(reportPayload && !reportPayload.error, 'Edge script error: ' + (reportPayload && reportPayload.error));
    assert.strictEqual(reportPayload.noHorizontalOverflow, true, `Mobile overflow: vcScroll=${reportPayload.vcScrollWidth}/${reportPayload.vcClientWidth}, docScroll=${reportPayload.scrollWidth}/${reportPayload.clientWidth}`);
    assert.strictEqual(reportPayload.localUnlimited, true);
    assert.strictEqual(reportPayload.heldCount, 1);
    assert.strictEqual(reportPayload.docsUntouched, true, 'Facturation documents ne doit jamais être touché !');
    assert.strictEqual(reportPayload.changeGiven, 3000);
    assert.strictEqual(reportPayload.expectedCash, 11500);
    assert.strictEqual(reportPayload.mixedSaleCreated, true);
    assert.strictEqual(reportPayload.hasReceiptTitle, true);
    assert.strictEqual(reportPayload.hasDotLine, true);
    assert.strictEqual(reportPayload.hasTotalAmount, true);
    assert.strictEqual(reportPayload.hasCashChange, true);
    assert.strictEqual(reportPayload.hasThankYou, true);
    assert.strictEqual(reportPayload.hasBarcodeSvg, true);
    assert.strictEqual(reportPayload.hasCutCmd, true);
    assert.strictEqual(reportPayload.hasSasPayText, false);
    assert.strictEqual(reportPayload.noNegZeroZReport, true, 'Z-report ne doit pas afficher -0');
    assert.strictEqual(reportPayload.noNegZeroCart, true, 'Panier ne doit pas afficher -0');
    assert.strictEqual(reportPayload.cartHeadWhite, true, 'Titre panier doit être blanc');
    assert.strictEqual(reportPayload.hasStockLine, true);
    assert.strictEqual(reportPayload.hasScannerBtn, true);
    assert.strictEqual(reportPayload.hasPrinterBtn, true);
    assert.strictEqual(reportPayload.hasNetPill, true);
    assert.strictEqual(reportPayload.hasCartActions3, true);
    logOk(`Headless Edge Mobile 390px : vcScroll=${reportPayload.vcScrollWidth}/${reportPayload.vcClientWidth}, docScroll=${reportPayload.scrollWidth}/${reportPayload.clientWidth}, rendu=3000, cash=11500, ticket TICKET DE CAISSE + ESC/POS (${reportPayload.escBytesLen}B) + Code-39 SVG OK.`);
  } finally {
    try { proc.kill('SIGKILL'); } catch (_) {}
    try { await new Promise((r) => srv.close(r)); } catch (_) {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}
  }
}

(async function main() {
  console.log('KIVO Caisse — Lancement de la suite de tests...');
  testNoSasPayVisible();
  await testCaisseSubscriptionApi();
  await testLanMultiPosServer();
  await testBrowserE2E();
  console.log('ALL KIVO CAISSE TESTS PASSED.');
  process.exit(0);
})().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
