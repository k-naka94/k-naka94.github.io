#!/bin/bash
# Builds the Android app and signs it, for .github/workflows/android.yml. Nobody runs this by hand.
# KEY is the signing key as base64 text and KEY_PASSWORD is its password. Both live in the repository's secrets, never in a file here.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${KEY:?Add the ANDROID_KEY secret first}" "${KEY_PASSWORD:?Add the ANDROID_KEY_PASSWORD secret first}"
CERT="${CERT:-bff69210680548b82d5dbf7f713d3b275164f45e21e973467f2f597e9846d70c}" # the key 1.0 and 1.1 were signed with. Phones refuse an update signed by any other
version=$(sed -n "s/^const VERSION = '\([0-9.]*\)'.*/\1/p" ../src/good-lies-app/core.js)
grep -q "versionName \"$version\"" android/app/build.gradle || { echo "The app says $version and build.gradle doesn't."; exit 1; }

tmp=$(mktemp -d); props=android/keystore.properties; trap 'rm -rf "$tmp" "$props"' EXIT; umask 077
printf '%s' "$KEY" | base64 -di > "$tmp/key"
name=$(keytool -list -v -keystore "$tmp/key" -storepass:env KEY_PASSWORD 2>/dev/null | sed -n 's/^Alias name: //p' | head -1 || true)
[ -n "$name" ] || { echo "The key didn't open. Check that ANDROID_KEY was pasted whole, and that ANDROID_KEY_PASSWORD is only the password, without the note in brackets after it."; exit 1; }
safe=${KEY_PASSWORD//\\/\\\\}
printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=%s\nkeyPassword=%s\n' "$tmp/key" "$safe" "$name" "$safe" > "$props"

npm ci --no-fund --no-audit --loglevel=error
node prepare.mjs
npx cap sync android
(cd android && ./gradlew :app:assembleRelease --console=plain -q)

apk=android/app/build/outputs/apk/release/app-release.apk
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
"$tools/apksigner" verify --print-certs "$apk" | grep -qi "SHA-256 digest: $CERT" || { echo "This isn't the key the released app was signed with, so phones would refuse the update. Nothing was released."; exit 1; }
"$tools/aapt2" dump badging "$apk" | sed -n 1p | grep -q "versionName='$version'"
for f in index.html native.js core.js typical.js places.js play.js map.js courses.json heights.json; do unzip -l "$apk" "assets/public/$f" >/dev/null || { echo "$f is missing from the app."; exit 1; }; done
mkdir -p out && cp "$apk" "out/Good.Lies.$version.apk"
[ -z "${GITHUB_OUTPUT:-}" ] || echo "version=$version" >> "$GITHUB_OUTPUT"
echo "Good Lies $version is built and signed."
