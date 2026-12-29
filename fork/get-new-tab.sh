#!/bin/bash
# Puts the built new tab page in an empty folder, for build.mjs.
#
#   fork/get-new-tab.sh <folder>
#
# With UNSPLASH_ACCESS_KEY set, it builds the page from src/. Without it, it downloads the
# released page, which has the Unsplash key built in.
set -euo pipefail
mkdir -p "$1"
to=$(cd "$1" && pwd)
cd "$(dirname "$0")/.."

if [ -n "${UNSPLASH_ACCESS_KEY:-}" ]; then
  npm run build
  cp -R dist/firefox/. "$to"
else
  echo "Downloading the new tab page"
  # GitHub sends /latest on to /tag/v1.2.3. Its API would tell us too, but limits how often we ask.
  releases=https://github.com/structuralists/browser-new-tab-page/releases
  tag=$(curl -fsSL --retry 3 -o /dev/null -w '%{url_effective}' "$releases/latest")
  tag=${tag##*/}
  curl -fsSL --retry 3 -o "$to/page.zip" \
    "$releases/download/$tag/browser-new-tab-page-firefox-${tag#v}.zip"
  unzip -q "$to/page.zip" -d "$to"
  rm "$to/page.zip"
fi
