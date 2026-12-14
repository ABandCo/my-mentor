#!/bin/bash
# Usage: resign.sh <in.apk> <out.apk> [current|v3]
# current = how the normal build is finished (16 KB aligned, v1+v2). v3 = plain 4-byte alignment, v1+v2+v3.
set -euo pipefail
IN="$1"; OUT="$2"; MODE="${3:-current}"
BT="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)"
TMP=$(mktemp -d)
if [ "$MODE" = current ]; then
  "$BT/zipalign" -P 16 -f 4 "$IN" "$TMP/a.apk"; V3=false; MIN=21
else
  "$BT/zipalign" -f 4 "$IN" "$TMP/a.apk"; V3=true; MIN=24
fi
"$BT/apksigner" sign --ks "$MM_KEYSTORE" --ks-pass env:MM_KEYSTORE_PASSWORD --ks-key-alias "$MM_KEY_ALIAS" --key-pass env:MM_KEYSTORE_PASSWORD \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled "$V3" --min-sdk-version "$MIN" --out "$OUT" "$TMP/a.apk"
"$BT/apksigner" verify --verbose "$OUT" | head -6
ls -l "$OUT"
