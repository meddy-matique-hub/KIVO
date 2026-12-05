# Activer le paiement des abonnements (SasPay)

## 1. Variables sur Vercel

Vercel → projet `kivo-68rg` → **Settings → Environment Variables** (Production + Preview) :

| Variable | Valeur |
|---|---|
| `SUPABASE_URL` | `https://fzdtdfymvhydtoyqpdxd.supabase.co` |
| `SUPABASE_ANON_KEY` | ta clé anon Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | ta clé **service_role** Supabase (obligatoire pour les paiements) |
| `SASPAY_API_KEY` | `sk_test_...` (test) puis `sk_live_...` (production) |
| `SASPAY_WEBHOOK_SECRET` | secret affiché à la création du webhook |
| `APP_URL` | `https://kivo-68rg.vercel.app` |
| `SASPAY_ROLLOUT` | `*` (tout le monde) ou liste d'emails |
| `SASPAY_FEE_MODE` | `DEDUCTED` ou `ADD_ON` |

Puis **Deployments → … → Redeploy** pour que les variables soient prises en compte.

## 2. Compte SasPay

1. Créer et valider le compte sur https://app.saspay.me (KYC + marchand).
2. Section **Développeur** → générer une clé `sk_test_...`.
3. Créer un webhook :
   - URL : `https://kivo-68rg.vercel.app/api/webhooks/saspay`
   - Événements : `transaction.success`, `transaction.failed`
4. Copier le `signing_secret` **immédiatement** (affiché une seule fois) dans `SASPAY_WEBHOOK_SECRET`.
5. Passer à `sk_live_...` seulement après un paiement test réussi.

## 3. Vérifier que le bouton est actif

Connecté à KIVO → page **Forfaits**. Le bouton doit afficher **« Payer avec SasPay »**.
S'il affiche WhatsApp, ouvrir la console navigateur : le motif est loggé par
`[SasPay] Paiement désactivé — motif : ...`.

| Motif | Correction |
|---|---|
| `SASPAY_API_KEY_MISSING` | Ajouter `SASPAY_API_KEY` sur Vercel |
| `SUPABASE_SERVICE_ROLE_KEY_MISSING` | Ajouter la clé service_role Supabase |
| `EMAIL_NOT_ALLOWED` | Mettre `SASPAY_ROLLOUT=*` ou ajouter l'email |
| `COUNTRY_NOT_SUPPORTED` | Le pays du compte doit être le Congo (CG) |
| `API_ERROR_401` / `NOT_AUTHENTICATED` | Se reconnecter à KIVO |

## 4. Base Supabase (déjà vérifiée)

Les tables `business_settings` et `subscription_payments` existent, ainsi que la
fonction RPC `fulfill_subscription_payment`. Aucune migration n'est nécessaire
sur le projet actuel.

## 5. Test de bout en bout

1. Cliquer sur **Payer avec SasPay** → redirection vers la page SasPay.
2. Payer un petit montant en mode test.
3. Retour sur `/?ref=...#subscription-return` → vérification automatique.
4. Le forfait doit passer à Pro/Business et `subscription_payments.status` à `succeeded`.
