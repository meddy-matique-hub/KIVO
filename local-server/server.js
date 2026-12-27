#!/usr/bin/env node
/**
 * KIVO CAISSE — Serveur Réseau Local Multi-Postes (Mode Supermarché / Magasin)
 * ----------------------------------------------------------------------------
 * - Zéro dépendance externe requise (Node.js pur).
 * - Mode illimité : ventes, tickets, produits, sessions, postes et utilisateurs illimités.
 * - Numérotation atomique anti-doublon entre tous les postes connectés en Wi-Fi / Ethernet.
 * - Persistance locale sur disque (JSON atomique) + synchronisation temps réel (SSE).
 * - Peut tourner lancé par l'app PC Electron ou en ligne de commande :
 *     node local-server/server.js --port 4820
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const ROOT_DIR = path.resolve(__dirname, '..');

function getArg(name, fallback) {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return fallback;
}

function getLanIPs() {
  const ips = [];
  const ifaces = os.networkInterfaces();
  Object.keys(ifaces).forEach((name) => {
    (ifaces[name] || []).forEach((info) => {
      if (info && info.family === 'IPv4' && !info.internal) {
        ips.push({ iface: name, address: info.address });
      }
    });
  });
  return ips;
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function createEmptyStore() {
  const now = new Date().toISOString();
  return {
    version: 1,
    meta: { createdAt: now, updatedAt: now, serverId: crypto.randomUUID ? crypto.randomUUID() : ('srv-' + Date.now()) },
    settings: {
      receiptHeader: '',
      receiptFooter: 'THANK YOU ! / MERCI DE VOTRE VISITE',
      receiptTitle: 'RECEIPT',
      ticketPrefix: 'T-',
      currency: 'FCFA',
      defaultTaxRate: 0,
      taxIncluded: true,
      lowStockThreshold: 5,
      autoPrint: false,
      printerMode: 'browser',
      printerWidth: '80',
      showLogoOnReceipt: false,
      updatedAt: now
    },
    companies: [],
    establishments: [],
    registers: [],
    products: [],
    sessions: [],
    sales: [],
    heldSales: [],
    expenses: [],
    returns: [],
    movements: [],
    counters: { ticket: 1, return: 1 },
    updatedAt: now
  };
}

const COLLECTIONS = ['companies', 'establishments', 'registers', 'products', 'sessions', 'sales', 'heldSales', 'expenses', 'returns', 'movements'];

function startLanServer(options = {}) {
  const port = Number(options.port || process.env.KIVO_CAISSE_PORT || getArg('--port', 4820)) || 4820;
  const host = options.host || '0.0.0.0';
  const dataDir = path.resolve(options.dataDir || process.env.KIVO_CAISSE_DATA_DIR || getArg('--data-dir', path.join(ROOT_DIR, 'local-server', 'data')));
  ensureDir(dataDir);
  const storePath = path.join(dataDir, 'kivo-caisse-lan.json');

  let store = createEmptyStore();
  if (fs.existsSync(storePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        store = Object.assign(createEmptyStore(), parsed);
        COLLECTIONS.forEach((k) => { if (!Array.isArray(store[k])) store[k] = []; });
        store.counters = Object.assign({ ticket: 1, return: 1 }, store.counters || {});
      }
    } catch (err) {
      console.warn('[KivoCaisse LAN] Store corrompu ignoré, nouveau store créé:', err.message);
    }
  }

  let _writingDisk = false;
  let _writeQueued = false;
  function flushStoreSync() {
    const tmp = storePath + '.' + process.hrtime.bigint() + '.tmp';
    try {
      fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
      fs.renameSync(tmp, storePath);
    } catch (e) {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (_) {}
      // Repli écriture directe si rename Windows bloqué brièvement
      try { fs.writeFileSync(storePath, JSON.stringify(store, null, 2), 'utf8'); } catch (_) {}
    }
  }
  function saveStore() {
    store.updatedAt = new Date().toISOString();
    if (_writingDisk) { _writeQueued = true; return; }
    _writingDisk = true;
    try {
      flushStoreSync();
      while (_writeQueued) {
        _writeQueued = false;
        flushStoreSync();
      }
    } finally {
      _writingDisk = false;
    }
  }

  if (!fs.existsSync(storePath)) {
    saveStore();
  }

  const sseClients = new Set();
  function broadcast(eventName, payload) {
    const msg = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    sseClients.forEach((res) => {
      try { res.write(msg); } catch (_) { sseClients.delete(res); }
    });
  }

  function mergeCollection(key, incomingItems) {
    if (!Array.isArray(incomingItems) || incomingItems.length === 0) return false;
    const map = new Map();
    (store[key] || []).forEach((item) => { if (item && item.id) map.set(item.id, item); });
    let changed = false;
    incomingItems.forEach((item) => {
      if (!item || !item.id) return;
      const cur = map.get(item.id);
      const tNew = Date.parse(item.updatedAt || item.createdAt || item.date || 0) || 0;
      const tCur = cur ? (Date.parse(cur.updatedAt || cur.createdAt || cur.date || 0) || 0) : -1;
      if (!cur || tNew >= tCur) {
        map.set(item.id, item);
        changed = true;
      }
    });
    if (changed) {
      store[key] = Array.from(map.values());
    }
    return changed;
  }

  function readJsonBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let total = 0;
      req.on('data', (c) => {
        total += c.length;
        if (total > 15 * 1024 * 1024) {
          reject(new Error('PAYLOAD_TOO_LARGE'));
          req.destroy();
          return;
        }
        chunks.push(c);
      });
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        if (!raw) return resolve({});
        try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
      });
      req.on('error', reject);
    });
  }

  function sendJson(res, status, data) {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    res.end(JSON.stringify(data));
  }

  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon'
  };

  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
      });
      return res.end();
    }

    const reqUrl = new URL(req.url, 'http://127.0.0.1:' + port);
    const pathname = reqUrl.pathname;

    if (pathname === '/health') {
      const ips = getLanIPs();
      return sendJson(res, 200, {
        ok: true,
        mode: 'lan-server',
        hostname: os.hostname(),
        port: actualPort(),
        ips: ips.map(x => x.address),
        urls: ips.map(x => `http://${x.address}:${actualPort()}/caisse.html`),
        salesCount: store.sales.length,
        productsCount: store.products.length,
        connectedClients: sseClients.size
      });
    }

    if (pathname === '/api/lan/info') {
      const ips = getLanIPs();
      const p = actualPort();
      return sendJson(res, 200, {
        ok: true,
        serverId: store.meta && store.meta.serverId,
        hostname: os.hostname(),
        port: p,
        ips: ips,
        urls: ips.map(x => `http://${x.address}:${p}/caisse.html`),
        primaryUrl: ips[0] ? `http://${ips[0].address}:${p}/caisse.html` : `http://127.0.0.1:${p}/caisse.html`,
        connectedClients: sseClients.size,
        salesCount: store.sales.length,
        productsCount: store.products.length,
        updatedAt: store.updatedAt
      });
    }

    if (pathname === '/api/lan/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
      });
      res.write(`event: ready\ndata: ${JSON.stringify({ serverId: store.meta && store.meta.serverId, ts: new Date().toISOString() })}\n\n`);
      sseClients.add(res);
      const ping = setInterval(() => {
        try { res.write(': keepalive\n\n'); } catch (_) { clearInterval(ping); sseClients.delete(res); }
      }, 20000);
      req.on('close', () => {
        clearInterval(ping);
        sseClients.delete(res);
      });
      return;
    }

    if (pathname === '/api/lan/state' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, store: store });
    }

    if (pathname === '/api/lan/allocate-ticket' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const kind = body.kind === 'return' ? 'return' : 'ticket';
        const prefix = String(body.prefix || (kind === 'return' ? 'R-' : (store.settings.ticketPrefix || 'T-'))).trim();
        const regCode = String(body.registerCode || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
        const seq = Number(store.counters[kind]) || 1;
        store.counters[kind] = seq + 1;
        saveStore();
        const numFormatted = String(seq).padStart(5, '0');
        const ticketNumber = regCode ? `${prefix}${regCode}-${numFormatted}` : `${prefix}${numFormatted}`;
        return sendJson(res, 200, { ok: true, number: ticketNumber, seq: seq });
      } catch (e) {
        return sendJson(res, 400, { ok: false, error: e.message });
      }
    }

    if (pathname === '/api/lan/sync' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const clientId = String(body.clientId || 'pos');
        let changed = false;

        COLLECTIONS.forEach((key) => {
          if (Array.isArray(body[key]) && body[key].length) {
            if (mergeCollection(key, body[key])) changed = true;
          }
        });

        // Deltas atomiques de stock envoyés lors d'une vente/retour concurrent
        if (Array.isArray(body.stockDeltas) && body.stockDeltas.length) {
          body.stockDeltas.forEach((d) => {
            if (!d || !d.productId || !isFinite(Number(d.delta))) return;
            const prod = store.products.find((p) => p.id === d.productId);
            if (prod && prod.stockManaged) {
              prod.stock = Math.round(((Number(prod.stock) || 0) + Number(d.delta)) * 100) / 100;
              prod.updatedAt = new Date().toISOString();
              changed = true;
            }
          });
        }

        if (body.settings && typeof body.settings === 'object') {
          const tNew = Date.parse(body.settings.updatedAt || 0) || 0;
          const tCur = Date.parse((store.settings && store.settings.updatedAt) || 0) || 0;
          if (tNew > tCur) {
            store.settings = Object.assign({}, store.settings, body.settings);
            changed = true;
          }
        }

        if (body.counters && typeof body.counters === 'object') {
          ['ticket', 'return'].forEach((ck) => {
            const v = Number(body.counters[ck]);
            if (isFinite(v) && v > (Number(store.counters[ck]) || 1)) {
              store.counters[ck] = v;
              changed = true;
            }
          });
        }

        if (changed) {
          saveStore();
          broadcast('sync', { by: clientId, updatedAt: store.updatedAt });
        }

        return sendJson(res, 200, { ok: true, store: store, updatedAt: store.updatedAt });
      } catch (e) {
        return sendJson(res, 400, { ok: false, error: e.message });
      }
    }

    // Fichiers statiques sûrs uniquement (caisse.html, js/*, kivo-caisse.css, assets/*)
    let relPath = pathname === '/' ? '/caisse.html' : pathname;
    if (relPath === '/favicon.ico') {
      res.writeHead(204);
      return res.end();
    }
    const safePath = path.normalize(relPath).replace(/^(\.\.[\/\\])+/, '');
    const fullPath = path.join(ROOT_DIR, safePath);
    if (!fullPath.startsWith(ROOT_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }

    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(fullPath).pipe(res);
  });

  function actualPort() {
    const addr = server.address();
    return (addr && typeof addr === 'object' && addr.port) ? addr.port : port;
  }

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, host, () => {
      const p = actualPort();
      const ips = getLanIPs();
      resolve({
        server,
        port: p,
        dataDir,
        storePath,
        ips: ips.map(x => x.address),
        urls: ips.map(x => `http://${x.address}:${p}/caisse.html`),
        close: () => new Promise((r) => {
          sseClients.forEach((c) => { try { c.end(); } catch (_) {} });
          sseClients.clear();
          if (typeof server.closeAllConnections === 'function') {
            try { server.closeAllConnections(); } catch (_) {}
          }
          server.close(() => r());
        })
      });
    });
  });
}

if (require.main === module) {
  startLanServer().then((info) => {
    console.log(`[KIVO Caisse Serveur Local] Actif sur le port ${info.port}`);
    console.log(`[KIVO Caisse Serveur Local] Base JSON : ${info.storePath}`);
    if (info.urls.length) {
      console.log('[KIVO Caisse Serveur Local] Adresses Wi-Fi / LAN :');
      info.urls.forEach((u) => console.log('  -> ' + u));
    } else {
      console.log(`  -> http://127.0.0.1:${info.port}/caisse.html`);
    }
  }).catch((err) => {
    console.error('[KIVO Caisse Serveur Local] Erreur démarrage:', err);
    process.exit(1);
  });
}

module.exports = { startLanServer, getLanIPs };
