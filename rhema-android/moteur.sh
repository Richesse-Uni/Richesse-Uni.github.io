#!/bin/bash
# Télécharge le moteur d'écoute (trop lourd pour le dépôt) dans rhema-android/moteur, et vérifie chaque fichier.
#   sherpa-onnx, Apache 2.0 ; Canary 180M Flash de NVIDIA, CC BY 4.0 ; Silero VAD, MIT.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p moteur/assets/moteur moteur/libs
U=https://github.com/k2-fsa/sherpa-onnx/releases/download
M=sherpa-onnx-nemo-canary-180m-flash-en-es-de-fr-int8
verifier() { sha256sum --check --status <<'S'
633c24321e06b1fe79feafa03ea16cbc0f8a286641e2da3559bac91bdb13bd96  moteur/libs/sherpa-onnx.aar
e41a2ab9c0c2fe81a1e8ade5a45fb02a74bc4db7d1f91b89a54a25e2cf79cba2  moteur/assets/moteur/decodeur.onnx
7a75b4e2a5857a6dcc0819503bbe3fad66943db4a3ccf21d3f27c633667d303f  moteur/assets/moteur/encodeur.onnx
2dae6fc7815f9640645e0c765522b278ee0cef49b482d91f6913e334628d3e77  moteur/assets/moteur/mots.txt
9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6  moteur/assets/moteur/silence.onnx
S
}
if ! verifier 2>/dev/null; then
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
  curl -fsSL --retry 4 -o moteur/libs/sherpa-onnx.aar "$U/v1.13.8/sherpa-onnx-1.13.8.aar" &
  curl -fsSL --retry 4 -o moteur/assets/moteur/silence.onnx "$U/asr-models/silero_vad.onnx" &
  curl -fsSL --retry 4 -o "$T/m.tar.bz2" "$U/asr-models/$M.tar.bz2" &
  for p in $(jobs -p); do wait "$p"; done
  tar xjf "$T/m.tar.bz2" --no-same-owner -C "$T" "$M/encoder.int8.onnx" "$M/decoder.int8.onnx" "$M/tokens.txt"
  mv "$T/$M/encoder.int8.onnx" moteur/assets/moteur/encodeur.onnx
  mv "$T/$M/decoder.int8.onnx" moteur/assets/moteur/decodeur.onnx
  mv "$T/$M/tokens.txt" moteur/assets/moteur/mots.txt
  verifier || { echo "Un fichier du moteur ne correspond pas à celui attendu." >&2; exit 1; }
fi
echo "Moteur d'écoute prêt."
