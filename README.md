# browser-new-tab-page

A new tab page with an Unsplash photo, the time and date, and your bookmarks. Nothing else.

It has no dependencies, no server and no tracking. The only site it contacts is Unsplash.

## Install

If you're starting from the repository, build it first. You need Node 22 or later.

```bash
npm run build
```

### Chrome, Edge, Brave and other Chromium browsers

1. Put this folder somewhere permanent. The browser loads the extension from it each time.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the `dist/chrome` folder.
4. Open a new tab. If Chrome asks whether to keep the new page, keep it.

### Firefox (140 or later)

To try it, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and pick
`dist/firefox/manifest.json`. Firefox removes it when you restart.

To keep it, Mozilla has to sign it, which is free. Get API credentials from
[addons.mozilla.org](https://addons.mozilla.org/developers/addon/api/key/), then run:

```bash
npx web-ext sign --channel=unlisted -s dist/firefox --api-key=YOUR_KEY --api-secret=YOUR_SECRET
```

## Get more photos

You start with a small set of photos. For an endless supply, use a free Unsplash key:

1. Sign in at [unsplash.com/oauth/applications](https://unsplash.com/oauth/applications) and create an application.
2. Copy its **Access Key**. You don't need the Secret Key.
3. On the new tab page, open settings (bottom right) and paste it in.

You can then pick a theme or search for your own. The key is stored only in your browser. Photos are
fetched 30 at a time, so normal use stays well inside the free limit.

## Bookmarks

The pill at the top shows your bookmarks bar. You can choose another folder, or hide it, in settings.
Bookmarks that don't fit go in the » menu. Bookmarklets are left out because browsers don't let them
run on this page.

Chrome shows each site's real icon. Firefox doesn't give extensions access to icons, so you see the
site's first letter there. Fetching icons from an outside service would tell it which sites you bookmark.

## Change it

Edit the files in `src/`, then build again and reload the extension.

```bash
npm run build
```

```bash
npm test
```

## Release a new version

1. Raise `version` in `package.json` on `main`.
2. On GitHub, open **Actions**, pick **Release**, and press **Run workflow**.

It runs the tests, builds both zips, and publishes a release tagged with that version. If the version
has already been released, it stops without changing anything.

The clock font is [Albert Sans](https://fonts.google.com/specimen/Albert+Sans), under the SIL Open Font License.
