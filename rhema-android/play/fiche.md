# Rhema Bible sur Google Play : quoi mettre où

Tout est prêt à copier. L'ordre suit celui de la Play Console.

## 1. Créer l'application

- Nom : **Rhema Bible**
- Langue par défaut : Français (France)
- Application (pas un jeu), gratuite
- Identifiant : `io.github.richesseuni.rhema`

## 2. Test interne

1. Tester et publier › Tests › Test interne › Créer une version.
2. Accepter la signature d'application par Google Play, avec la clé que Google crée.
3. Importer `rhema-play.aab` : https://github.com/Richesse-Uni/Richesse-Uni.github.io/releases/download/rhema/rhema-play.aab
4. Ajouter les adresses Gmail des testeurs, puis leur envoyer le lien d'invitation.
5. **Connexion Google :** copier l'empreinte SHA-1 du « certificat de la clé de signature d'application » (page Signature d'application). L'ajouter dans Firebase › Paramètres du projet › l'application Android › Ajouter une empreinte. Sans cela, « Continuer avec Google » échoue dans la version du Play Store.
6. Un téléphone qui a déjà la version du site doit d'abord la désinstaller, car la signature est différente. Avant : créer un compte dans Rhema, ou Réglages › Enregistrer une copie.

## 3. Fiche de l'application

**Description courte** (80 caractères au plus)

> Lis la Bible à voix haute à l'heure choisie. Rhema, la colombe, t'encourage.

**Description complète**

> Tu veux lire la Bible chaque jour, mais ton téléphone passe toujours avant ? Avec Rhema Bible, c'est l'inverse : à l'heure que tu choisis, ta lecture prend tout l'écran jusqu'à ce que tu aies lu tes chapitres à voix haute.
>
> LIS À VOIX HAUTE
> • Chaque mot entendu s'allume, et un mot oublié t'est redemandé.
> • Sur la plupart des téléphones, l'écoute se fait dans l'appareil, sans Internet.
>
> À TON RYTHME
> • Choisis tes heures, tes jours et ton nombre de chapitres.
> • Les appels, les réveils et les urgences passent toujours.
> • Tu ne peux pas lire ? Tu peux toujours sortir, après 2 minutes d'attente.
>
> RHEMA, LA COLOMBE
> • Elle t'accueille, t'encourage et cherche dans la Bible un verset qui répond à ce que tu vis.
> • Elle remarque ton rythme de lecture et s'y adapte, directement sur ton téléphone.
> • Ses rappels sont facultatifs.
>
> ÉTUDIE ET RETIENS
> • Trois traductions françaises : Louis Segond 1910, Darby et Martin.
> • L'hébreu et le grec derrière les mots, et les passages liés.
> • Surligne un mot, une phrase ou un verset, en plusieurs couleurs.
> • Prends des notes et retiens tes versets.
>
> TES DONNÉES
> • Aucune publicité. Le compte est facultatif et tu peux le supprimer quand tu veux.
>
> SERVICE D'ACCESSIBILITÉ
> Rhema Bible utilise l'API AccessibilityService d'Android pour afficher ta lecture par-dessus les autres applications à l'heure choisie, et pour connaître le nom de l'application ouverte afin de laisser passer les appels et les urgences. Elle ne lit pas le contenu de ton écran et n'envoie rien. Ton accord est demandé avant l'activation.

**Images** (dans ce dossier)

- Icône : `Icone-512.png`
- Image de présentation : `Banniere-1024x500.png`
- Captures de téléphone : `Capture-1.png` à `Capture-6.png`

**Catégorie :** Livres et références. **Adresse de contact :** à choisir, elle sera publique.

## 4. Contenu de l'application

| Question | Réponse |
|---|---|
| Règles de confidentialité | https://richesse-uni.github.io/rhema/confidentialite.html |
| Publicités | Non |
| Accès à l'application | Tout est accessible sans compte |
| Public cible | 16-17 ans et 18 ans et plus |
| Application d'actualités, de santé, financière, gouvernementale | Non |
| Suppression du compte | https://richesse-uni.github.io/rhema/supprimer-compte.html |

**Sécurité des données**

- Données collectées : oui. Partagées avec des tiers : non (Firebase est un prestataire).
- Chiffrées pendant l'envoi : oui. La personne peut demander leur suppression : oui.
- L'adresse et le prénom servent aussi à envoyer les encouragements par e-mail, activés par défaut avec un compte, à désactiver dans les réglages : cocher « Communications du développeur » pour ces deux données.
- Toutes facultatives, pour le fonctionnement de l'application et la gestion du compte :
  - nom, adresse e-mail, identifiant utilisateur ;
  - convictions religieuses (les notes et les réponses à Rhema peuvent en parler) ;
  - photos (photo de profil) ;
  - autres contenus créés par l'utilisateur (notes, surlignages) ;
  - interactions avec l'application (progression de lecture).
- Enregistrements vocaux : collectés, **traités de façon éphémère**, pour le fonctionnement. Cela couvre les téléphones où la reconnaissance vocale d'Android prend le relais.

## 5. Déclarations d'autorisations

**Accessibilité (AccessibilityService API)**

- Outil d'accessibilité pour personnes handicapées : **non**.
- Texte à coller :

> Rhema Bible is a Bible reading habit app. The user picks a time and a number of chapters. At that time, the app shows the reading screen on top of other apps until the user has read aloud. The AccessibilityService API is used only to (1) display this reading screen with an accessibility overlay, and (2) read the package name of the foreground app, so that phone calls, alarms and emergency screens are never covered. canRetrieveWindowContent is false: the app never reads screen content or typed text, and nothing obtained through the API is stored, sent or shared. The service does not perform actions for the user or change settings. A prominent disclosure with an explicit "J'accepte" button is shown before the settings page opens. The user can always leave a reading session without reading, with the "Je ne peux pas lire" button and a 2-minute wait, can place an emergency call at any time, and can turn the service off or uninstall the app in Android settings.

- Vidéo à fournir (lien YouTube non répertorié, environ 1 minute) : ouvrir Rhema › Réglages › « Garder la lecture à l'écran » › Activer ; montrer la fenêtre d'accord en entier ; toucher « J'accepte » ; activer Rhema dans l'accessibilité ; revenir et toucher « Essayer maintenant » ; lire le psaume à voix haute jusqu'au déblocage ; montrer aussi « Appel d'urgence » et « Je ne peux pas lire ».

**Services de premier plan**

> specialUse: keeps the reading screen, started at the time chosen by the user, displayed until the user has finished reading. It stops as soon as the reading is done. If it were interrupted, the reading session the user asked for would end early.

> microphone: listens to the user reading aloud during the reading session, to follow the text word by word. A persistent notification is shown, and listening stops when the reading ends.

> mediaPlayback: reads the Bible aloud when the user presses play, and keeps going with the screen off, like an audiobook. Playback controls are shown in the notification and on the lock screen. It stops when the user presses stop, when the text ends, or when the sleep timer runs out.

La même vidéo peut servir pour les deux premiers. Pour « mediaPlayback », montrer : ouvrir un chapitre, toucher le haut-parleur, éteindre l'écran, puis utiliser Pause sur l'écran verrouillé.

## 6. Après le test interne

Un compte personnel récent doit faire un test fermé avec au moins 12 personnes pendant 14 jours de suite, puis demander l'accès à la production.
