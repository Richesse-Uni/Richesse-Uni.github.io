# Recette

`npm test` exécute les vérifications ci-dessous sur une vraie base PostgreSQL et, pour R02, R05 et R14, dans un vrai navigateur. Stripe est remplacé par un serveur d'essai local.

| ID | Vérification automatisée | Reste à faire à la main avant le lancement |
|---|---|---|
| R01 | Création, adresse, publication visible | |
| R02 | Inscription sur écran de téléphone, bouton WhatsApp | Sur un vrai téléphone |
| R03 | Champs manquants, numéros invalides | |
| R04 | Même numéro sous deux écritures, huit envois simultanés | |
| R05 | Accès seulement après contrôle auprès du prestataire | Paiement avec les clés de test Stripe |
| R06 | Refus, abandon, reprise, notification répétée, paiement tardif | Refus avec les clés de test Stripe |
| R07 | Douze demandes pour trois places, gratuit et payant | |
| R08 | Adresses devinées, numéro d'un tiers, fausse notification | |
| R09 | Lien, aide, récupération par référence | Ouvrir un vrai groupe, sur mobile et ordinateur |
| R10 | Dépublié, clôturé, date limite dépassée | |
| R11 | Modification, copie indépendante, adresse stable | |
| R12 | Export et filtres | Ouvrir le fichier dans Excel |
| R13 | Toutes les pages d'administration, export compris | |
| R14 | 320 à 1440 px, clavier, étiquettes, contrastes, balises de partage | Coller un lien publié dans WhatsApp et LinkedIn |
| R15 | Sauvegarde restaurée dans une base neuve et comparée | Un essai avec la base hébergée |
| R16 | Case décochée par défaut, inscription sans accord, retrait | |
| R17 | Remboursement, panne du prestataire, place libérée | Remboursement avec les clés de test Stripe |
| R18 | Historique conservé, inscription impossible | |
| Virement | Coordonnées privées, place tenue, annonce, confirmation, délai dépassé, passage carte/virement, dernière place, remboursement noté | Un vrai virement Wero et un vrai RIB envoyé sur WhatsApp |

## Choix faits, à valider par Fortune

| Sujet | Choix actuel |
|---|---|
| Identité | Uniquement les couleurs du logo (bleu nuit, or, blanc) ; le rouge ne sert qu’aux erreurs. Police de titre Kanit, police de texte Figtree |
| Signature du Club | Agenda du mois sur l’accueil, fiches en forme de billet, devise du logo en bande défilante |
| Page Événements | Structure reprise de productivenergy.com/masterclass (bandeau, fiches horizontales, encart latéral), sans son identité visuelle |
| Page Contact | Ajoutée au plan prévu : contact direct (numéro et e-mail des réglages) et questions fréquentes |
| Paiement | Virement (Wero ou RIB) en premier, confirmé à la main ; carte bancaire avec Stripe en second |
| Réservation pendant le paiement | Carte : 31 minutes pour payer, place tenue 36 minutes. Virement : 3 jours, réglable de 1 à 15 |
| Champs facultatifs | Pays et difficulté principale, activables pour chaque événement |
| WhatsApp | Un lien par événement ; un même groupe peut servir plusieurs fois |

## Décisions encore ouvertes

Nom de domaine, hébergement et budget ; compte Stripe ; politique de remboursement ; durée de conservation ; identité et coordonnées du responsable ; numéro d'assistance ; texte et photo de présentation. Les dates, tarifs et textes des quatre événements d'exemple sont des propositions.

## Non inclus (optionnel au cahier des charges)

Témoignages, replays et ressources ; publication programmée, liste d'attente, codes promotionnels, rôles avancés ; évolution mensuelle, fréquentation et origine du trafic.
