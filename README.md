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

## Photos

Released versions come with an Unsplash key, so there's nothing to set up. Pick a theme or search for
your own in settings (bottom right).

If you build it yourself there's no key, and you see a small starter set. Create an application at
[unsplash.com/oauth/applications](https://unsplash.com/oauth/applications), copy its **Access Key** (not
the Secret Key), and either paste it into settings or build it in:

```bash
UNSPLASH_ACCESS_KEY=your_access_key npm run build
```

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

The first time, add your Unsplash access key as a repository secret named `UNSPLASH_ACCESS_KEY`, under
**Settings > Secrets and variables > Actions**. Anyone who downloads a release can read the key inside it,
and everyone who uses that release shares its hourly limit. New Unsplash applications start at 50
requests an hour. You can apply to Unsplash for a higher limit.

1. Raise `version` in `package.json` on `main`.
2. On GitHub, open **Actions**, pick **Release**, and press **Run workflow**.

It runs the tests, builds both zips, and publishes a release tagged with that version. If the version
has already been released, it stops without changing anything.

The clock font is [Albert Sans](https://fonts.google.com/specimen/Albert+Sans), under the SIL Open Font License.
