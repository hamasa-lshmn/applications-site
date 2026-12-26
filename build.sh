#!/bin/sh
set -e
mkdir -p out
cp index.html style.css fonts.css robots.txt favicon.svg og.png *.woff2 out/
curl -fsSL -o out/awtar-android.apk https://github.com/hamasa-lshmn/awtar/releases/download/latest/awtar-arm64-release.apk
curl -fsSL -o out/hikayat-android.apk https://github.com/hamasa-lshmn/hikayat/releases/download/v0.1.0/hikayat-0.1.0-arm64.apk
curl -fsSL -o out/masader-android.apk https://github.com/hamasa-lshmn/masader/releases/download/v0.1.0/masader-arm64.apk
