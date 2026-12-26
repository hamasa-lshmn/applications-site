#!/bin/sh
set -e
mkdir -p out
cp index.html style.css fonts.css robots.txt favicon.svg og.png *.woff2 out/

# Each app is served from the newest GitHub release that carries the arm64
# phone build, so the button always hands over what exists today. The output
# name stays fixed.
latest_asset() {
  repo="$1"; pattern="$2"; fallback="$3"
  url=$(curl -fsSL "https://api.github.com/repos/hamasa-lshmn/$repo/releases" \
        | tr ',' '\n' | grep -o "https://github.com/[^\"]*$pattern" | head -1)
  if [ -z "$url" ]; then url="$fallback"; fi
  echo "$url"
}

AWTAR=$(latest_asset awtar 'awtar-arm64-release\.apk' \
  'https://github.com/hamasa-lshmn/awtar/releases/download/latest/awtar-arm64-release.apk')
HIKAYAT=$(latest_asset hikayat 'hikayat-[^"]*-arm64\.apk' \
  'https://github.com/hamasa-lshmn/hikayat/releases/download/v0.1.0/hikayat-0.1.0-arm64.apk')
MASADER=$(latest_asset masader 'masader-arm64\.apk' \
  'https://github.com/hamasa-lshmn/masader/releases/download/v0.3.0/masader-arm64.apk')

echo "awtar:   $AWTAR"
echo "hikayat: $HIKAYAT"
echo "masader: $MASADER"

curl -fsSL -o out/awtar-android.apk   "$AWTAR"
curl -fsSL -o out/hikayat-android.apk "$HIKAYAT"
curl -fsSL -o out/masader-android.apk "$MASADER"

ls -l out/*.apk
