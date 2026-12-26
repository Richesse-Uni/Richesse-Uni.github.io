# Le Club des Productifs

Plateforme événementielle : catalogue, inscriptions, paiement, accès WhatsApp et administration.
Conçue d'après le cahier des charges fonctionnel et technique, version 1.0 du 25 décembre 2026.

| Document | Pour qui |
|---|---|
| [Guide de l'administration](docs/guide-administration.md) | Fortune : créer un événement, suivre les inscrits, rembourser, exporter |
| [Mise en ligne](docs/mise-en-ligne.md) | Hébergement, domaine, Stripe, sauvegardes, dépannage |
| [Recette](docs/recette.md) | Correspondance avec R01 à R18, décisions qui restent à prendre |

## Essayer sur son ordinateur

Il faut Node.js 22 et PostgreSQL.

```
npm install
npm run demo     # http://localhost:8888, administration : demo / demonstration
npm test         # recette complète, sur une base jetable
```

La démonstration simule les paiements et efface sa base en s'arrêtant.

## Organisation du code

```
src/app.mjs            pages publiques et notifications de paiement
src/admin.mjs          administration
src/evenements.mjs     états d'un événement, publication, places
src/inscriptions.mjs   inscriptions, réservations, paiements, conservation des données
src/prestataires.mjs   Stripe et simulation (un autre prestataire s'ajoute ici)
src/securite.mjs       liens privés, sessions, anti-abus, en-têtes
src/vues/              pages HTML
public/                styles, images, polices
netlify/               fonctions Netlify et migrations de la base
tests/                 recette automatisée
```

Aucune étape de compilation. Le même code tourne sur Netlify (`netlify/functions/`) ou sur tout serveur Node.js (`npm start`).
