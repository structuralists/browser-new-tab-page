# browser-new-tab-page

A new tab page with an Unsplash photo, the time and date, and your bookmarks. Nothing else.

It has no dependencies, no server and no tracking. The only site it contacts is Unsplash.

## Install

### Chrome, Edge, Brave and other Chromium browsers

1. Download the `chrome` zip from the [latest release](https://github.com/structuralists/browser-new-tab-page/releases/latest).
2. Unzip it somewhere permanent. The browser loads the extension from that folder each time.
3. Open `chrome://extensions` and turn on **Developer mode**.
4. Choose **Load unpacked** and pick the unzipped folder.
5. Open a new tab. If Chrome asks whether to keep the new page, keep it.

### Firefox (140 or later)

1. Download the `firefox` zip from the [latest release](https://github.com/structuralists/browser-new-tab-page/releases/latest) and unzip it.
2. Open `about:debugging#/runtime/this-firefox` and choose **Load Temporary Add-on**.
3. Pick `manifest.json` in the unzipped folder.

Firefox removes it when you restart, because Mozilla hasn't signed it. To keep it, you can
[sign it yourself](DEV.md#sign-it-for-firefox) for free.

## Photos

Photos work right away, with nothing to set up. Pick a theme or search for your own in settings
(bottom right).

## Bookmarks

The pill at the top shows your bookmarks bar. You can choose another folder, or hide it, in settings.
Bookmarks that don't fit go in the » menu. Bookmarklets are left out because browsers don't let them
run on this page.

Chrome shows each site's real icon. Firefox doesn't give extensions access to icons, so you see the
site's first letter there. Fetching icons from an outside service would tell it which sites you bookmark.

## Development

To build it yourself, change it or release a new version, see [DEV.md](DEV.md).

The clock font is [Albert Sans](https://fonts.google.com/specimen/Albert+Sans), under the SIL Open Font License.
