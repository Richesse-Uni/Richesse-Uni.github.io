# Mise en ligne

Ce site a besoin d'un serveur et d'une base de données. Il ne peut pas fonctionner sur GitHub Pages, qui ne sert que des pages fixes.

## Option A : Netlify

1. Dans Netlify, créez un projet à partir du dépôt GitHub et indiquez **Base directory** : `club-des-productifs`.
2. Ajoutez les variables d'environnement ci-dessous, avec la portée **Functions**.
3. Déployez. La présence de `@netlify/database` crée la base PostgreSQL, et les migrations s'appliquent seules. Netlify Database demande une offre à crédits.
4. Ajoutez le nom de domaine dans **Domain management** (HTTPS automatique), mettez `URL_SITE` à jour et redéployez.

Trois fonctions sont installées : le site, l'entretien toutes les 10 minutes, la sauvegarde chaque nuit. Les deux dernières ne tournent que sur le site publié. Une prévisualisation de branche peut contenir une copie des vraies données : ne partagez pas son adresse.

## Option B : serveur Node.js

Node.js 22, PostgreSQL et un proxy HTTPS (Caddy, Nginx) devant l'application :

```
npm ci --omit=dev
DERRIERE_PROXY=oui npm start
```

`npm start` applique les migrations et s'occupe de l'entretien. Le proxy doit fixer `X-Forwarded-For` et `X-Forwarded-Proto`. Programmez `npm run sauvegarder` chaque jour et copiez les fichiers ailleurs que sur le serveur.

## Variables d'environnement

| Nom | Rôle |
|---|---|
| `SECRET_APPLICATION` | 32 caractères au moins (`openssl rand -base64 48`). **La changer invalide tous les liens personnels des inscrits.** |
| `ADMIN_IDENTIFIANT`, `ADMIN_MOT_DE_PASSE` | Accès à l'administration, 12 caractères au moins pour le mot de passe |
| `URL_SITE` | Adresse publique, sans barre finale |
| `STRIPE_SECRET_KEY` | Clé secrète Stripe |
| `STRIPE_WEBHOOK_SECRET` | Clé de signature des notifications Stripe |
| `PAIEMENT_SIMULATION` | `oui` pour une démonstration. **Jamais en production** : chacun pourrait valider son inscription sans payer. |
| `DATABASE_URL` | Base PostgreSQL, si elle n'est pas fournie par Netlify |

Sans clé Stripe ni simulation, le site fonctionne : les événements payants en euros se règlent par virement, dès que les réglages de virement sont remplis. Stripe est donc facultatif.

## Stripe

1. Avec une clé de test (`sk_test_…`), déployez.
2. Dans Stripe, **Développeurs**, **Webhooks**, ajoutez l'adresse `https://votre-domaine/api/stripe` et ces événements :
   `checkout.session.completed`, `checkout.session.expired`, `payment_intent.payment_failed`, `charge.refunded`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`.
3. Copiez la clé de signature (`whsec_…`) dans `STRIPE_WEBHOOK_SECRET` et redéployez.
4. Payez avec la carte de test `4242 4242 4242 4242`, puis avec `4000 0000 0000 0002` (refus). Remboursez depuis l'administration.
5. Recommencez les étapes 1 à 3 avec les clés réelles. Faites un vrai paiement de faible montant et remboursez-le.

Pour un autre prestataire (mobile money, par exemple), il faut ajouter ses quatre opérations dans `src/prestataires.mjs` et la lecture de ses notifications.

## Sauvegarde et restauration

La sauvegarde contient les événements, les images, les inscriptions, les paiements et les réglages.

- Sur Netlify : 30 sauvegardes dans Netlify Blobs, espace `sauvegardes`. Pour en récupérer une :
  `netlify blobs:get sauvegardes club-AAAA-MM-JJ.json.gz --output sauvegarde.json.gz`
- Ailleurs : `npm run sauvegarder -- /chemin/du/dossier`

Pour restaurer, visez **une base vide** (la commande refuse une base déjà remplie) :

```
DATABASE_URL=postgres://… npm run restaurer -- sauvegarde.json.gz
```

Conservez le même `SECRET_APPLICATION`, sinon les liens personnels des inscrits ne fonctionneront plus. Faites un essai de restauration avant le lancement, puis de temps en temps.

## Dépannage

| Problème | Que faire |
|---|---|
| Mot de passe oublié ou compromis | Changez `ADMIN_MOT_DE_PASSE` et redéployez : toutes les sessions sont fermées. |
| « Le site n'est pas encore configuré » | `SECRET_APPLICATION` ou `ADMIN_MOT_DE_PASSE` est absent ou trop court. |
| Paiements confirmés seulement au retour sur le site | Le webhook n'arrive pas : vérifiez son adresse et `STRIPE_WEBHOOK_SECRET`. |
| Aperçu ancien sur Facebook ou LinkedIn | Relancez l'analyse avec leurs outils de débogage de partage. |

Les journaux sont en JSON, sans nom, numéro ni clé.

`npm run exemples` crée en brouillon les quatre événements cités dans le cahier des charges.

## Site de démonstration

Avec `PAIEMENT_SIMULATION=oui` et sans clé Stripe, le site devient une démonstration : bandeau en haut des pages, paiements simulés, pages exclues des moteurs de recherche. Sur Netlify, les quatre exemples sont publiés à la première visite, une seule fois.

Gardez la démonstration et le vrai site dans deux projets Netlify séparés : leurs données ne doivent pas se mélanger.

### Surprise de Nouvel An (temporaire)

Une carte de vœux à confettis s'affiche sur l'accueil et à l'entrée de l'administration, une fois par onglet. Elle n'existe que sur la démonstration et disparaît seule le 2 janvier 2027 à minuit (heure de Paris). Pour la retirer avant : variable `VOEUX=non`, puis redéployer. Pour la rejouer : ajouter `#fete` à l'adresse.
