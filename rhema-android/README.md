# Rhema Bible

À l'heure choisie, le téléphone se bloque. Il se débloque quand les chapitres du jour ont été lus **à voix haute**.

## Installer sur Android (8.0 ou plus récent)

1. Sur le téléphone, ouvrir <https://github.com/Richesse-Uni/Richesse-Uni.github.io/releases/download/rhema/rhema.apk> et installer le fichier (Android demande d'autoriser le navigateur à installer des applis ; Play Protect peut afficher un avertissement, car l'appli ne vient pas du Play Store).
2. Suivre les étapes de l'application : prénom, heures et nombre de chapitres, point de départ, autorisations, essai de la voix.
3. Dans **Réglages**, « Essayer maintenant avec le Psaume 117 » permet de tester le blocage sur 2 versets.

Si Android refuse d'activer Rhema dans l'accessibilité (*paramètre restreint*) : fiche de l'appli › ⋮ › **Autoriser les paramètres restreints**.
Sur Xiaomi, Tecno, Infinix, Oppo ou Huawei, activer aussi le **démarrage automatique** de Rhema dans les réglages du téléphone.

## Ce que le blocage fait, et ne fait pas

- La lecture s'affiche dans une fenêtre d'accessibilité, **au-dessus** de tout Android : barre d'accueil, volet des notifications, Réglages et autres applications restent dessous. Rhema ne lit pas le contenu de l'écran, seulement le nom de l'application au premier plan.
- « Ne pas déranger » fait taire les autres notifications, puis revient à son état d'avant.
- Passent toujours : les appels, un réveil qui sonne, les alertes d'urgence, le bouton d'appel d'urgence (112). La sortie de secours (« Je ne peux pas lire », 2 minutes d'attente) est toujours possible : Google Play interdit d'empêcher quelqu'un de couper ou de désinstaller une application.
- Plusieurs créneaux par jour, chacun avec son heure, ses chapitres et ses jours. Si l'un sonne pendant la lecture d'un autre, il commence juste après, sans libérer le téléphone. Après une longue absence (téléphone éteint), seul le dernier créneau passé est à rattraper.
- Si l'interface ne s'affiche pas au bout de 20 secondes, le blocage se retire de lui-même.
- Limites : le mode sans échec, un ordinateur branché en débogage USB, ou retirer l'autorisation **avant** l'heure du créneau.
- Pour un **blocage total** (mode kiosque d'Android), sur un téléphone sans aucun compte configuré, brancher le téléphone à un ordinateur avec le débogage USB et lancer :
  `adb shell dpm set-device-owner io.github.richesseuni.rhema/.Proprietaire`
  (se désactive dans Réglages › Blocage du téléphone).
- **iPhone** : Apple interdit ce type de blocage à un site. La version web (`/rhema/`) garde la lecture à voix haute et tous les outils d'étude, sans blocage.

## Comment la lecture est vérifiée

La dictée est **dans l'application** et marche sans Internet : [Canary 180M Flash](https://huggingface.co/nvidia/canary-180m-flash) de NVIDIA (CC BY 4.0), avec [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (Apache 2.0) et Silero VAD (MIT). Le micro reste ouvert pendant toute la lecture, et les phrases sont transcrites l'une après l'autre : un téléphone lent prend du retard sans perdre de mot. Il faut environ 600 Mo de mémoire libre. Sinon, Rhema utilise la reconnaissance vocale d'Android, moins précise.

`rhema/ecoute.js` aligne ce qui a été entendu sur le texte. Un mot long sauté ou remplacé reste à relire avec sa phrase (voir plus bas). Pardonnés aussi, car ce sont des erreurs de la machine : les homophones, les terminaisons muettes, un nom propre rare mal transcrit, un mot redit deux fois à sa place et toujours mal reconnu. Les « l' » et « n' » ne sont pas vérifiés seuls. Rhema ne distingue pas une voix humaine d'un enregistrement.

Si le téléphone ne s'est pas bloqué à l'heure : Réglages › Blocage du téléphone › **Ce que le blocage a fait**.

## Ce qui est exigé à la lecture

- Les petits mots (`y`, `à`, `de`, `les`, `que`…) mal entendus sont pardonnés, trois de suite au plus, si la phrase autour est lue. La liste est dans `rhema/ecoute.js` (`PETITS`) ; `pas`, `roi` ou `foi` n'en font pas partie.
- Un mot long sauté ou remplacé est souligné. Le redire seul ne suffit pas : l'écran donne la phrase à relire.
- Rhema parle au début et à la fin (`CONSEILS` et `FINS` dans `rhema/app.js`), jamais quand le micro écoute ni pendant un appel.

## Mises à jour

À partir de la version 3, Rhema se met à jour elle-même depuis les *releases* de ce dépôt : elle regarde deux fois par jour en Wi-Fi et à l'ouverture, télécharge, vérifie l'empreinte du fichier, puis le confie à Android. Il faut autoriser Rhema une fois à installer des applications. À partir d'Android 12, l'installation se fait ensuite seule ; avant, Android demande une confirmation à chaque fois. Jamais pendant une lecture ni dans le quart d'heure qui la précède. Les notes et la progression sont gardées.

Pour publier une mise à jour, il suffit de fusionner dans `main` : `.github/workflows/rhema.yml` numérote, teste, puis publie `rhema.apk` (complète), `rhema-maj.apk` (sans le moteur d'écoute, déjà rangé sur le téléphone) et `version.json`, que lisent les téléphones. Changer de modèle d'écoute demande de changer `Moteur.ID`.

## Comptes

Le compte est facultatif : sans lui, ou sans Internet, tout marche pareil. `rhema/compte.js` gère la connexion (Google, ou e-mail à vérifier), la synchronisation et la fusion : deux téléphones hors ligne gardent chacun leurs lectures et leurs notes. Ce qui dépend du téléphone (autorisations, blocage, lecture en cours) ne part jamais. Rien n'est échangé pendant une lecture.

Les trois valeurs de `FIREBASE`, en haut de `rhema/compte.js`, sont publiques ; vides, elles masquent les comptes. Pour refaire le réglage :

1. Créer un projet Firebase, y ajouter une application Web, puis recopier `apiKey` (`cle`) et `projectId` (`projet`).
2. Authentication : activer **Google** et **E-mail/Mot de passe**. Recopier l'« ID client Web » (`google`).
3. Firestore : créer la base en Europe, en mode production, et y coller `firestore.rules`.
4. Ajouter une application Android `io.github.richesseuni.rhema` avec les empreintes SHA-1 des deux clés de signature.
5. Pour le bouton Google du site : ajouter `https://richesse-uni.github.io` aux origines JavaScript autorisées de cet ID client.

## Rhema, la mascotte

Rhema est une colombe. Elle parle à la personne, sans conversation. `rhema/mascotte.js` contient ses questions, ses phrases et l'heure de ses rappels ; `rhema/coeur.js` choisit le verset et l'argument ; `rhema/compagne.js` l'affiche ; `Rappels.java` montre ses messages, préparés pour sept jours au plus et seulement si la personne les a demandés. Ses phrases et ses arguments sont écrits d'avance, sans guillemets ; le texte exact de la Bible suit, entre guillemets, avec sa référence : une référence ajoutée à `THEMES` doit exister dans les trois versions, porter une note de contexte et avoir sa parole, fidèle au sens du verset. 

Le cœur (`coeur.js`), sans serveur ni modèle de langage :

1. `observer` tire des lectures enregistrées des faits vrais : reprise, élan, rythme, jour difficile, livre presque fini, lecture commencée, « Je ne peux pas lire », réponse d'après lecture.
2. `besoins` les réunit avec les motivations, les freins et les mots confiés, en thèmes plus ou moins forts.
3. `choisir` prend un verset parmi plus de 300, ou une phrase des chapitres du jour (`bible/cles.json`). Le choix tient toute la journée, et un verset donné se repose 45 jours.
4. `apprendre` regarde quelles façons d'argumenter (promesse, exemple, petit pas, sens, présence de Dieu, phrase du jour) sont suivies d'une lecture, et les préfère.

Sa mémoire (`S.coeur`) n'est pas synchronisée. Si les mots confiés expriment une détresse grave (`detresse`), elle oriente vers une vraie personne et le 3114. Pour chercher de nouveaux versets : `donnees/coeur.py`, qui ne fait que proposer. Chaque verset doit être relu dans son passage avant d'entrer dans l'application.

Règles : ni honte, ni peur, ni promesse au nom de Dieu ; ce que la personne lui confie par écrit n'apparaît jamais dans un rappel.

Les images sont dans `rhema/mascotte/`, toujours posées sur un fond sombre. `logo-rhema.webp` et `icone-*.png` sont le logo entier (Rhema tient sa Bible). Pour l'icône Android, le logo fait 294 px sur 432, un peu plus que la partie visible (288) : le cadre doré du bord disparaît et l'anneau reste entier, quelle que soit la forme choisie par le téléphone.

### Elle bouge

`rhema/colombe.js` déforme ses dessins en direct (WebGL, sans bibliothèque) : elle respire, cligne des yeux, bat des ailes, et son bec suit sa voix (`Colombe.voix`). `POSES` dit où sont la tête, les ailes, les yeux et le bec de chaque dessin.

- Après avoir changé un dessin ou un « bec » : `donnees/becs.py` refait `mascotte/becs.webp`, les plumes cachées sous le bec ouvert et le bas du bec découpé.
- Elle fête les étapes (`Mascotte.ETAPES` : 3, 7, 14… jours de suite), un livre ou un parcours fini. La toucher la fait sautiller et répéter.
- L'image reste immobile sans carte graphique, sur un téléphone trop lent, ou si la personne a demandé moins d'animations. Rien ne tourne pendant que le micro écoute, ni quand elle n'est pas à l'écran ; sans voix ni toucher, elle se pose après une minute.

## Chercher par situation

`rhema/sujets.js` contient les sujets (la honte, la pureté, le mariage…), leurs versets avec les mots de Rhema, et les mots qui permettent de comprendre une demande (`trouver`). Les pages sont dans `compagne.js` (`#/sujet/…`) et `etude.js` (`#/chercher`).

`rhema/histoires.js` contient les 213 histoires de la Bible, rangées par partie, avec leurs passages, leurs personnages et les questions de Rhema ; chaque réponse est prouvée par un verset. `rhema/recits.js` contient leurs pages (`#/histoires`, `#/histoire/…`, `#/personnages`, `#/personnage/…`) et le créneau d'histoire : un créneau ordinaire avec `hist: 1`, ajouté seulement si la personne l'active. Les tableaux sont dans `rhema/personnages` : `h-<histoire>.webp` et `p-<personnage>.webp`, tous du domaine public ; la liste de ceux qui existent est dans `IMAGES`.

- Pour ajouter un verset ou un sujet : l'écrire dans `NOUVEAUX`, ranger le sujet dans `FAMILLES`, ajouter ses mots dans `MOTS`, lancer les tests, puis enregistrer la voix (`donnees/voix-site.py`).
- Ce que la personne cherche n'est ni gardé, ni utilisé dans les rappels.
- Elle parle dès qu'on touche une situation ou qu'on cherche un mot, sujets intimes compris : ses mots, puis le texte (`donnerVerset`, `donnerMot`). Un verset touché s'ouvre et elle le lit ; une histoire touchée est présentée, puis lue jusqu'à son dernier chapitre (`parole.voulu`). « Rhema te parle » coupe tout cela.
- Exception : après des mots qui disent une violence ou une détresse, elle ne parle que si on le lui demande. L'entendre pourrait mettre la personne en danger.

## Écouter la Bible

`parole` (`rhema/etude.js`) tient la barre d'écoute : verset et chapitre précédents ou suivants, répétition en boucle (un verset, le chapitre, une partie ou des versets touchés), vitesse et minuteur.

- `suite.liste` contient les numéros des versets envoyés à la voix ; Android et le navigateur ne répondent que par leur rang dans cette liste.
- Le minuteur ne compte que pendant la lecture. L'heure venue, elle finit son verset, puis s'arrête. Tant qu'il est posé, elle passe d'un livre à l'autre.
- L'écoute continue écran éteint ou dans une autre application (`Lecteur.java`, service `mediaPlayback`) : commandes sur l'écran verrouillé et sur les écouteurs, pause pendant un appel ou quand les écouteurs sont retirés. L'interface reste maître de la lecture ; le service lui transmet les ordres (`parole.commander`). Aucune mise à jour ne s'installe toute seule pendant ce temps.
- Sur le site, un navigateur ne lit pas écran éteint : l'écran reste allumé (`navigator.wakeLock`).
- Si elle décrit des violences ou une envie de mourir, une vraie aide passe avant les versets.

## La voix de Rhema

Rhema parle avec sa propre voix, composée **dans le téléphone** au moment où elle parle : elle peut lire n'importe quel texte, sans Internet. Rien n'est enregistré d'avance, sauf son petit roucoulement.

- **Modèle** : [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) de Supertone (OpenRAIL-M, voir `rhema/licence-voix.txt`), avec le même sherpa-onnx que l'écoute. `voix.sh` le prépare ; la publication dépose ses six fichiers (145 Mo) à côté de l'application, et `VoixRhema.java` les télécharge une fois, en Wi-Fi ou à la demande.
- **Timbre** : `app/src/main/assets/voix/rhema.bin`, un mélange fait par `donnees/voix.py`. `Colombe.java` le joue trois demi-tons plus haut, ce qui la rend légère. Pour l'entendre sur un ordinateur : `voix.py dire`.
- **Souffle** : un verset est composé d'un seul tenant (`phrases` dans `Colombe.java`). Coupé en petits morceaux ou dit trop lentement, il perd des mots.
- **Pauses** : `ponctuer` (`Colombe.java`) donne à chaque silence la durée du signe : .5 s au point, .35 s aux deux-points, .22 s à la virgule, .6 s entre deux versets. Le moteur reçoit « . . » à la place de « . » entre deux phrases : sinon il oublie parfois le silence, et il n'y a rien à allonger. Elles raccourcissent si la lecture est plus rapide. Un retour à la ligne sans signe compte comme un point (`deplier`, dans `diction.js`).
- **Sans attendre** : elle roucoule aussitôt, pendant qu'elle compose sa première phrase, courte. `preparer` charge la voix à l'ouverture, et compose d'avance le premier verset d'un chapitre pour qui a déjà écouté. Ce qu'elle vient de dire reste en mémoire : « Répéter » repart tout de suite.
- **D'elle-même** : `guide.libre` décide si elle peut parler sans qu'on le demande (réglage « Rhema te parle », application à l'écran, pas de micro ni d'appel). À l'accueil, une fois par ouverture ou quand le message change.
- **Sur chaque page** : une bulle posée avec `ECOUTER` puis `direBulle()` se dit d'elle-même à chaque entrée dans la page ; celle de l'accueil, une fois par ouverture. Une page vide montre toujours une bulle (`VIDES`). Elle parle aussi en silencieux, au volume de la musique ; une musique se met en pause (`Parole.couperMusique`). Si elle se retient, le journal du téléphone dit pourquoi. `guide.desQue` attend jusqu'à 3 s que le micro ou sa phrase d'avant s'arrête.
- **Pendant le blocage** : elle accueille quand la lecture est vraiment sous les yeux (`BlocageService.enFace`), pas à l'heure du créneau si l'écran est éteint. « Ne pas déranger » doit laisser passer `PRIORITY_CATEGORY_MEDIA`, sinon Android la rend muette ; la musique, elle, est mise en pause.
- **Diction** : `rhema/diction.js` écrit les nombres et les références comme on les dit, et les verbes en « -ent » comme on les prononce. Sans cela, les chiffres sont incompréhensibles et « ils rassurent » devient « rassurant ».
- Il faut environ 500 Mo de mémoire, donc un téléphone de 4 Go ou plus. Sinon, ou si la voix échoue, celle d'Android la remplace. Sur un téléphone lent, elle simplifie son calcul, puis laisse la lecture de la Bible à la voix d'Android.
- La licence demande de dire que c'est une voix de synthèse : garder cette mention dans les réglages.
- Changer de modèle ou de fichiers demande de changer `ID` dans `VoixRhema.java` et dans `voix.sh`. Le site garde la voix du navigateur.
- **Prononciation** : `Diction.rhema` lui écrit certains mots comme ils se prononcent (« huite », « Jériko », « Akab »), car elle les lit mal autrement. La voix du téléphone reçoit le texte normal. Pour corriger un mot, l'ajouter à `SONS` dans `rhema/diction.js`, puis comparer avant et après avec `donnees/voix-mots.js` et `donnees/voix-mots.py`. Ce contrôle laisse passer les fins de mots (« bergère » pour « berger ») : `donnees/voix-sosie.py` compare les sons eux-mêmes. Les règles de `sons` s'occupent des fins en -er, de « six » et « dix » selon la suite, de « un os », « un lis », et de « ils » devant une consonne.
- **Premiers mots** : elle les articule mal. Elle dit donc d'abord « Écoute bien. », coupé avant qu'on l'entende (`Colombe.sansElan`, et `ELAN` dans `donnees/voix-site.py`).
- **Sur le site** : un navigateur est trop lent pour ce calcul. Ses phrases et ses versets sont donc enregistrés d'avance dans `rhema/voix` (`donnees/voix-site.js` les liste, `donnees/voix-site.py` les enregistre puis les réécoute), et `rhema/plume.js` les enchaîne. Son nom de fichier vient du texte : après avoir changé une phrase, relancer les deux scripts. Le test `plume.test.js` le rappelle. Le prénom et les chapitres du jour restent écrits ; la Bible est lue par la voix du navigateur.

## Développer

| Dossier | Contenu |
| --- | --- |
| `rhema/` | Interface, commune au site et à l'application |
| `rhema/bible/` | Louis Segond 1910 (domaine public ; sources : [bible-data](https://github.com/midvash/bible-data) et [eBible.org](https://ebible.org/fraLSG/)) |
| `rhema/versions/` | Darby 1885 et Martin 1744 (domaine public), ramenées à la numérotation de la Segond, sauf une quinzaine de chapitres |
| `rhema/etude/` | Mots hébreux et grecs ([STEPBible](https://github.com/STEPBible/STEPBible-Data), CC BY 4.0), reliés aux mots français par alignement statistique : le lien peut être faux ou absent. Références croisées ([OpenBible.info](https://www.openbible.info/labs/cross-references/), CC BY) |
| `rhema-android/donnees/` | Scripts qui ont produit ces données |
| `rhema-android/` | Application Android (Java, et le moteur d'écoute) |

- Tests de l'écoute et des données : `node --test rhema-android/tests/*.test.js`
- Avant de compiler, télécharger le moteur d'écoute : `rhema-android/moteur.sh` (il n'est pas dans le dépôt, trop lourd)
- L'interface doit marcher sur le moteur web d'Android 11 (Chrome 83) : pas de `||=`, `.at()` ni `replaceAll` (`tests/anciens.test.js`)
- Compiler : ouvrir `rhema-android/` dans Android Studio, ou `gradle assembleSiteRelease` (fichier du site) et `gradle bundlePlayRelease` (Play Store)
- `.github/workflows/rhema.yml` teste, compile, vérifie le blocage sur émulateur, puis publie l'APK depuis `main`.
- `tests/psaume117*.wav` : voix de synthèse [Piper « siwis »](https://github.com/rhasspy/piper), l'une avec un mot sauté.
- **Signature.** `test.keystore` est l'ancienne clé, **publique**. Les versions publiées sont signées par une clé privée, gardée hors du dépôt dans le secret GitHub `RHEMA_CLE` ; `signer.sh` prouve à Android qu'elle remplace l'ancienne (à partir d'Android 9, sans désinstaller). `cle.sha256` est son empreinte : la publication s'arrête si le secret manque ou n'est pas la bonne clé. Perdre cette clé, c'est ne plus pouvoir mettre l'application à jour.
- Android 8 ne sait pas changer de clé : ces téléphones restent protégés par l'ancienne seulement.

## Deux versions de la même application

- **site** (`app/src/site`) : le fichier `rhema.apk` du site. Il se met à jour lui-même et permet le blocage total par ADB.
- **play** (`app/src/play`) : le fichier `rhema-play.aab` pour Google Play. Sans mise à jour intégrée, sans administrateur de l'appareil, et avec l'heure exacte à accorder par la personne (`SCHEDULE_EXACT_ALARM`), car Google réserve `USE_EXACT_ALARM` aux réveils et aux agendas.
- Avant d'ouvrir les réglages d'accessibilité, les deux demandent un accord explicite (`accordGarde` dans `rhema/app.js`), exigé par Google Play.
- `rhema/confidentialite.html` et `rhema/supprimer-compte.html` sont les pages à déclarer dans la Play Console. À tenir à jour quand l'application change ce qu'elle utilise.
