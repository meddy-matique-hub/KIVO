/**
 * KIVO Caisse — Injecte automatiquement les permissions Android, le plugin natif
 * KivoThermalPrinterPlugin.java et les icônes après `npx cap sync android`.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ANDROID_DIR = path.join(ROOT, 'android');
const MANIFEST_PATH = path.join(ANDROID_DIR, 'app', 'src', 'main', 'AndroidManifest.xml');
const JAVA_PKG_DIR = path.join(ANDROID_DIR, 'app', 'src', 'main', 'java', 'com', 'kivo', 'caisse');

if (!fs.existsSync(ANDROID_DIR)) {
  console.log('[patch-android] Dossier android/ absent (exécutez `npm run cap:init-android` après `npm install`).');
  process.exit(0);
}

// 1. Copier KivoThermalPrinterPlugin.java
fs.mkdirSync(JAVA_PKG_DIR, { recursive: true });
fs.copyFileSync(
  path.join(ROOT, 'android-native', 'KivoThermalPrinterPlugin.java'),
  path.join(JAVA_PKG_DIR, 'KivoThermalPrinterPlugin.java')
);

// 2. Patcher AndroidManifest.xml (permissions + usesCleartextTraffic pour LAN Wi-Fi)
if (fs.existsSync(MANIFEST_PATH)) {
  let xml = fs.readFileSync(MANIFEST_PATH, 'utf8');
  const perms = [
    '<uses-permission android:name="android.permission.CAMERA" />',
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />',
    '<uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />',
    '<uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />',
    '<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />',
    '<uses-permission android:name="android.permission.BLUETOOTH_SCAN" />'
  ];
  perms.forEach(function (line) {
    const nameMatch = line.match(/android:name="([^"]+)"/);
    if (nameMatch && xml.indexOf(nameMatch[1]) < 0) {
      xml = xml.replace('</manifest>', '    ' + line + '\n</manifest>');
    }
  });
  if (xml.indexOf('android:usesCleartextTraffic') < 0) {
    xml = xml.replace('<application', '<application android:usesCleartextTraffic="true"');
  }
  fs.writeFileSync(MANIFEST_PATH, xml, 'utf8');
}

// 3. Enregistrer KivoThermalPrinterPlugin dans MainActivity.java
const mainAct = path.join(JAVA_PKG_DIR, 'MainActivity.java');
if (fs.existsSync(mainAct)) {
  let java = fs.readFileSync(mainAct, 'utf8');
  if (java.indexOf('KivoThermalPrinterPlugin.class') < 0) {
    if (java.indexOf('super.onCreate(savedInstanceState);') >= 0) {
      java = java.replace(
        'super.onCreate(savedInstanceState);',
        'registerPlugin(KivoThermalPrinterPlugin.class);\n        super.onCreate(savedInstanceState);'
      );
    } else if (java.indexOf('public class MainActivity extends BridgeActivity {}') >= 0) {
      if (java.indexOf('android.os.Bundle') < 0) {
        java = java.replace('import com.getcapacitor.BridgeActivity;', 'import android.os.Bundle;\nimport com.getcapacitor.BridgeActivity;');
      }
      java = java.replace(
        'public class MainActivity extends BridgeActivity {}',
        'public class MainActivity extends BridgeActivity {\n' +
        '    @Override\n' +
        '    public void onCreate(Bundle savedInstanceState) {\n' +
        '        registerPlugin(KivoThermalPrinterPlugin.class);\n' +
        '        super.onCreate(savedInstanceState);\n' +
        '    }\n' +
        '}'
      );
    }
    fs.writeFileSync(mainAct, java, 'utf8');
  }
}

console.log('[patch-android] Manifest & plugin KivoThermalPrinter mis à jour.');
