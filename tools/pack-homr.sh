#!/bin/sh
# Packt den unveränderten homr-Quellcode (AGPL-3.0 mit App-Ausnahme) für den Browser.
# Aufruf: tools/pack-homr.sh <pfad-zum-homr-repo>
set -e
OUT="$(cd "$(dirname "$0")/.." && pwd)/app/omr/homr-src.zip"
rm -f "$OUT"
cd "$1" && zip -qr "$OUT" homr LICENSE LICENSE_EXCEPTION.md LICENSE_WEIGHTS.md -x '*.onnx' '*__pycache__*'
