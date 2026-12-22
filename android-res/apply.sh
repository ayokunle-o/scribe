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
# Signing. The key never lives in this repo: the build gets it from two GitHub secrets (ANDROID_KEYSTORE_BASE64 and
# ANDROID_KEYSTORE_PASSWORD). Every published build uses that same key, so a new version installs over the old one.
# Without the secrets (a fork, or a local build) Gradle signs with its own throwaway debug key.
if [ -n "${ANDROID_KEYSTORE_BASE64:-}" ]; then
  : "${ANDROID_KEYSTORE_PASSWORD:?ANDROID_KEYSTORE_PASSWORD is missing}"
  # A secret pasted with a trailing line break is still the right password.
  ANDROID_KEYSTORE_PASSWORD="$(printf '%s' "$ANDROID_KEYSTORE_PASSWORD" | tr -d '[:space:]')"
  export ANDROID_KEYSTORE_PASSWORD
  store="$here/../android/app/scribe.keystore"
  printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 -d > "$store"
  if ! check="$(keytool -list -keystore "$store" -storepass:env ANDROID_KEYSTORE_PASSWORD -alias scribe 2>&1)"; then
    echo "The signing key did not open. Check the two ANDROID_KEYSTORE secrets." >&2
    echo "$check" >&2
    exit 1
  fi
  if ! grep -q "scribe-signing" "$gradle"; then
    cat >> "$gradle" <<'GRADLE'

// scribe-signing: the private key and its password come from the environment
android {
    signingConfigs {
        debug {
            storeFile file("scribe.keystore")
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")?.trim()
            keyAlias "scribe"
            keyPassword System.getenv("ANDROID_KEYSTORE_PASSWORD")?.trim()
        }
    }
    buildTypes {
        debug { signingConfig signingConfigs.debug }
    }
}
GRADLE
  fi
fi
# Each build gets a higher version (the GitHub run number), so Android treats it as an update.
if [ -n "${GITHUB_RUN_NUMBER:-}" ]; then
  sed -i -E "s/versionCode [0-9]+/versionCode ${GITHUB_RUN_NUMBER}/; s/versionName \"[^\"]*\"/versionName \"2.${GITHUB_RUN_NUMBER}\"/" "$gradle"
fi
grep -nE "versionCode|versionName|storeFile" "$gradle"
