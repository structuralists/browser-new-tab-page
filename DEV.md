# Development

## Build

You need Node 22 or later. There are no packages to install.

```bash
npm run build
```

This makes `dist/chrome` and `dist/firefox`. Load them the way the [README](README.md#install) describes,
but pick these folders instead of an unzipped download.

## Unsplash key

Released versions come with an Unsplash key. If you build it yourself there's no key, and you see a small
starter set of photos. Create an application at
[unsplash.com/oauth/applications](https://unsplash.com/oauth/applications), copy its **Access Key** (not
the Secret Key), and either paste it into settings or build it in:

```bash
UNSPLASH_ACCESS_KEY=your_access_key npm run build
```

## Change it

Edit the files in `src/`, then build again and reload the extension. Run the tests with:

```bash
npm test
```

## Sign it for Firefox

Firefox only keeps extensions that Mozilla has signed, which is free. Get API credentials from
[addons.mozilla.org](https://addons.mozilla.org/developers/addon/api/key/), then run:

```bash
npx web-ext sign --channel=unlisted -s dist/firefox --api-key=YOUR_KEY --api-secret=YOUR_SECRET
```

If you downloaded a release instead of building it, replace `dist/firefox` with your unzipped folder.

## Release a new version

The first time, add your Unsplash access key as a repository secret named `UNSPLASH_ACCESS_KEY`, under
**Settings > Secrets and variables > Actions**. Anyone who downloads a release can read the key inside it,
and everyone who uses that release shares its hourly limit. New Unsplash applications start at 50
requests an hour. You can apply to Unsplash for a higher limit.

1. Raise `version` in `package.json` on `main`.
2. On GitHub, open **Actions**, pick **Release**, and press **Run workflow**.

It runs the tests, builds both zips, and publishes a release tagged with that version. If the version
has already been released, it stops without changing anything.
