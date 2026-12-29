// Copies src/ into dist/chrome and dist/firefox, each with its own manifest.
//
// Set UNSPLASH_ACCESS_KEY to build a key in, so people don't need their own. Anyone
// who has the built extension can read that key.
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";

const { version, description } = JSON.parse(await readFile("package.json", "utf8"));

const shared = {
  manifest_version: 3,
  name: "browser-new-tab-page",
  version,
  description,
  icons: { 16: "icons/16.png", 32: "icons/32.png", 48: "icons/48.png", 128: "icons/128.png" },
  chrome_url_overrides: { newtab: "newtab.html" },
};

const manifests = {
  chrome: {
    ...shared,
    minimum_chrome_version: "123",
    permissions: ["storage", "bookmarks", "favicon"],
  },
  firefox: {
    ...shared,
    permissions: ["storage", "bookmarks"],
    chrome_settings_overrides: { homepage: "newtab.html" },
    browser_specific_settings: {
      gecko: {
        id: "browser-new-tab-page@local",
        strict_min_version: "140.0",
        data_collection_permissions: { required: ["none"] },
      },
    },
  },
};

const key = (process.env.UNSPLASH_ACCESS_KEY ?? "").trim();
if (!/^[\w-]*$/.test(key)) throw new Error("UNSPLASH_ACCESS_KEY doesn't look like an Unsplash access key.");

await rm("dist", { recursive: true, force: true });
for (const [browser, manifest] of Object.entries(manifests)) {
  const out = `dist/${browser}`;
  await mkdir(out, { recursive: true });
  await cp("src", out, { recursive: true });
  await writeFile(`${out}/manifest.json`, JSON.stringify(manifest, null, 2) + "\n");
  if (key) await writeFile(`${out}/config.js`, `export const BUILT_IN_KEY = ${JSON.stringify(key)};\n`);
  console.log(`Built ${out} ${key ? "with a built-in Unsplash key" : "without an Unsplash key"}`);
}
