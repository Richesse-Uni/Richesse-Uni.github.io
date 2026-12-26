#!/usr/bin/env bash
# Démonstration locale complète : base jetable, exemples publiés, paiements simulés.
set -euo pipefail; cd "$(dirname "$0")/.."
. scripts/postgres-temporaire.sh
export SECRET_APPLICATION=demonstration-locale-uniquement-0000 ADMIN_IDENTIFIANT=demo ADMIN_MOT_DE_PASSE=demonstration PAIEMENT_SIMULATION=oui
export URL_SITE="http://localhost:${PORT:-8888}"
node scripts/migrer.mjs; node scripts/exemples.mjs --publies
echo "Administration : $URL_SITE/admin (demo / demonstration)"
node scripts/serveur.mjs
