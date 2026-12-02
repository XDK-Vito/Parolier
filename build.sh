#!/usr/bin/env bash
# Construit dist/Parolier.apk sans Gradle ni Android Studio.
#
# Outils nécessaires (Ubuntu/Debian) :
#   sudo apt-get install android-sdk-platform-23 aapt dalvik-exchange zipalign apksigner zip openjdk-17-jdk
#
# La clé de signature (app/parolier.keystore) doit rester la même d'une version
# à l'autre : c'est ce qui permet d'installer une mise à jour par-dessus
# l'ancienne sans perdre ses textes.
set -euo pipefail
cd "$(dirname "$0")"

VERSION_CODE=4
VERSION_NAME="1.3"
MIN_SDK=23
TARGET_SDK=34

ANDROID_JAR="${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
KEYSTORE="${KEYSTORE:-app/parolier.keystore}"
KS_PASS="${KS_PASS:-parolier}"
DX="$(command -v dalvik-exchange || command -v dx)"

if [ ! -f "$KEYSTORE" ]; then
  echo "⚠ Clé $KEYSTORE absente : création d'une clé locale."
  echo "  L'APK obtenue ne pourra pas mettre à jour une installation signée avec une autre clé."
  keytool -genkeypair -keystore "$KEYSTORE" -storetype PKCS12 -alias parolier -keyalg RSA -keysize 2048 \
    -validity 36500 -storepass "$KS_PASS" -keypass "$KS_PASS" -dname "CN=Parolier local" >/dev/null
fi

B=build
rm -rf "$B"
mkdir -p "$B/compiled" "$B/gen" "$B/classes" "$B/dex" dist

echo "▸ Ressources"
aapt2 compile --dir app/res -o "$B/compiled/res.zip"
aapt2 link -o "$B/base.apk" \
  -I "$ANDROID_JAR" \
  --manifest app/AndroidManifest.xml \
  --java "$B/gen" \
  --min-sdk-version "$MIN_SDK" --target-sdk-version "$TARGET_SDK" \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  -A app/assets \
  "$B/compiled/res.zip"

echo "▸ Java"
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -nowarn \
  -bootclasspath "$ANDROID_JAR" -d "$B/classes" \
  $(find app/src "$B/gen" -name '*.java')

echo "▸ Dex"
"$DX" --dex --min-sdk-version="$MIN_SDK" --output="$B/dex/classes.dex" "$B/classes"
(cd "$B/dex" && zip -q -X ../base.apk classes.dex)

echo "▸ Alignement et signature"
zipalign -f -p 4 "$B/base.apk" "$B/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --min-sdk-version "$MIN_SDK" --out dist/Parolier.apk "$B/aligned.apk"
apksigner verify dist/Parolier.apk
rm -f dist/Parolier.apk.idsig

echo "✔ dist/Parolier.apk ($(du -h dist/Parolier.apk | cut -f1))"
