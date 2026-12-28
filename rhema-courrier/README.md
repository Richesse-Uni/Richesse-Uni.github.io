# Les e-mails de Rhema

Une fois par jour, `.github/workflows/rhema-courrier.yml` envoie un encouragement et un verset aux personnes qui ont un compte. C'est activé par défaut : l'accueil les prévient une fois, et elles arrêtent dans les réglages ou depuis un message.


- après 3, 7, 14 et 30 jours sans lecture, puis plus rien ;
- à 7, 30, 100 et 365 jours de suite.

Jamais deux jours de suite. Les textes sont dans `messages.js`, les versets viennent de `rhema/mascotte.js`.

## Mettre en service

1. Créer l'adresse Gmail de Rhema, y activer la validation en deux étapes, puis créer un mot de passe d'application (`myaccount.google.com/apppasswords`).
2. Firebase, Paramètres du projet, Comptes de service : « Générer une nouvelle clé privée ».
3. GitHub, Settings, Secrets and variables, Actions : ajouter `RHEMA_COURRIEL` (l'adresse), `RHEMA_COURRIEL_MDP` (le mot de passe d'application) et `FIREBASE_COMPTE` (tout le contenu du fichier JSON). Ces trois valeurs ne vont jamais ailleurs.
4. Firebase, Firestore, Règles : coller `rhema-android/firestore.rules`.
5. Actions, « E-mails de Rhema », Run workflow, essai « oui » : deux messages arrivent à l'adresse de Rhema.
6. Dans `rhema/compte.js`, passer `courriel` à `true` : les personnes qui ont un compte sont prévenues sur l'accueil, et la case apparaît dans les réglages.

## Ce qui est gardé

- `courriers/{uid}` : jour de la dernière lecture, jours d'affilée, prénom. Écrit par l'application, effacé dès que la personne arrête.
- `envois/{uid}` : dernier message parti, et le secret du lien d'arrêt. Seul le service d'envoi l'écrit.
- `arrets/{uid}` : demande d'arrêt venue d'un message.

L'adresse est lue dans Firebase au moment d'envoyer, seulement si elle est vérifiée. Les notes ne sont jamais ouvertes. Le journal de GitHub est public : il ne montre que des nombres.

Gmail accepte 500 messages par jour ; le service s'arrête à 400. GitHub coupe les tâches programmées d'un dépôt resté 60 jours sans changement : il suffit de les réactiver dans Actions.
