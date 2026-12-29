#!/bin/bash
# Builds the browser on this Mac and puts it in Applications.
#
#   fork/install-mac.sh
#
# Run it again to update. Your profile (bookmarks, passwords, history) is kept outside the
# app, so replacing the app doesn't touch it.
set -euo pipefail
cd "$(dirname "$0")/.."

for tool in node git; do
  command -v "$tool" >/dev/null || { echo "Install $tool first, then run this again." >&2; exit 1; }
done
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 2) ? 0 : 1)' ||
  { echo "This needs Node 22.2 or later. You have $(node --version)." >&2; exit 1; }

setting() { node -p "require('./fork/fork.json').$1"; }
name=$(setting name)
id=$(setting id)
version=$(setting firefox)
folder=${INSTALL_TO:-/Applications}
app="$folder/$name.app"

app_id() { /usr/libexec/PlistBuddy -c "Print CFBundleIdentifier" "$1/Contents/Info.plist"; }
if [ -e "$app" ] && [ "$(app_id "$app")" != "$id" ]; then
  echo "$app is a different app. Change the name in fork/fork.json." >&2
  exit 1
fi
if pgrep -qf "$app/Contents/MacOS/"; then
  echo "Quit $name, then run this again." >&2
  exit 1
fi

work=$(mktemp -d)
cleanup() {
  [ -d "$work/firefox" ] && hdiutil detach -quiet "$work/firefox" || true
  rm -rf "$work"
}
trap cleanup EXIT

echo "Downloading Firefox $version from Mozilla"
curl -fL --retry 3 --progress-bar -o "$work/firefox.dmg" \
  "https://archive.mozilla.org/pub/firefox/releases/$version/mac/en-US/Firefox%20$version.dmg"
mkdir "$work/firefox"
hdiutil attach -quiet -nobrowse -readonly -mountpoint "$work/firefox" "$work/firefox.dmg"

# Check that Mozilla signed it (43AQ936H96 is their Apple team) before changing anything.
codesign --verify --deep --strict \
  -R='anchor apple generic and certificate leaf[subject.OU] = "43AQ936H96"' "$work/firefox/Firefox.app"

fork/get-new-tab.sh "$work/new-tab"
node fork/build.mjs --from "$work/firefox/Firefox.app" --to "$work/$name.app" --new-tab "$work/new-tab"
codesign --verify --deep "$work/$name.app"

mkdir -p "$folder"
rm -rf "$app"
mv "$work/$name.app" "$app"
echo "Installed $app"
