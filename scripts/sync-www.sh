#!/usr/bin/env bash
# Keeps www/ (Android bundle) identical to the root web files.
set -e
cd "$(dirname "$0")/.."
mkdir -p www
cp index.html app.js v18.js v19.js v20.js v21.js v215.js styles.css v18.css v19.css v20.css v21.css v215.css manifest.webmanifest www/
rm -rf www/icons && cp -r icons www/icons
echo "www/ synced"
