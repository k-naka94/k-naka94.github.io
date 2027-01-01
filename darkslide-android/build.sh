#!/bin/bash
# Builds Darkslide for Android. It has no dependencies, so it needs only a JDK and Android's own tools.
#   ./build.sh                    an unsigned app, out/Darkslide-unsigned.apk
#   KEY=/path/key.p12 KEY_PASSWORD_FILE=/path/password ./build.sh     the same, signed
# RES_JAR, if set, is another android.jar for the resources: an old aapt2 cannot read the newest one. ANDROID_JAR is the platform to build against (Android 16, API 36). With an Android SDK in ANDROID_HOME everything is found by itself.
set -euo pipefail
cd "$(dirname "$0")"
if [ -n "${ANDROID_HOME:-}" ]; then
  T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); PATH="$T:$PATH"
  : "${ANDROID_JAR:=$ANDROID_HOME/platforms/android-36/android.jar}"
fi
: "${ANDROID_JAR:?Set ANDROID_HOME, or ANDROID_JAR to an android.jar for API 36}"
rm -rf out/work; mkdir -p out/work/{gen,classes,dex}
aapt2 compile --dir res -o out/work/res.zip
aapt2 link -I "${RES_JAR:-$ANDROID_JAR}" --manifest AndroidManifest.xml --java out/work/gen -o out/work/app.apk out/work/res.zip
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$ANDROID_JAR" -d out/work/classes $(find src out/work/gen -name '*.java')
if command -v d8 >/dev/null; then d8 --release --min-api 29 --lib "$ANDROID_JAR" --output out/work/dex $(find out/work/classes -name '*.class')
else dalvik-exchange --dex --min-sdk-version=29 --output=out/work/dex/classes.dex out/work/classes; fi
touch -d '2027-01-01 00:00:00 UTC' out/work/dex/classes.dex
(cd out/work/dex && zip -q -X ../app.apk classes.dex)
zipalign -f 4 out/work/app.apk out/Darkslide-unsigned.apk
if [ -n "${KEY:-}" ]; then
  apksigner sign --ks "$KEY" --ks-pass "file:$KEY_PASSWORD_FILE" --min-sdk-version 29 --out out/Darkslide.apk out/Darkslide-unsigned.apk
  rm -f out/Darkslide.apk.idsig
fi
ls -l out/*.apk
