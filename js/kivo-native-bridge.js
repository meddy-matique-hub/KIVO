/**
 * KIVO Caisse — Pont JavaScript <-> Plugin Natif Bluetooth ESC/POS Android (Capacitor)
 * Sur APK Android, expose window.KivoNativePrinter.printBytes(bytes, onOk, onErr)
 * relié au plugin natif KivoThermalPrinter (SPP RFCOMM Classic & BLE).
 */
(function () {
  'use strict';

  function getPlugin() {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.KivoThermalPrinter) {
      return window.Capacitor.Plugins.KivoThermalPrinter;
    }
    return null;
  }

  function arrayToBase64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i] & 0xff);
    }
    return btoa(bin);
  }

  var savedAddr = '';
  try { savedAddr = localStorage.getItem('kivo_caisse_bt_native_addr') || ''; } catch (_) {}

  window.KivoNativePrinter = {
    isAvailable: function () {
      return !!getPlugin();
    },
    listPrinters: async function () {
      var p = getPlugin();
      if (!p || typeof p.listPrinters !== 'function') return [];
      var res = await p.listPrinters();
      return (res && res.printers) || [];
    },
    setSelectedAddress: function (addr) {
      savedAddr = String(addr || '').trim();
      try { localStorage.setItem('kivo_caisse_bt_native_addr', savedAddr); } catch (_) {}
    },
    printBytes: function (bytes, onSuccess, onError) {
      var p = getPlugin();
      if (!p || typeof p.printBytes !== 'function') {
        if (onError) onError('Plugin natif Android absent (navigateur web actif)');
        return;
      }
      var b64 = arrayToBase64(Array.isArray(bytes) ? bytes : Array.from(bytes || []));
      p.printBytes({ address: savedAddr, dataBase64: b64 })
        .then(function (res) {
          if (res && res.address) {
            savedAddr = res.address;
            try { localStorage.setItem('kivo_caisse_bt_native_addr', savedAddr); } catch (_) {}
          }
          if (onSuccess) onSuccess(res || true);
        })
        .catch(function (err) {
          if (onError) onError((err && err.message) || 'Erreur imprimante Bluetooth');
        });
    }
  };
})();
