#!/usr/bin/env bash
# Keeps www/ (Android bundle) identical to the root web files.
set -e
cd "$(dirname "$0")/.."
mkdir -p www
cp index.html coverart.js app.js v18.js v19.js v20.js core.js v21.js v215.js v230.js v232.js v233.js v236.js v237.js v238.js v239.js v240.js v241.js styles.css v18.css v19.css v20.css v21.css manifest.webmanifest www/
rm -rf www/icons www/fonts && cp -r icons www/icons && cp -r fonts www/fonts
echo "www/ synced"
