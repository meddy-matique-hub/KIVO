/**
 * KIVO Caisse — Application Desktop (Electron)
 * Démarre directement sur l'écran d'entrée KIVO Caisse (caisse.html) hors ligne,
 * sans navigateur externe, et héberge le serveur LAN multi-postes sur demande.
 */
'use strict';

const path = require('path');
const fs = require('fs');
const net = require('net');
const { app, BrowserWindow, ipcMain } = require('electron');

const APP_ROOT = path.resolve(__dirname, '..');
let mainWindow = null;
let lanServerHandle = null;

function resolveDataDir() {
  try {
    const dir = path.join(app.getPath('userData'), 'kivo-caisse-data');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return dir;
  } catch (_) {
    return path.join(APP_ROOT, 'local-server', 'data');
  }
}

async function ensureLanServer() {
  if (lanServerHandle && lanServerHandle.server && lanServerHandle.server.listening) {
    return lanServerHandle;
  }
  const serverMod = require(path.join(APP_ROOT, 'local-server', 'server.js'));
  const port = Number(process.env.KIVO_CAISSE_PORT) || 4820;
  lanServerHandle = await serverMod.startLanServer({
    port: port,
    host: '0.0.0.0',
    dataDir: resolveDataDir()
  });
  return {
    ok: true,
    port: lanServerHandle.port,
    ips: lanServerHandle.ips,
    urls: lanServerHandle.urls,
    primaryUrl: (lanServerHandle.urls && lanServerHandle.urls[0]) || ('http://127.0.0.1:' + lanServerHandle.port + '/caisse.html')
  };
}

function sendRawTcp(host, port, bytes) {
  return new Promise(function (resolve) {
    if (!host || !Array.isArray(bytes) || !bytes.length) {
      resolve(false);
      return;
    }
    const socket = new net.Socket();
    let settled = false;
    const finish = function (ok) {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch (_) {}
      resolve(ok);
    };
    socket.setTimeout(5000);
    socket.on('timeout', function () { finish(false); });
    socket.on('error', function () { finish(false); });
    socket.connect(Number(port) || 9100, String(host).trim(), function () {
      socket.write(Buffer.from(bytes), function (err) {
        socket.end();
        finish(!err);
      });
    });
  });
}

function createWindow() {
  const iconPng = path.join(APP_ROOT, 'assets', 'caisse', 'icon.png');
  const iconFallback = path.join(APP_ROOT, 'assets', 'kivo-logo.png');
  const iconPath = fs.existsSync(iconPng) ? iconPng : (fs.existsSync(iconFallback) ? iconFallback : undefined);

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 360,
    minHeight: 600,
    title: 'KIVO Caisse',
    icon: iconPath,
    autoHideMenuBar: true,
    backgroundColor: '#0F172A',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(APP_ROOT, 'caisse.html'));
  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

ipcMain.handle('kivo:start-lan-server', async function () {
  return ensureLanServer();
});

ipcMain.handle('kivo:get-lan-info', async function () {
  if (lanServerHandle && lanServerHandle.server && lanServerHandle.server.listening) {
    return {
      ok: true,
      port: lanServerHandle.port,
      ips: lanServerHandle.ips,
      urls: lanServerHandle.urls,
      primaryUrl: (lanServerHandle.urls && lanServerHandle.urls[0]) || ('http://127.0.0.1:' + lanServerHandle.port + '/caisse.html')
    };
  }
  return null;
});

ipcMain.handle('kivo:print-escpos-tcp', async function (_evt, payload) {
  const p = payload || {};
  return sendRawTcp(p.host, p.port || 9100, p.bytes);
});

ipcMain.handle('kivo:get-data-dir', async function () {
  return resolveDataDir();
});

app.whenReady().then(function () {
  app.setAppUserModelId('com.kivo.caisse');
  createWindow();
  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (lanServerHandle && lanServerHandle.server) {
    try { lanServerHandle.server.close(); } catch (_) {}
  }
  if (process.platform !== 'darwin') app.quit();
});
