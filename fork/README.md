# The browser

Firefox with a plainer, Chrome-like interface, the extras cut out, and our new tab page built in.

It changes only the interface. The engine is the exact one Mozilla built and tested, so there's
nothing to compile and a build takes seconds.

## Install or update it on Linux

Download the `.AppImage` file from the newest **Browser** entry in
[Releases](https://github.com/structuralists/browser-new-tab-page/releases). It's the whole browser in one
file, for 64-bit Intel and AMD. Allow it to run, then open it:

```bash
chmod +x Browser-*.AppImage
./Browser-*.AppImage
```

To update, replace the file with a newer one. Your profile is in `~/.local.browser`, separate from Firefox's.

## Release it

On GitHub, open **Actions**, pick **Browser**, and press **Run workflow**. It builds and checks the Linux
browser, then publishes it with a tag such as `browser-162.0-1`. The last number goes up by itself.

To build the same file yourself, run `fork/build-linux.sh Browser.AppImage`.

## Install or update it on a Mac

You need Node 22.2 or later. From this repository:

```bash
fork/install-mac.sh
```

It downloads Firefox from Mozilla, checks Mozilla's signature, makes the changes and puts **Browser** in
Applications. It sits next to normal Firefox and keeps its own profile. Bookmarks, passwords and
history survive updates.

Because each Mac builds its own copy, no paid Apple developer account is needed. macOS may ask again
for permissions, such as the camera, after an update.

**It doesn't update itself.** Mozilla's updater is off, because it would replace our changes. Security
fixes only arrive when the version in `fork.json` is raised and you update.

## Change it

| To change | Edit |
|---|---|
| Colours, spacing, what's hidden | `theme.css` |
| Features that are on or off | `prefs.js` |
| Colours of Settings and other built-in pages | `pages.css` |
| Extensions installed on first launch | `extensions.json` |
| Toolbar buttons and other code | `patches/` |
| The name, or the Firefox version | `fork.json` |
| The icon | `icon/` |
| The new tab page | `../src/` (builds use its latest release, unless you set `UNSPLASH_ACCESS_KEY`) |

Then build and check it:

```bash
npm run build
node fork/build.mjs --from /Applications/Firefox.app --to /tmp/Browser.app
node fork/check.mjs /tmp/Browser.app screenshots
```

The check opens the browser with a throwaway profile, tests that the changes took, lists every server
it contacted and saves screenshots. GitHub runs the same check on Linux and a Mac for each pull request.

## Move to a new Firefox

1. Raise `firefox` in `fork.json`.
2. Build. If Mozilla changed something we rely on, the build stops and names the file or patch.
3. Fix that, run the check, and look at the screenshots.

Keep patches small, and prefer a setting or a style over a patch. That's what keeps updates cheap.

## Limits

- C++ and Rust can't change this way. That includes dropping old web features. It would take a full build.
- Some cut features are switched off and unreachable, but their files are still in the app.
- It hasn't been checked on Windows, or with streaming sites that need copy protection.

Firefox's code is under the [Mozilla Public License](https://www.mozilla.org/MPL/2.0/), and so are the
files in `patches/`. This is a personal build. Mozilla didn't make it and doesn't endorse it.
