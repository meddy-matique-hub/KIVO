# Invitations d'équipe — e-mail designé et lien fiable

## Ce qui a changé

Avant, l'invitation utilisait l'e-mail **générique de Supabase** (`signInWithOtp`).
D'où le rendu « charabia » : texte anglais, aucun design, un lien technique, et
parfois un jeton que le serveur ne retrouvait pas → « Invitation introuvable ».

Désormais :

1. l'invitation est **créée côté serveur** (`/api/team/invite`) avec la clé
   `service_role` : le jeton existe forcément quand le lien est ouvert ;
2. un **e-mail KIVO designé en français** est envoyé via Resend ou Brevo ;
3. l'invité peut **créer son compte directement** depuis la page d'invitation
   (`/api/team/join`), sans e-mail de confirmation Supabase ;
4. si aucun fournisseur d'e-mail n'est configuré, KIVO **n'envoie pas** l'e-mail
   moche : il affiche le lien à copier ou à partager par WhatsApp.

## Vérifier la configuration serveur

Ouvrez : `https://kivo-68rg.vercel.app/api/health`

Réponse attendue :

```json
{
  "ok": true,
  "supabaseKeyRole": "service_role",
  "supabaseHost": "fzdtdfymvhydtoyqpdxd.supabase.co",
  "projectMatches": true,
  "emailProvider": "brevo",
  "appUrlConfigured": true
}
```

- `supabaseKeyRole` doit valoir **`service_role`**.
  S'il vaut `anon`, c'est la cause des « données introuvables » : la variable
  `SUPABASE_SERVICE_ROLE_KEY` contient la mauvaise clé.
- `projectMatches` doit valoir **`true`** : la clé et l'URL Supabase pointent
  vers le même projet.
- `emailProvider` vaut `null` tant qu'aucun fournisseur n'est configuré.

## Activer l'e-mail designé (5 minutes)

### Option A — Brevo (recommandé)

1. Créez un compte sur <https://www.brevo.com> (offre gratuite : 300 e-mails/jour).
2. Menu **Senders & IP → Senders → Add a sender** : ajoutez l'adresse qui
   enverra les invitations (par ex. l'adresse e-mail de KIVO), puis cliquez sur
   le lien de validation reçu.
3. Menu **SMTP & API → API Keys → Create a new API key** : copiez la clé
   (`xkeysib-...`).
4. Dans Vercel → projet `kivo-68rg` → **Settings → Environment Variables**,
   ajoutez pour l'environnement **Production** (et Preview si besoin) :

   | Nom | Valeur |
   |---|---|
   | `BREVO_API_KEY` | `xkeysib-...` |
   | `BREVO_SENDER_EMAIL` | l'adresse validée à l'étape 2 |
   | `BREVO_SENDER_NAME` | `KIVO MATIQUE` |

5. **Redéployez** (Deployments → … → Redeploy).
6. Vérifiez `/api/health` : `emailProvider` doit valoir `brevo`.

### Option B — Resend

1. Créez un compte sur <https://resend.com>.
2. Ajoutez et **vérifiez votre domaine** (DNS). Sans domaine vérifié, Resend
   n'autorise l'envoi que vers l'adresse du compte.
3. Créez une API key (`re_...`).
4. Variables Vercel :

   | Nom | Valeur |
   |---|---|
   | `RESEND_API_KEY` | `re_...` |
   | `INVITE_FROM_EMAIL` | `KIVO MATIQUE <invitations@votre-domaine.com>` |

5. Redéployez et vérifiez `/api/health`.

## Tester

1. `Ctrl + F5` sur KIVO.
2. Équipe → **Inviter un membre** → saisir une adresse → **Envoyer l'invitation**.
3. L'invité reçoit un e-mail KIVO avec un bouton **Rejoindre l'équipe**.
4. Il ouvre le lien, choisit un mot de passe, puis accepte l'invitation.

## Si l'e-mail n'est pas configuré

L'application affiche le lien d'invitation avec deux boutons :
**Copier** et **Envoyer par WhatsApp**. L'invitation fonctionne quand même.

## Bon à savoir

- Chaque nouvelle invitation pour la même adresse **renouvelle le jeton** :
  l'ancien lien est invalidé.
- Un siège est consommé dès qu'une invitation est en attente.
- Le message « Invitation introuvable » n'apparaît plus pour une invitation
  valide. S'il persiste, ouvrez `/api/health` :
  - `supabaseKeyRole: "anon"` → corrigez `SUPABASE_SERVICE_ROLE_KEY` ;
  - `emailProvider: null` → aucun e-mail ne sera envoyé (le lien reste disponible).
- L'e-mail « mot de passe oublié » reste envoyé par Supabase : personnalisez-le
  dans **Supabase → Authentication → Email Templates** si besoin.
