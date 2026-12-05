#!/usr/bin/env bash
# Puts the m0xplaylitz icon into the generated Android project (used by both workflows).
# 1) removes Capacitor's default blue "X" icon files, 2) copies android-plugin/res (icons + splash),
# 3) if the committed icons are missing, builds them from icons/icon-1024.png, 4) fails loudly if anything is wrong.
set -euo pipefail
RES="${1:-android/app/src/main/res}"

find "$RES" -name 'ic_launcher*' -delete
if [ -d android-plugin/res ]; then cp -r android-plugin/res/. "$RES/"; fi

if [ ! -f "$RES/mipmap-xxxhdpi/ic_launcher_foreground.png" ] || [ ! -f "$RES/mipmap-anydpi-v26/ic_launcher.xml" ]; then
  echo "Committed icons not found - generating them from icons/"
  command -v convert >/dev/null 2>&1 || { sudo apt-get update -qq && sudo apt-get install -y -qq imagemagick; }
  SRC=icons/icon-1024.png; [ -f "$SRC" ] || SRC=icons/icon-512.png
  gen() { # density, legacy size, adaptive foreground size
    mkdir -p "$RES/mipmap-$1"
    convert "$SRC" -resize "${2}x${2}" "$RES/mipmap-$1/ic_launcher.png"
    cp "$RES/mipmap-$1/ic_launcher.png" "$RES/mipmap-$1/ic_launcher_round.png"
    convert -size "${3}x${3}" xc:none \( "$SRC" -resize "$((3 * 66 / 100))x$((3 * 66 / 100))" \) -gravity center -composite "$RES/mipmap-$1/ic_launcher_foreground.png"
  }
  gen mdpi 48 108; gen hdpi 72 162; gen xhdpi 96 216; gen xxhdpi 144 324; gen xxxhdpi 192 432
  mkdir -p "$RES/mipmap-anydpi-v26" "$RES/values"
  cat > "$RES/mipmap-anydpi-v26/ic_launcher.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
XML
  cp "$RES/mipmap-anydpi-v26/ic_launcher.xml" "$RES/mipmap-anydpi-v26/ic_launcher_round.xml"
  cat > "$RES/values/ic_launcher_background.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0B0C0F</color>
</resources>
XML
fi

# checks
test -f "$RES/mipmap-xxxhdpi/ic_launcher.png"
test -f "$RES/mipmap-xxxhdpi/ic_launcher_foreground.png"
test -f "$RES/mipmap-anydpi-v26/ic_launcher.xml"
test -f "$RES/values/ic_launcher_background.xml"
if find "$RES" -name 'ic_launcher_foreground.xml' -o -path '*drawable*' -name 'ic_launcher_background.xml' | grep -q .; then
  echo "Leftover default icon files found"; exit 1
fi
echo "m0xplaylitz icons installed:"; ls "$RES"/mipmap-xxxhdpi
