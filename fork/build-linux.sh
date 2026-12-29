#!/bin/bash
# Builds the browser for Linux as an AppImage: one file you download and run.
#
#   fork/build-linux.sh <file.AppImage> [unpacked Firefox folder]
#
# Without a Firefox folder it downloads Firefox from Mozilla. For 64-bit Intel and AMD.
set -euo pipefail
out=$(realpath -m "$1")
firefox=${2:+$(realpath "$2")}
cd "$(dirname "$0")/.."

for tool in node git curl unzip tar xz mksquashfs; do
  command -v "$tool" >/dev/null || { echo "Install $tool first, then run this again." >&2; exit 1; }
done
setting() { node -p "require('./fork/fork.json').$1"; }
name=$(setting name)
id=$(setting id)
version=$(setting firefox)

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

if [ -z "$firefox" ]; then
  echo "Downloading Firefox $version from Mozilla"
  curl -fL --retry 3 --no-progress-meter -o "$work/firefox.tar.xz" \
    "https://archive.mozilla.org/pub/firefox/releases/$version/linux-x86_64/en-US/firefox-$version.tar.xz"
  tar -xf "$work/firefox.tar.xz" -C "$work"
  firefox="$work/firefox"
fi

# The part of an AppImage that opens the rest of the file. It's a fixed version, so check it.
curl -fsSL --retry 3 -o "$work/runtime" \
  https://github.com/AppImage/type2-runtime/releases/download/20251108/runtime-x86_64
echo "2fca8b443c92510f1483a883f60061ad09b46b978b2631c807cd873a47ec260d  $work/runtime" | sha256sum --check --quiet

fork/get-new-tab.sh "$work/new-tab"
image="$work/image"
mkdir "$image"
node fork/build.mjs --from "$firefox" --to "$image/app" --new-tab "$work/new-tab"

cat > "$image/AppRun" <<'RUN'
#!/bin/sh
here=$(dirname "$(readlink -f "$0")")
# The app appears in a different folder each time it starts. These keep that from making a
# new profile every time, and make "default browser" point at the downloaded file.
export MOZ_LEGACY_PROFILES=1
[ -z "$APPIMAGE" ] || export MOZ_APP_LAUNCHER="$APPIMAGE"
exec "$here/app/firefox" -app "$here/app/browser/application.ini" "$@"
RUN
chmod +x "$image/AppRun"

cat > "$image/$id.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=$name
Comment=Browse the web
Exec=AppRun %u
Icon=$id
StartupWMClass=$id
Categories=Network;WebBrowser;
MimeType=text/html;application/xhtml+xml;x-scheme-handler/http;x-scheme-handler/https;
DESKTOP
cp fork/icon/512.png "$image/$id.png"
ln -s "$id.png" "$image/.DirIcon"

mksquashfs "$image" "$work/files" -root-owned -noappend -comp zstd -Xcompression-level 19 -b 1M -quiet -no-progress
mkdir -p "$(dirname "$out")"
cat "$work/runtime" "$work/files" > "$out"
chmod +x "$out"
echo "Built $out ($(du -h "$out" | cut -f1))"
