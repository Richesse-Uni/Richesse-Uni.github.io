#!/bin/sh
# Signe un APK avec la clé privée, en prouvant à Android qu'elle remplace l'ancienne clé publique :
# les téléphones déjà équipés reçoivent la mise à jour sans désinstaller, puis refusent tout ce qui n'a que l'ancienne clé.
# Usage : RHEMA_CLE='motdepasse:pkcs12 en base64' rhema-android/signer.sh entree.apk sortie.apk
set -eu
[ -n "${RHEMA_CLE:-}" ] || { echo "RHEMA_CLE est vide" >&2; exit 1; }
ici=$(cd "$(dirname "$0")" && pwd)
outils=${APKSIGNER:-$(find "${ANDROID_HOME:-/usr/lib/android-sdk}/build-tools" -name apksigner | sort -V | tail -1)}
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT; umask 077
printf %s "$RHEMA_CLE" | tr -d ' \r\n' > "$d/tout"
MDP=$(cut -d: -f1 "$d/tout"); export MDP
cut -d: -f2 "$d/tout" | base64 -d > "$d/cle.p12"
ancienne="--ks $ici/test.keystore --ks-key-alias rhema --ks-pass pass:android --key-pass pass:android"
nouvelle="--ks $d/cle.p12 --ks-type PKCS12 --ks-key-alias rhema --ks-pass env:MDP --key-pass env:MDP"
# L'ancienne clé garde un seul droit : laisser ses données à la nouvelle. Ni retour en arrière, ni permissions partagées.
"$outils" rotate --out "$d/lignee" \
  --old-signer $ancienne --set-installed-data true --set-rollback false --set-permission false --set-shared-uid false --set-auth false \
  --new-signer $nouvelle
# À partir d'Android 9. Android 8 ne connaît pas le changement de clé et garde l'ancienne.
depuis=; if "$outils" sign --help | grep -q rotation-min-sdk-version; then depuis='--rotation-min-sdk-version 28'; fi
"$outils" sign --lineage "$d/lignee" $depuis --min-sdk-version 26 --out "$2" $ancienne --next-signer $nouvelle "$1"
"$outils" verify --min-sdk-version 28 --print-certs "$2" | grep 'SHA-256 digest'
