# Guide de l'administration

L'administration se trouve à l'adresse `/admin` du site. La session dure 12 heures.

## Créer et publier un événement

1. **Événements**, puis **Créer un événement**.
2. Remplissez la fiche. Pour le visuel, choisissez une image du Club ou envoyez la vôtre.
3. Indiquez le prix (`0` pour un événement gratuit), le nombre de places et, si besoin, une date de fin des inscriptions.
4. Collez le lien d'invitation du groupe WhatsApp (dans WhatsApp : infos du groupe, **Inviter via un lien**).
5. **Créer le brouillon**, puis **Aperçu** pour relire la page.
6. **Publier**, puis **Copier le lien** pour le partager sur WhatsApp, Instagram, Facebook, TikTok ou LinkedIn.

L'adresse de la page devient définitive à la première publication : un lien déjà partagé continue de fonctionner, même si le titre change.

| Action | Effet |
|---|---|
| Clore les inscriptions | La page reste visible, le formulaire disparaît. On peut rouvrir. |
| Dépublier | La page n'est plus visible. |
| Archiver | L'événement quitte le programme. Les inscrits et les paiements sont conservés. |
| Dupliquer | Crée un brouillon indépendant, sans date, avec sa propre adresse. |

Les inscriptions ferment seules à la date limite, au début de l'événement, ou quand il est complet.

## Suivre les inscrits

**Inscriptions** permet de chercher un nom, un numéro ou une référence, et de filtrer par événement, statut, paiement ou période. **Exporter pour Excel** télécharge la liste filtrée. Dans le fichier, les numéros commencent par `00` au lieu de `+`.

- **En attente** : la personne est en train de payer. Sa place est tenue 36 minutes par carte, 3 jours par virement (délai modifiable).
- **Confirmée** : inscription gratuite, ou paiement validé.
- **Annulée** : annulée par vous, remboursée, ou paiement non terminé (« Expiré »).

**Une personne a perdu sa page de confirmation.** Ouvrez son inscription et envoyez-lui son lien personnel (**Copier son lien personnel**). Ce lien donne accès au groupe : envoyez-le uniquement au numéro inscrit.

**Une personne dit avoir payé par carte, mais reste « En attente ».** Cliquez sur **Vérifier le paiement** : le site interroge directement le prestataire.

## Recevoir un virement (Wero ou RIB)

Le virement est proposé en premier, la carte en second. Dans **Réglages**, partie **Paiement par virement**, remplissez votre numéro Wero, ou le numéro WhatsApp qui envoie le RIB, ou les deux. Le RIB peut aussi être affiché sur le site, mais seulement aux inscrits : laissez la case vide pour l'envoyer vous-même.

1. La personne s'inscrit, voit comment payer, puis appuie sur **J'ai fait le virement**.
2. Son nom apparaît sur votre tableau de bord, dans **Virements à vérifier**.
3. Regardez votre compte : montant, nom, référence (`CDP-…`). **Ne vous fiez pas à une capture d'écran.**
4. Cliquez sur **Virement reçu**, puis sur **Prévenir sur WhatsApp** : le message, avec l'accès au groupe, est déjà écrit.

Sans virement annoncé dans le délai, la place est rendue. Un virement annoncé garde la place jusqu'à votre réponse : s'il n'arrive jamais, ouvrez l'inscription et annulez-la. Si l'argent arrive après le délai, **Virement reçu** fonctionne encore tant qu'il reste une place.

**Envoyer le RIB plus vite.** Dans l'application WhatsApp Business, enregistrez votre RIB dans les réponses rapides, par exemple `/rib`.

## Rembourser

**Virement** : rendez d'abord l'argent depuis votre banque, puis cliquez sur **J'ai rendu l'argent**. Le site ne peut pas le faire à votre place.

**Carte** :

Ouvrez l'inscription, puis **Rembourser** en face du paiement. La place est libérée et le tableau de bord mis à jour. Le site ne peut pas retirer quelqu'un d'un groupe WhatsApp. À faire ensuite :

1. Dans WhatsApp, retirez la personne du groupe.
2. Pour un événement payant, réinitialisez le lien d'invitation du groupe.
3. Collez le nouveau lien dans la fiche de l'événement et enregistrez. Les autres inscrits le verront sur leur page.

Un remboursement partiel se fait dans le tableau de bord Stripe ; le montant se met à jour ici.

**Annuler sans rembourser** libère la place sans rendre l'argent.

**Paiements à traiter** apparaît en rouge sur le tableau de bord dans les rares cas où un paiement arrive trop tard ou en double. Ouvrez l'inscription et remboursez.

## Protéger un groupe payant

Un lien d'invitation peut être transféré à n'importe qui. Pour un événement payant : un groupe dédié, l'option **Approuver les nouveaux membres** activée dans WhatsApp, et une comparaison des demandes avec la liste des inscrits confirmés.

## Données personnelles

- **Actualités** : pour annoncer un événement, écrivez seulement aux personnes qui ont donné leur accord (filtre **Accord actualités**).
- **Demande d'effacement** : ouvrez l'inscription, puis **Effacer son identité**. C'est définitif ; les montants restent pour la comptabilité.
- **Durée de conservation** : à fixer dans **Réglages**. L'effacement devient alors automatique.
- Les exports Excel contiennent des données personnelles : supprimez-les après usage.
