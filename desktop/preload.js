/**
 * KIVO Caisse — Electron Preload Bridge
 * Expose uniquement des primitives contrôlées pour le serveur LAN Supermarché
 * et l'impression ESC/POS réseau/USB directe.
 */
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('KivoDesktop', {
  isDesktop: true,
  platform: process.platform,
  startLanServer: function () {
    return ipcRenderer.invoke('kivo:start-lan-server');
  },
  getLanInfo: function () {
    return ipcRenderer.invoke('kivo:get-lan-info');
  },
  printEscPosTcp: function (host, port, bytes) {
    return ipcRenderer.invoke('kivo:print-escpos-tcp', { host: host, port: port || 9100, bytes: bytes });
  },
  getDataDir: function () {
    return ipcRenderer.invoke('kivo:get-data-dir');
  }
});
