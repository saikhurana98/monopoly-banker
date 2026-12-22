#!/bin/bash
# Requires JDK 17, Android platform 35 and build tools 35 on PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_JAR:?Provide the full path to platform 35 android.jar}"
: "${BANKER_KEYSTORE:?Provide the full path to a signing keystore}"
: "${BANKER_PASS:?Provide the signing keystore password}"
out="${1:?Provide an absolute APK output path}"
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
mkdir -p "$build"/{res/drawable-nodpi,web,classes,dex}
cp assets/banker-512.png "$build/res/drawable-nodpi/banker.png"
cp -R index.html manifest.webmanifest app.js style.css assets "$build/web/"
aapt2 compile --dir "$build/res" -o "$build/res.zip"
aapt2 link -0 wav -o "$build/base.apk" -I "$ANDROID_JAR" --manifest android/AndroidManifest.xml -A "$build/web" "$build/res.zip"
javac --release 11 -cp "$ANDROID_JAR" -d "$build/classes" android/Banker.java
jar cf "$build/app.jar" -C "$build/classes" .
d8 --lib "$ANDROID_JAR" --min-api 26 --output "$build/dex" "$build/app.jar"
(cd "$build/dex" && zip -q "$build/base.apk" classes.dex)
zipalign -f 4 "$build/base.apk" "$build/aligned.apk"
apksigner sign --ks "$BANKER_KEYSTORE" --ks-pass env:BANKER_PASS --out "$out" "$build/aligned.apk"
apksigner verify --verbose "$out"
