#!/usr/bin/env bash
# Build the AquaHaven Android app (APK) without Gradle.
# Needs: JDK 17, Android SDK build-tools + platform 34.
#   ANDROID_HOME=/path/to/android-sdk JAVA_HOME=/path/to/jdk ./android/build.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HERE="$ROOT/android"
OUT="$ROOT/downloads/AquaHaven.apk"
WEBZIP="$ROOT/downloads/aquahaven-web.zip"

: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK folder}"
: "${JAVA_HOME:?Set JAVA_HOME to the JDK folder}"
BT="$ANDROID_HOME/build-tools/34.0.0"
JAR="$ANDROID_HOME/platforms/android-34/android.jar"
export PATH="$JAVA_HOME/bin:$PATH"

BUILD="$HERE/build"
rm -rf "$BUILD"
mkdir -p "$BUILD/assets/www" "$BUILD/compiled" "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" "$BUILD/apk" "$(dirname "$OUT")"

# 1. Web assets (the game itself).
cd "$ROOT"
cp play.html manifest.webmanifest data.js scene.js game.js audio.js styles.css "$BUILD/assets/www/"
cp -r vendor icons assets "$BUILD/assets/www/"
find "$BUILD/assets/www" -name '*.map' -delete
# Web update package for in-app updates (same files the app bundles).
rm -f "$WEBZIP"
(cd "$BUILD/assets/www" && zip -q -r -X "$WEBZIP" .)
ls -la "$WEBZIP"

# 2. Compile resources.
"$BT/aapt2" compile --dir "$HERE/res" -o "$BUILD/compiled/res.zip"
"$BT/aapt2" link \
  -o "$BUILD/apk/base.apk" \
  -I "$JAR" \
  --manifest "$HERE/AndroidManifest.xml" \
  "$BUILD/compiled/res.zip" \
  --java "$BUILD/gen" \
  -A "$BUILD/assets" \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  --version-code 13 \
  --version-name 1.3.0 \
  --no-version-vectors

# 3. Compile Java and make the dex file.
javac --release 11 -Xlint:-options -cp "$JAR" -d "$BUILD/classes" \
  $(find "$HERE/java" "$BUILD/gen" -name '*.java')
"$BT/d8" --release --lib "$JAR" --output "$BUILD/dex" $(find "$BUILD/classes" -name '*.class')

# 4. Put the dex into the APK, align, and sign.
cp "$BUILD/apk/base.apk" "$BUILD/apk/unsigned.apk"
(cd "$BUILD/dex" && zip -q -j "$BUILD/apk/unsigned.apk" classes.dex)
"$BT/zipalign" -f 4 "$BUILD/apk/unsigned.apk" "$BUILD/apk/aligned.apk"
KS="$HERE/aquahaven.keystore"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -alias aquahaven -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass aquahaven -keypass aquahaven \
    -dname "CN=AquaHaven, O=AquaHaven, C=US"
fi
"$BT/apksigner" sign --ks "$KS" --ks-key-alias aquahaven \
  --ks-pass pass:aquahaven --key-pass pass:aquahaven \
  --out "$OUT" "$BUILD/apk/aligned.apk"
"$BT/apksigner" verify --print-certs "$OUT"
ls -la "$OUT"
