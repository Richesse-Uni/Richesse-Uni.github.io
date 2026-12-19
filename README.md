# Richesse-Uni.github.io

Site personnel (CV / portfolio) de Richesse Otsie, généré avec [Jekyll](https://jekyllrb.com/) et le thème [bulma-clean-theme](https://github.com/chrisrhymes/bulma-clean-theme), déployé automatiquement sur GitHub Pages via GitHub Actions.

## Structure

- [`index.html`](index.html) — page d'accueil (présentation, chiffres, atouts, réalisations à la une, parcours en bref) ; textes repris de [`_data/cv.yml`](_data/cv.yml), styles dans [`assets/css/accueil.css`](assets/css/accueil.css)
- [`parcours.html`](parcours.html) — CV en ligne (expériences, formation, compétences…) ; **le contenu se modifie dans [`_data/cv.yml`](_data/cv.yml)**, styles dans [`assets/css/cv.css`](assets/css/cv.css)
- [`realisations.html`](realisations.html) + [`_products/`](_products) — portfolio « Mes réalisations » : un fichier par projet (champs `categorie`, `filtre` = pro / web / academique, `ordre`, `icone`, `tags`, `lien`, `image` facultative) ; styles dans [`assets/css/realisations.css`](assets/css/realisations.css)
- [`outils/fiche-exploitation-journaliere.html`](outils/fiche-exploitation-journaliere.html) — outil de gestion de caisse développé pour Les Boutiques Louis-Prisque
- [`iec/`](iec) — site d'**Impact Entrepreneurs Chrétiens (IEC)**, accessible sur `/iec/`
- [`icc-amiens/`](icc-amiens) — site de l'église locale **Impact Centre Chrétien Amiens**, accessible sur `/icc-amiens/`
- [`creperie/`](creperie) — site **So'Crêpes** de commande de crêpes en ligne (précommande, paiement, comptes clients), accessible sur `/creperie/`

## Site IEC (Impact Entrepreneurs Chrétiens)

- Accueil : `/iec/` — vision, sens du sigle, but (1 Pierre 4:10), Romains 8:19, aperçu des entreprises, contact.
- Nos entreprises : `/iec/filiales/` — toutes les sous-entreprises, filtrables par domaine.
- Une page par sous-entreprise : `/iec/filiales/<nom-du-fichier>/` avec sa présentation et ses offres.

**Ajouter une sous-entreprise** : copier un fichier de [`_filiales/`](_filiales) (ex. `iec-accompagnement.md`, qui contient le mode d'emploi en commentaire), le renommer et modifier les champs (`title`, `domaine`, `icone`, `statut`, `ordre`, `accroche`, `offres`). Elle apparaît automatiquement sur l'accueil, la page « Nos entreprises » et le pied de page.

**Infos générales** (slogan, e-mail, réseaux sociaux) : [`_data/iec.yml`](_data/iec.yml).

## Site ICC Amiens (Impact Centre Chrétien — église locale)

Page unique sur `/icc-amiens/` : accueil, qui sommes-nous, « ICC, c'est un centre de… » (12 piliers), cultes et lieu, vie d'église, première visite, dons, contact.

**Tout se modifie dans [`_data/icc_amiens.yml`](_data/icc_amiens.yml)** : adresse (une carte et un bouton « Itinéraire » apparaissent dès qu'elle est remplie), horaires des cultes, pasteurs/responsables, e-mail, téléphone, WhatsApp, réseaux sociaux, lien de dons. Un champ vide n'est pas affiché (ou affiche « à confirmer »).

Fichiers : layout [`_layouts/icc-amiens.html`](_layouts/icc-amiens.html), styles [`assets/css/icc-amiens.css`](assets/css/icc-amiens.css), images [`assets/imgs/icc-amiens/`](assets/imgs/icc-amiens).

## Site So'Crêpes (commande de crêpes en ligne)

Page unique sur `/creperie/`, aux couleurs du logo So'Crêpes (photos et vidéo dans [`assets/imgs/socrepes/`](assets/imgs/socrepes) et [`assets/videos/`](assets/videos)) : carte par catégories (chocolat, classiques, fourrées & roulées, fruits, galettes salées, crêpes du monde, gâteaux & box, boissons), recherche et filtres, panier, **précommande** (choix du jour à partir de J+2 et d'un créneau, retrait ou livraison) et **paiement en ligne**.

**Tout se modifie dans [`_data/creperie.yml`](_data/creperie.yml)** : nom, contact, horaires, délai minimum de commande, jours fermés, créneaux, frais de livraison, et la carte (catégories et crêpes, avec prix, emoji, badges et délai spécifique).

Pour activer :
- **le paiement en ligne** : renseigner `paypal_client_id` (compte PayPal Business → developer.paypal.com → app → Client ID « live »). Les clients peuvent payer par carte bancaire sans compte PayPal. Tant que le champ est vide, seul le paiement au retrait est proposé.
- **la réception automatique des commandes par e-mail** : renseigner `formspree_id` (formulaire gratuit sur formspree.io). Sinon, le client envoie son récapitulatif par WhatsApp (`whatsapp`) ou e-mail (`email`).

⚠️ Le site est statique (GitHub Pages) : le montant payé est calculé dans le navigateur. Avant de préparer une commande payée, vérifier dans PayPal que le montant reçu correspond bien au récapitulatif (numéro de commande `CR-…` indiqué dans la transaction).

**Menu ☰** (en haut à gauche) : navigation, **Mon compte** (se connecter, créer un compte, mon profil, mes commandes, se déconnecter) et **Paramètres** (taille du texte, mode de commande par défaut, animations, conservation du panier, effacement des données).

**Comptes clients** : renseigner le bloc `firebase` de `_data/creperie.yml` (marche à suivre en commentaire). Tant qu'il est vide, le site fonctionne en « mode appareil » : profil et historique gardés dans le navigateur. Règles Firestore à coller dans la console Firebase (Firestore → Règles → Publier) :

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function connecte() { return request.auth != null; }
    function gerante() { return connecte() && exists(/databases/$(database)/documents/admins/$(request.auth.uid)); }

    // Comptes ayant accès à l'Espace gestion (créés à la main dans la console)
    match /admins/{uid} {
      allow read: if connecte() && request.auth.uid == uid;
    }

    // Profil et historique de chaque client : visibles par lui seul (et la gérante)
    match /users/{uid} {
      allow read, write: if connecte() && request.auth.uid == uid;
      allow read: if gerante();
      match /commandes/{no} {
        allow read, create: if connecte() && request.auth.uid == uid;
        allow read: if gerante();
      }
    }

    // Places prises par créneau (date + heure) : lisibles par tous, chaque commande ajoute
    // exactement 1 commande et ses crêpes ; la gérante peut corriger librement.
    match /creneaux/{id} {
      allow read: if true;
      allow create: if request.resource.data.keys().hasOnly(['date', 'commandes', 'crepes'])
        && request.resource.data.date is string && id.matches(request.resource.data.date + '_[0-9A-Za-z]{1,40}')
        && request.resource.data.commandes == 1
        && request.resource.data.crepes is int && request.resource.data.crepes >= 0 && request.resource.data.crepes <= 200;
      allow update: if gerante() || (request.resource.data.keys().hasOnly(['date', 'commandes', 'crepes'])
        && request.resource.data.date == resource.data.date
        && request.resource.data.commandes == resource.data.commandes + 1
        && request.resource.data.crepes is int && request.resource.data.crepes >= resource.data.crepes
        && request.resource.data.crepes <= resource.data.crepes + 200);
      allow create: if gerante();
    }

    // Toutes les commandes (avec ou sans compte) : seule la gérante peut les lire et changer leur statut
    match /commandes/{no} {
      allow create: if request.resource.data.keys().hasOnly(['no', 'jour', 'date', 'creneau', 'mode', 'articles', 'total', 'total_centimes', 'paye', 'ref_paiement', 'texte', 'cree_le', 'statut', 'client_nom', 'client_tel', 'client_email', 'adresse', 'note', 'uid'])
        && request.resource.data.no == no
        && request.resource.data.statut == 'nouvelle'
        && request.resource.data.texte is string && request.resource.data.texte.size() < 6000
        && request.resource.data.client_nom is string && request.resource.data.client_nom.size() < 200
        && request.resource.data.total_centimes is int
        && (!('uid' in request.resource.data) || (connecte() && request.resource.data.uid == request.auth.uid));
      allow read, update: if gerante();
    }
  }
}
```

**Espace gestion** (`/creperie/admin/`, lien « 📊 Espace gestion » dans le menu ☰ pour la gérante) : toutes les commandes (avec ou sans compte) avec leur statut (nouvelle, en préparation, prête, récupérée, annulée), et le suivi des clients (nombre de commandes, total dépensé, badge ⭐ Habitué, 🎁 récompense de fidélité à offrir, export CSV). Pour y avoir accès : se connecter une fois sur la page, copier l'identifiant affiché, puis dans Firestore créer la collection `admins` avec un document portant cet identifiant. Réglages de fidélité : bloc `fidelite` de `_data/creperie.yml`.

Fichiers : layout [`_layouts/creperie.html`](_layouts/creperie.html) (en-tête, menu latéral), styles [`assets/css/creperie.css`](assets/css/creperie.css), scripts [`assets/js/creperie.js`](assets/js/creperie.js) (carte, panier, commande, paiement), [`assets/js/creperie-compte.js`](assets/js/creperie-compte.js) (menu, comptes, fidélité, paramètres) et [`assets/js/creperie-admin.js`](assets/js/creperie-admin.js) (Espace gestion, page [`creperie/admin/`](creperie/admin/index.html)).

### À reprendre plus tard : notifications automatiques des commandes

Décision du 19/12/2026 : on reste pour l'instant sur **WhatsApp** (à la validation, WhatsApp s'ouvre chez le client avec la commande déjà rédigée) et sur l'**Espace gestion** (`/creperie/admin/`, qui sonne à chaque commande tant que l'onglet est ouvert). **Quand on reparle de notifications, rappeler la solution ci-dessous.**

- **Pourquoi ntfy ne marche pas depuis le site** : ntfy.sh refuse tout envoi venant d'une page web (requête avec en-tête `Origin` → `403 {"error":"blocked"}`), alors qu'un envoi depuis un serveur passe. L'appel ntfy du site (`assets/js/creperie.js`) échoue donc sans bruit ; l'appli ntfy (sujet `socrepes-no67uchta2wvk9`) reste installée sur le téléphone.
- **Solution prévue** : une **Cloud Function Firebase** déclenchée à chaque nouveau document `commandes/{no}` qui envoie la notification ntfy depuis le serveur (aucune limite d'envoi côté ntfy à ce volume, rien à faire côté client).
- **Prérequis côté gérante** : passer le projet `so-crepes` au forfait **Blaze** (paiement à l'usage, carte bancaire à enregistrer ; 2 millions d'exécutions de fonctions gratuites par mois, donc 0 € attendu pour une crêperie — vérifier la page des prix Firebase), et créer une **alerte de budget** dans Google Cloud (Facturation → Budgets et alertes) par précaution. Ensuite, déploiement guidé pas à pas depuis son compte.

## Développement local

```
bundle install
bundle exec jekyll serve
```
