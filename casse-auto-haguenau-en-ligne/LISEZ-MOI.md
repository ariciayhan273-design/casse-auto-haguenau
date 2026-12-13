# Mise en ligne du site avec paiement par carte

Comptez 1 à 2 h, plus la validation du compte Stripe. Faites d'abord tout en **mode test**.

## 1. Base de données (Supabase, gratuit)
1. Créez un projet sur supabase.com.
2. **SQL Editor** : collez le contenu de `supabase.sql` puis **Run**.
3. **Authentication > Providers > Email** : désactivez **« Allow new users to sign up »** (important : sinon n'importe qui peut créer un compte).
4. **Authentication > Users > Add user** : créez le compte du gérant (e-mail + mot de passe).
5. **Project Settings > API** : copiez *Project URL* et la clé *anon public* dans `public/config.js` (et l'e-mail de la casse). Gardez la clé *service_role* pour l'étape 3 : elle ne doit jamais apparaître dans le site.

## 2. Paiement (Stripe)
1. Créez un compte sur stripe.com au nom de la SARL (SIRET, RIB, pièce d'identité). Restez en **mode test** au début.
2. **Développeurs > Clés API** : copiez la clé secrète (`sk_test_...`).
3. Après l'étape 3, **Développeurs > Webhooks > Ajouter un endpoint** :
   URL `https://VOTRE-SITE.netlify.app/.netlify/functions/stripe-webhook`
   Événements : `checkout.session.completed` et `checkout.session.expired`.
   Copiez la *clé de signature* (`whsec_...`).

## 3. Hébergement (Netlify)
1. Mettez ce dossier sur un dépôt GitHub, puis sur netlify.com : **Add new site > Import from Git**. (Le glisser-déposer ne suffit pas : les fonctions ont besoin d'être construites.)
2. **Site configuration > Environment variables** :
   - `SUPABASE_URL` : l'URL du projet
   - `SUPABASE_SERVICE_KEY` : la clé *service_role*
   - `STRIPE_SECRET_KEY` : `sk_test_...`
   - `STRIPE_WEBHOOK_SECRET` : `whsec_...`
3. Relancez un déploiement.

## 4. Tester
- Connectez-vous (Espace professionnel), ajoutez une pièce.
- Commandez-la en payant par carte avec **4242 4242 4242 4242** (date future, CVC au choix).
- La commande doit passer en **Payée** dans l'onglet Commandes et le stock baisser.

## 5. Passer en réel
Activez le compte Stripe, remplacez `sk_test_` par la clé `sk_live_`, recréez le webhook en mode réel, relancez le déploiement. Complétez `public/legal.html` (mentions, CGV) et faites-le valider.

## À savoir
- Une pièce est réservée dès le début du paiement. Si le client abandonne, elle est remise en vente au bout de 30 minutes.
- Les photos sont enregistrées dans la base (réduites). Pour un gros catalogue, prévoir Supabase Storage.
- Un nom de domaine (ex. recylauto-haguenau.fr) se branche dans Netlify > Domain management.

- 
