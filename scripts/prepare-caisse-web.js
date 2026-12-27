/**
 * KIVO Caisse — Prépare le dossier web autonome www-caisse/ pour Capacitor Android APK
 * Copie uniquement les fichiers de KIVO Caisse sans embarquer la Facturation ni modifier index.html.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'www-caisse');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function copyFile(srcRel, destRel) {
  const src = path.join(ROOT, srcRel);
  const dest = path.join(OUT, destRel || srcRel);
  if (!fs.existsSync(src)) {
    throw new Error('Missing source file for APK bundle: ' + srcRel);
  }
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

if (fs.existsSync(OUT)) {
  fs.rmSync(OUT, { recursive: true, force: true });
}
ensureDir(OUT);

// Page d'entrée Capacitor = caisse.html renommée en index.html
copyFile('caisse.html', 'index.html');
copyFile('caisse.html', 'caisse.html');
copyFile('kivo-caisse.css', 'kivo-caisse.css');

// Scripts KIVO Caisse
[
  'js/vendor/supabase.min.js',
  'js/vendor/jspdf.umd.min.js',
  'js/caisse-config.js',
  'js/kivo-native-bridge.js',
  'js/kivo-caisse-core.js',
  'js/kivo-caisse-views.js',
  'js/kivo-caisse-admin.js',
  'js/kivo-caisse-ext.js'
].forEach(function (f) { copyFile(f, f); });

// Assets
[
  'assets/caisse/icon.svg',
  'assets/caisse/splash.svg',
  'assets/kivo-logo.png'
].forEach(function (f) {
  if (fs.existsSync(path.join(ROOT, f))) copyFile(f, f);
});

['assets/caisse/icon.png', 'assets/caisse/splash.png'].forEach(function (f) {
  if (fs.existsSync(path.join(ROOT, f))) copyFile(f, f);
});

console.log('[prepare-caisse-web] Bundle écrit dans :', OUT);
