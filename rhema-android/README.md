# Rhema

À l'heure choisie, le téléphone se bloque. Il se débloque quand les chapitres du jour ont été lus **à voix haute**.

## Installer sur Android (8.0 ou plus récent)

1. Sur le téléphone, ouvrir <https://github.com/Richesse-Uni/Richesse-Uni.github.io/releases/download/rhema/rhema.apk> et installer le fichier (Android demande d'autoriser le navigateur à installer des applis ; Play Protect peut afficher un avertissement, car l'appli ne vient pas du Play Store).
2. Suivre les étapes de l'application : prénom, heures et nombre de chapitres, point de départ, autorisations, essai de la voix.
3. Dans **Réglages**, « Essayer maintenant avec le Psaume 117 » permet de tester le blocage sur 2 versets.

Si Android refuse « Afficher par-dessus les autres applis » (*paramètre restreint*) : fiche de l'appli › ⋮ › **Autoriser les paramètres restreints**.
Sur Xiaomi, Tecno, Infinix, Oppo ou Huawei, activer aussi le **démarrage automatique** de Rhema dans les réglages du téléphone.

## Ce que le blocage fait, et ne fait pas

- Accueil, applis récentes, Réglages, redémarrage : l'écran reste recouvert.
- Les appels entrants et le bouton d'appel d'urgence (112) passent toujours.
- Android ne permet pas à une appli ordinaire d'être impossible à arrêter : quelqu'un de décidé peut encore passer par le mode sans échec ou la forcer à s'arrêter.
- Pour un **blocage total** (mode kiosque), sur un téléphone sans aucun compte configuré, brancher le téléphone à un ordinateur avec le débogage USB et lancer :
  `adb shell dpm set-device-owner io.github.richesseuni.rhema/.Proprietaire`
  (se désactive dans Réglages › Blocage du téléphone).
- **iPhone** : Apple interdit ce type de blocage à un site. La version web (`/rhema/`) garde la lecture à voix haute, les notes et les versets, sans blocage.

## Comment la lecture est vérifiée

`rhema/ecoute.js` compare ce que la reconnaissance vocale du téléphone entend au texte attendu, verset par verset et dans l'ordre. Il tolère les erreurs de transcription et les noms propres. Il ne distingue pas une voix humaine d'un enregistrement.

## Développer

| Dossier | Contenu |
| --- | --- |
| `rhema/` | Interface, commune au site et à l'application |
| `rhema/bible/` | Louis Segond 1910 (domaine public ; sources : [bible-data](https://github.com/midvash/bible-data) et [eBible.org](https://ebible.org/fraLSG/)) |
| `rhema-android/` | Application Android (Java, sans dépendance) |

- Tests de l'écoute : `node --test rhema-android/tests/*.test.js`
- Compiler : ouvrir `rhema-android/` dans Android Studio, ou `gradle assembleRelease`
- `.github/workflows/rhema.yml` teste, compile, vérifie le blocage sur émulateur, puis publie l'APK depuis `main`.
- `test.keystore` est une clé **publique**. Avant une publication sur le Play Store, créer une clé privée et ne pas la mettre dans le dépôt.
- Après une modification de l'interface, augmenter `versionCode` dans `app/build.gradle`.
