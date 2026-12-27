# KIVO Caisse — Guide d'installation, Réseau Supermarché & Packaging

**KIVO Caisse** utilise le même code cœur (`js/caisse-config.js`, `js/kivo-caisse-core.js`, `js/kivo-caisse-views.js`, `js/kivo-caisse-admin.js`, `js/kivo-caisse-ext.js`, `kivo-caisse.css`) sur toutes les plateformes, tout en restant **totalement isolée de la Facturation** (aucune facture créée dans `KivoApp.state.documents`).

---

## 1. Base de données Supabase & Tarif mensuel (Mode En ligne)

1. Exécutez le script SQL idempotent **`KIVO_CAISSE_SCHEMA.sql`** dans l'éditeur SQL de votre projet Supabase.
   - Crée et isole toutes les tables préfixées `caisse_*` : `caisse_companies`, `caisse_registers`, `caisse_products`, `caisse_sessions`, `caisse_sales`, `caisse_sale_items`, `caisse_tickets`, `caisse_stock_movements`, `caisse_activity_logs`, `caisse_settings`, `caisse_config`, `caisse_subscriptions`, `caisse_payments`.
2. **Modifier le prix mensuel sans redéploiement** :
   - Aucun prix n'est figé dans l'interface.
   - En base Supabase, modifiez la ligne `key = 'subscription_pricing'` de la table `caisse_config` (champ JSON `monthlyPrice`, `currency`, `periodDays`, `graceDays`, `allowManualTestActivation`).
   - En local / développement, éditez `js/caisse-config.js` (ou définissez `CAISSE_MONTHLY_PRICE_XAF` sur Vercel).
3. **Activer / renouveler l'abonnement en ligne** :
   - Ouvrez **KIVO Caisse** depuis KIVO Web (`#caisse`) ou en mode **En ligne** sur l'app PC/APK.
   - L'abonnement est **global au compte utilisateur** (toutes ses entreprises y ont accès).
   - Le bouton **Activer / Renouveler** lance le paiement intégré et prolonge la date d'expiration sans perdre aucune donnée.
   - Un mode **Validation test manuelle** est disponible tant que `allowManualTestActivation = true` (à passer à `false` dans `caisse_config` / `CAISSE_ALLOW_TEST_MODE=false` lors du passage définitif en production).

---

## 2. Connecter une imprimante thermique Bluetooth (Téléphone & APK)

### Sur Android Chrome (KIVO Web mobile)
1. Appairez l'imprimante 58 mm ou 80 mm dans **Paramètres Android > Bluetooth**.
2. Dans KIVO Caisse, ouvrez **Réglages > Imprimante thermique**, sélectionnez **Bluetooth ESC/POS (Web)**, puis appuyez sur **Appairer / Choisir imprimante**.
3. Faites **Test d'impression**.

### Sur Application Android APK (recommandé en magasin)
- L'APK intègre le plugin natif `KivoThermalPrinterPlugin.java` qui communique directement en **Bluetooth Classic SPP (RFCOMM)** avec la grande majorité des mini-imprimantes thermiques (Xprinter, Sunmi, Rongta, Hoin, Gprinter, Zjiang…), même lorsqu'elles ne supportent pas Web Bluetooth BLE.
- Après paiement d'un ticket : **Imprimer le ticket** envoie les octets ESC/POS directement à l'imprimante (avec code-barres `GS k`), ou **Partager** envoie par WhatsApp, SMS ou PDF.

### Limites matérielles à connaître
- **iPhone / iPad (iOS Safari / Chrome iOS)** : Apple ne supporte pas l'API Web Bluetooth dans Safari. KIVO Caisse affiche un message clair et bascule automatiquement vers le **PDF / Impression système AirPrint** et le partage **WhatsApp / SMS** sans bloquer la vente.
- **Imprimantes Bluetooth Classic uniquement (SPP sans BLE)** : depuis un navigateur web Chrome Android, Web Bluetooth ne voit que les imprimantes BLE. Utilisez l'**APK Android KIVO Caisse** (plugin natif SPP inclus) ou l'export PDF.

---

## 3. Ouvrir un Supermarché Multi-Postes sur le Wi-Fi local (Sans limite)

Le mode **Local / Réseau local** fonctionne **hors Internet**, sans compte et **sans aucune limite** (ventes, tickets, produits, sessions, postes et utilisateurs illimités).

1. **Sur le poste principal (PC serveur)** :
   - Lancez KIVO Caisse PC (ou exécutez `npm run start:caisse-server` dans ce dossier).
   - Passez en mode **Serveur Local — Réseau Supermarché (Wi-Fi)** (port par défaut `4820`).
   - Dans **Réglages**, KIVO Caisse affiche l'adresse IP locale (ex. `http://192.168.1.25:4820/caisse.html`) et un **QR Code**.
2. **Sur les autres postes (autres PC Windows ou téléphones Android sur le même Wi-Fi)** :
   - Ouvrez **KIVO Caisse > Changer de mode > Poste Client LAN**, saisissez l'URL locale du serveur (ou scannez le QR code depuis un téléphone).
   - Chaque caisse conserve son identifiant de poste (`C1`, `C2`, `C3`…).
   - La numérotation des tickets passe par l'allocateur atomique `/api/lan/allocate-ticket` : **zéro doublon possible** entre caisses.
   - Si un poste perd brièvement le Wi-Fi, ses ventes restent enregistrées localement et se **resynchronisent automatiquement** dès le retour du réseau (`online` / file locale `kivo_caisse_lan_queue_v1`).
3. **Importer l'entreprise active de la Facturation** :
   - Ouvrez **Réglages > Connecter l’entreprise active (Facturation)** (lecture seule : nom, logo, coordonnées, NIF/RCCM/NIU, mentions fiscales).

---

## 4. Application Ordinateur Windows (.exe / NSIS)

### Prérequis sur la machine de build
- Node.js (v18+) + `npm install` (Electron + `electron-builder`)

### Commandes
```bash
npm install electron electron-builder --save-dev
# Tester l'application PC en direct :
npm run start:desktop
# Générer l'installateur Windows (.exe NSIS) :
npm run build:desktop
```
- L'installateur Windows généré se trouve dans :
  `dist-desktop/KIVO-Caisse-Setup-1.0.0.exe`
- L'application démarre directement sur `caisse.html` (sans navigateur, fonctionne hors ligne) et intègre l'impression ESC/POS réseau TCP port `9100`.

---

## 5. Application Mobile Android APK (hors Play Store)

### Prérequis sur la machine de build
- Node.js + `npm install @capacitor/core @capacitor/cli @capacitor/android`
- **JDK 17+** (`JAVA_HOME`) et **Android SDK / Platform Tools + Build Tools** (Android Studio ou `cmdline-tools`)

### Commandes de génération APK
```bash
# 1. Préparer le bundle autonome KIVO Caisse + créer le projet Android + injecter plugin & permissions :
npm run cap:init-android

# 2. Compiler l'APK Debug (installation directe par câble USB ou transfert APK) :
npm run build:android-debug
# Chemin généré : android/app/build/outputs/apk/debug/app-debug.apk

# 3. Compiler l'APK Release (à signer avec votre keystore .jks) :
npm run build:android-release
# Chemin généré : android/app/build/outputs/apk/release/app-release-unsigned.apk
# Signature :
# apksigner sign --ks votre-cle.jks --out dist-android/KIVO-Caisse-release.apk android/app/build/outputs/apk/release/app-release-unsigned.apk
```

### Installation sur téléphone Android hors Play Store
1. Transférez le fichier `.apk` sur le téléphone.
2. Appuyez dessus puis autorisez **"Installer des applications inconnues"** pour le gestionnaire de fichiers.
3. Lancez **KIVO Caisse** depuis l'écran d'accueil.

---

## 6. Format de ticket thermique brut

- Largeurs supportées : **58 mm** (32 colonnes) et **80 mm** (48 colonnes).
- Format fixe type supermarché :
  - En-tête entreprise (nom, adresse, téléphone, NIF/RCCM/NIU)
  - Titre configurable (`RECEIPT` par défaut)
  - N° ticket, date/heure, poste/vendeur
  - Lignes `1x Produit ........ prix`
  - `SUBTOTAL`, `DISCOUNT`, `VAT / TVA`, `TOTAL AMOUNT`
  - Moyen de paiement (`CASH` / `MOBILE MONEY` / `CARD` / `PAIEMENT MIXTE`), `RECEIVED`, `CHANGE`
  - Pied de page configurable (`THANK YOU !`) + code-barres du n° de ticket (Code-39 SVG / ESC/POS `GS k`).
