// Turns an official Firefox download into the fork.
//
//   node fork/build.mjs --from <Firefox folder or Firefox.app> --to <new folder or .app>
//                       [--new-tab <built extension folder>]
//
// It copies Firefox, changes the interface inside the copy, and leaves the engine alone.
// If Mozilla has changed something a patch relies on, the build stops and says what.
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { Omni } from "./omni.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const { name, id, firefox } = JSON.parse(await readFile(join(here, "fork.json"), "utf8"));
const { values: args } = parseArgs({
  options: {
    from: { type: "string" },
    to: { type: "string" },
    "new-tab": { type: "string", default: join(here, "../dist/firefox") },
  },
});
if (!args.from || !args.to) throw new Error("Usage: node fork/build.mjs --from <Firefox> --to <output>");

const from = resolve(args.from);
const to = resolve(args.to);
const newTab = resolve(args["new-tab"]);
const exists = (path) => stat(path).then(() => true, () => false);
if (await exists(to)) throw new Error(`${to} already exists. Move it away first.`);

const mac = await exists(join(from, "Contents/Info.plist"));
const resources = mac ? join(to, "Contents/Resources") : to;
await cp(from, to, { recursive: true, verbatimSymlinks: true });

const version = (await readFile(join(resources, "application.ini"), "utf8")).match(/^Version=(.+)$/m)[1];
if (version !== firefox) throw new Error(`The patches are for Firefox ${firefox}, but this is ${version}.`);

const gre = await Omni.open(join(resources, "omni.ja"));
const browser = await Omni.open(join(resources, "browser/omni.ja"));

/** Edits one file, and stops the build if the text to change isn't there. */
function edit(omni, file, changes) {
  let text = omni.text(file);
  for (const [pattern, replacement] of changes) {
    const next = text.replace(pattern, replacement);
    if (next === text) throw new Error(`${file} no longer contains ${pattern}.`);
    text = next;
  }
  omni.write(file, text);
}

// The same switches Mozilla's build uses to leave these parts out.
const off = ["MOZ_TELEMETRY_REPORTING", "MOZ_DATA_REPORTING", "MOZ_CRASHREPORTER", "MOZ_NORMANDY", "MOZ_UPDATER"];
edit(gre, "modules/AppConstants.sys.mjs", off.map((flag) => [
  new RegExp(`(\\b${flag}:\\s*(?://@line.*\\s*)?)true`),
  "$1false",
]));

// Default settings.
const prefs = "defaults/preferences/firefox-branding.js"; // the last one read, so ours win
browser.write(prefs, `${browser.text(prefs)}\n${await readFile(join(here, "prefs.js"), "utf8")}`);

// The look.
browser.write("chrome/browser/skin/classic/browser/fork.css", await readFile(join(here, "theme.css")));
edit(browser, "chrome/browser/content/browser/browser.xhtml", [
  [/(\s*<link rel="localization" href="branding\/brand\.ftl"\/>)/,
    '\n  <link rel="stylesheet" href="chrome://browser/skin/fork.css" />$1'],
]);

// Settings and other built-in pages take their accent colour from here.
const pages = await readFile(join(here, "pages.css"), "utf8");
for (const file of ["tokens-shared.css", "tokens-platform.css"]) {
  const tokens = `chrome/toolkit/skin/classic/global/design-system/${file}`;
  gre.write(tokens, `${gre.text(tokens)}\n${pages}`);
}

// New profiles start without Mozilla's bookmarks.
edit(browser, "chrome/browser/content/browser/default-bookmarks.html", [[/<dl>[\s\S]*<\/dl>/, "<dl><p></dl>"]]);

// The name and icon. A changed Firefox may not be passed around under Mozilla's name.
edit(browser, "localization/en-US/branding/brand.ftl", [
  [/^(-brand-[a-z-]+ = ).*$/gm, `$1${name}`],
  [/^(trademarkInfo = ).*$/m, `$1${name} is a personal build of Mozilla's open source browser. Mozilla did not make it.`],
]);
edit(browser, "chrome/en-US/locale/branding/brand.properties", [[/^(brand\w+=).*$/gm, `$1${name}`]]);
edit(gre, "localization/en-US/toolkit/branding/brandings.ftl", [
  [/^(-firefox-suggest-brand-name = ).*$/m, "$1Suggestions"],
]);
const icon = (size) => readFile(join(here, `icon/${size}.png`));
for (const size of [16, 32, 48, 64, 128]) {
  browser.write(`chrome/browser/content/branding/icon${size}.png`, await icon(size));
}
const drawing = await readFile(join(here, "icon/icon.svg"));
browser.write("chrome/browser/content/branding/about-logo.svg", drawing);
// Firefox's fox mascot turns up in settings and messages. Use our icon there too.
for (const file of gre.names().filter((file) => /\/illustrations\/kit-[^/]+\.svg$/.test(file))) {
  gre.write(file, drawing);
}
for (const file of ["about-logo.png", "about-logo-private.png", "about.png"]) {
  browser.write(`chrome/browser/content/branding/${file}`, await icon(128));
}
for (const file of ["about-logo@2x.png", "about-logo-private@2x.png"]) {
  browser.write(`chrome/browser/content/branding/${file}`, await icon(512));
}

// Built-in extensions: add our new tab page, and drop Mozilla's VPN.
const builtins = "chrome/browser/content/browser/built_in_addons.json";
const list = JSON.parse(browser.text(builtins));
const manifest = JSON.parse(await readFile(join(newTab, "manifest.json"), "utf8"));
list.builtins = list.builtins.filter((addon) => addon.addon_id !== "ipp-activator@mozilla.com");
list.builtins.push({
  addon_id: manifest.browser_specific_settings.gecko.id,
  addon_version: manifest.version,
  res_url: "resource://builtin-addons/new-tab-page/",
});
browser.write(builtins, JSON.stringify(list));
browser.remove("chrome/browser/builtin-addons/ipp-activator");
for (const file of await readdir(newTab, { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue;
  const path = join(file.parentPath, file.name);
  const inside = path.slice(newTab.length + 1).replaceAll("\\", "/");
  browser.write(`chrome/browser/builtin-addons/new-tab-page/${inside}`, await readFile(path));
}
// The real bookmarks bar shows on new tabs, so hide the page's own bookmarks and their setting.
edit(browser, "chrome/browser/builtin-addons/new-tab-page/newtab.css", [
  [/$/, "\n#bookmarks, section:has(> #bookmark-folder) { display: none !important; }\n"],
]);

// Everything else is an ordinary patch. Paths start with gre/ or browser/, for the two omni.ja files.
const work = await mkdtemp(join(tmpdir(), "fork-"));
try {
  const git = (...rest) => execFileSync("git", rest, { cwd: work, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
  git("init", "--quiet");
  for (const patch of (await readdir(join(here, "patches"))).filter((file) => file.endsWith(".patch")).sort()) {
    const path = join(here, "patches", patch);
    const files = git("apply", "--numstat", path).trim().split("\n").map((line) => line.split("\t")[2]);
    const parts = files.map((file) => [file, file.startsWith("gre/") ? gre : browser, file.slice(file.indexOf("/") + 1)]);
    for (const [file, omni, inside] of parts) {
      await mkdir(dirname(join(work, file)), { recursive: true });
      await writeFile(join(work, file), omni.read(inside));
    }
    try {
      git("apply", path);
    } catch {
      throw new Error(`${patch} no longer fits Firefox ${version}. Update it, then build again.`);
    }
    for (const [file, omni, inside] of parts) omni.write(inside, await readFile(join(work, file)));
    console.log(`Applied ${patch}`);
  }
} finally {
  await rm(work, { recursive: true, force: true });
}

// Extensions to install from Mozilla's add-on site on first launch. They update themselves
// like any other. "normal_installed" means you can turn them off.
const extensions = JSON.parse(await readFile(join(here, "extensions.json"), "utf8"));
await mkdir(join(resources, "distribution"), { recursive: true });
await writeFile(join(resources, "distribution/policies.json"), JSON.stringify({
  policies: {
    ExtensionSettings: Object.fromEntries(Object.entries(extensions).map(([id, page]) => [id, {
      installation_mode: "normal_installed",
      install_url: `https://addons.mozilla.org/firefox/downloads/latest/${page}/latest.xpi`,
    }])),
  },
}, null, 2));

await gre.save(join(resources, "omni.ja"));
await browser.save(join(resources, "browser/omni.ja"));

if (mac) {
  await writeFile(join(resources, "firefox.icns"), await icns([[128, "ic07"], [512, "ic09"]]));
  const plist = join(to, "Contents/Info.plist");
  const set = (key, value) => execFileSync("plutil", ["-replace", key, "-string", value, plist]);
  set("CFBundleName", name);
  set("CFBundleDisplayName", name);
  set("CFBundleIdentifier", id);
  // The menu bar takes the name from here instead.
  for (const folder of (await readdir(resources)).filter((file) => file.endsWith(".lproj"))) {
    const strings = join(resources, folder, "InfoPlist.strings");
    if (await exists(strings)) await writeFile(strings, `CFBundleName = ${JSON.stringify(name)};\n`);
  }
  // macOS can take the icon from this newer format instead, which would still be Firefox's.
  try {
    execFileSync("plutil", ["-remove", "CFBundleIconName", plist], { stdio: "ignore" });
  } catch {} // it isn't always there
  // Changing any file breaks Mozilla's signature, and Macs won't start an app with a broken
  // one. "-" signs it for this Mac without needing a developer account.
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", to], { stdio: "inherit" });
} else {
  for (const size of [16, 32, 48, 64, 128]) {
    await writeFile(join(to, `browser/chrome/icons/default/default${size}.png`), await icon(size));
  }
  // Started with "-app browser/application.ini", it keeps its own profiles, in ~/.<id>, instead of
  // sharing Firefox's. RemotingName is what the desktop uses to match windows to an app.
  const ini = await readFile(join(to, "application.ini"), "utf8");
  const next = ini.replace(/^;.*\n/gm, "")
    .replace(/^RemotingName=.*$/m, `RemotingName=${id}\nProfile=${id}`)
    .replace(/^\[(Crash Reporter|AppUpdate)\]\n(?:(?!\[).*\n?)*/gm, "");
  if (!next.includes(`\nProfile=${id}\n`)) throw new Error("application.ini no longer contains RemotingName.");
  await writeFile(join(to, "browser/application.ini"), next);
}
console.log(`Built ${basename(to)} from Firefox ${version}`);

/** Packs PNGs into Apple's icon format. */
async function icns(sizes) {
  const chunks = [];
  for (const [size, type] of sizes) {
    const png = await icon(size);
    const head = Buffer.from(`${type}\0\0\0\0`);
    head.writeUInt32BE(png.length + 8, 4);
    chunks.push(head, png);
  }
  const body = Buffer.concat(chunks);
  const head = Buffer.from("icns\0\0\0\0");
  head.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([head, body]);
}
