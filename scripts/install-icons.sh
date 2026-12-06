#!/usr/bin/env bash
# Installs the m0xplaylitz icon into the generated Android project (used by both workflows).
# The icon is built from icons/*.png under its OWN resource name (m0x_launcher) and the manifest is pointed at it,
# so Capacitor's default blue "X" icon can never win. The build fails loudly if anything is missing.
set -euo pipefail
RES="${1:-android/app/src/main/res}"
MANIFEST="${2:-$RES/../AndroidManifest.xml}"

[ -d android-plugin/res ] && cp -r android-plugin/res/. "$RES/"          # splash etc.
for f in icons/icon-1024.png icons/icon-fg-1024.png icons/icon-bg-1024.png; do
  [ -f "$f" ] || { echo "::error::$f is missing - upload the icons/ folder"; exit 1; }
done
command -v convert >/dev/null 2>&1 || { sudo apt-get update -qq && sudo apt-get install -y -qq imagemagick; }

gen() { # density  legacy-size  adaptive-layer-size
  local d="$RES/mipmap-$1"; mkdir -p "$d"
  convert icons/icon-1024.png -resize "${2}x${2}" "$d/m0x_launcher.png"
  convert "$d/m0x_launcher.png" -alpha set \( -size "${2}x${2}" xc:none -fill white -draw "circle $((${2} / 2)),$((${2} / 2)) $((${2} / 2)),0" \) -compose DstIn -composite "PNG32:$d/m0x_launcher_round.png"
  convert icons/icon-fg-1024.png -resize "${3}x${3}" "$d/m0x_launcher_foreground.png"
  convert icons/icon-bg-1024.png -resize "${3}x${3}" "$d/m0x_launcher_background.png"
}
gen mdpi 48 108; gen hdpi 72 162; gen xhdpi 96 216; gen xxhdpi 144 324; gen xxxhdpi 192 432

mkdir -p "$RES/mipmap-anydpi-v26"
for n in m0x_launcher m0x_launcher_round; do
cat > "$RES/mipmap-anydpi-v26/$n.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/m0x_launcher_background"/>
    <foreground android:drawable="@mipmap/m0x_launcher_foreground"/>
</adaptive-icon>
XML
done

# point the app at it
sed -i 's#@mipmap/ic_launcher_round#@mipmap/m0x_launcher_round#g; s#@mipmap/ic_launcher"#@mipmap/m0x_launcher"#g' "$MANIFEST"
if ! grep -q '@mipmap/m0x_launcher"' "$MANIFEST"; then
  sed -i '0,/<application/s##<application android:icon="@mipmap/m0x_launcher" android:roundIcon="@mipmap/m0x_launcher_round"#' "$MANIFEST"
fi

# checks
grep -q '@mipmap/m0x_launcher"' "$MANIFEST" || { echo "::error::manifest does not use the m0xplaylitz icon"; exit 1; }
test -f "$RES/mipmap-xxxhdpi/m0x_launcher.png"
test -f "$RES/mipmap-xxxhdpi/m0x_launcher_foreground.png"
test -f "$RES/mipmap-anydpi-v26/m0x_launcher.xml"
echo "m0xplaylitz icon installed:"; grep -o 'android:\(icon\|roundIcon\)="[^"]*"' "$MANIFEST"; ls "$RES"/mipmap-xxxhdpi | grep m0x
