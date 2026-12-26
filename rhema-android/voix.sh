#!/bin/bash
# Prépare les fichiers de la voix de Rhema dans rhema-android/voix : ils sont publiés à part, et chaque téléphone les prend une seule fois.
#   Supertonic 3 de Supertone (OpenRAIL-M), converti par sherpa-onnx. Le timbre propre à Rhema est dans app/src/main/assets/voix.
# Les noms, tailles et empreintes sont aussi dans VoixRhema.java, qui les vérifie sur le téléphone.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p voix; ID=voix1
M=sherpa-onnx-supertonic-3-tts-int8-2026-05-11
verifier() { (cd voix && sha256sum --check --status <<S
42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09  $ID-reglages.json
8402ca48e5189a8950138580b0fff64db6f072f24ac07cd54ba8b2fbb9883b30  $ID-caracteres.bin
c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db  $ID-duree.onnx
e923d60f53f95eb1ce235f1dc33ec56d9c057823c96fa6f8acf98f32b0da6152  $ID-vocodeur.onnx
c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff  $ID-texte.onnx
20cd86fa5c6effedfda0e7cffe5b0569ca401c440a0c3a1d72bf39286c0db3fd  $ID-estimateur.onnx
S
); }
if ! verifier 2>/dev/null; then
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
  curl -fsSL --retry 4 -o "$T/v.tar.bz2" "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/$M.tar.bz2"
  tar xjf "$T/v.tar.bz2" --no-same-owner -C "$T"
  for p in tts.json:reglages.json unicode_indexer.bin:caracteres.bin duration_predictor.int8.onnx:duree.onnx vocoder.int8.onnx:vocodeur.onnx text_encoder.int8.onnx:texte.onnx vector_estimator.int8.onnx:estimateur.onnx; do
    mv "$T/$M/${p%%:*}" "voix/$ID-${p#*:}"
  done
  verifier || { echo "Un fichier de la voix ne correspond pas à celui attendu." >&2; exit 1; }
fi
echo "Voix de Rhema prête."
