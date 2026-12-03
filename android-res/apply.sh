#!/usr/bin/env bash
# Applies Scribe's icons, signing and version number to the Android project that `npx cap add android` generates.
# Scribe needs no extra permissions: the ML Kit document scanner runs in Google Play services and handles the camera itself.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
app="$here/../android/app/src/main"
# Remove Capacitor's default launcher icons and splash images (the Capacitor logo), then copy Scribe's in.
find "$app/res" -path '*mipmap-*' -name 'ic_launcher*' -delete || true
find "$app/res" -name 'splash.png' -delete || true
cp -r "$here/res/." "$app/res/"

gradle="$here/../android/app/build.gradle"
# Sign every build with the same key (kept in this repo) so a new version installs over the old one.
if [ ! -f "$here/debug.keystore" ]; then
  keytool -genkeypair -v -keystore "$here/debug.keystore" -storepass android -alias androiddebugkey -keypass android \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Scribe,O=Ayokunle Oriolowo,C=NG" >/dev/null 2>&1
  echo "Created android-res/debug.keystore. Commit it, or updates won't install over earlier builds."
fi
if ! grep -q "scribe-signing" "$gradle"; then
  cat >> "$gradle" <<'GRADLE'

// scribe-signing: fixed key so updates install over the previous version
android {
    signingConfigs {
        debug {
            storeFile file("../../android-res/debug.keystore")
            storePassword "android"
            keyAlias "androiddebugkey"
            keyPassword "android"
        }
    }
    buildTypes {
        debug { signingConfig signingConfigs.debug }
    }
}
GRADLE
fi
# Each build gets a higher version (the GitHub run number), so Android treats it as an update.
if [ -n "${GITHUB_RUN_NUMBER:-}" ]; then
  sed -i -E "s/versionCode [0-9]+/versionCode ${GITHUB_RUN_NUMBER}/; s/versionName \"[^\"]*\"/versionName \"2.${GITHUB_RUN_NUMBER}\"/" "$gradle"
fi
grep -nE "versionCode|versionName|storeFile" "$gradle"
