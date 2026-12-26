#!/bin/sh
set -e
mkdir -p out
cp index.html style.css fonts.css robots.txt favicon.svg og.png *.woff2 out/
cp -r icons out/

# The three APK routes are resolved per request by api/download.js, which asks
# for the newest release that carries a phone build. Nothing is copied here, so
# publishing a release goes live without a redeploy.
ls -l out
