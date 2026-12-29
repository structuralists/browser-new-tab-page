// Opens a built browser, checks that the fork's changes took, and saves screenshots.
//
//   node fork/check.mjs <built folder, .app or .AppImage> [folder for screenshots]
//
// It uses a throwaway profile, so it never touches your own.
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const app = resolve(process.argv[2]);
const shots = resolve(process.argv[3] ?? "screenshots");
const mac = await stat(join(app, "Contents")).then(() => true, () => false);
const single = (await stat(app)).isFile(); // an AppImage
const program = single ? app : join(app, mac ? "Contents/MacOS/firefox" : "firefox");
const { name, firefox } = JSON.parse(await readFile(new URL("fork.json", import.meta.url), "utf8"));

// Hosts for usage data, ads, sponsored content, experiments and promotions.
const unwanted = /telemetry|^ads\.|\bads\b.*mozilla|merino|normandy|classify-client|snippets|contile|spocs|divviup|dap\.services|ohttp|crash-(reports|stats)|mlpa|model-hub|location\.services/;

const profile = await mkdtemp(join(tmpdir(), "fork-check-"));
const port = 20000 + (process.pid % 20000);
await writeFile(join(profile, "user.js"), `user_pref("marionette.port", ${port});
user_pref("remote.prefs.recommended", false); // otherwise remote control changes settings we're checking
`);
await mkdir(shots, { recursive: true });
await mkdir(join(profile, "log"));

const browser = spawn(program, ["--marionette", "--profile", profile, "--no-remote"], {
  env: {
    ...process.env,
    ...(mac || single ? {} : { LD_LIBRARY_PATH: app }),
    MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1",
    MOZ_LOG: "nsHttp:3",
    MOZ_LOG_FILE: join(profile, "log/http"),
  },
  stdio: "ignore",
});
const gone = new Promise((done) => browser.once("exit", done));

/** A tiny client for Marionette, Firefox's remote control. Messages look like 12:[0,1,"Name",{}]. */
async function control() {
  let socket;
  for (let tries = 0; !socket; tries++) {
    await wait(500);
    socket = await new Promise((done) => {
      const attempt = connect(port, "127.0.0.1", () => done(attempt));
      attempt.once("error", () => done(null));
    });
    if (!socket && (tries > 80 || browser.exitCode !== null)) throw new Error("The browser didn't start.");
  }
  let buffer = Buffer.alloc(0);
  let last = 0;
  const waiting = new Map();
  socket.on("data", (data) => {
    buffer = Buffer.concat([buffer, data]);
    for (;;) {
      const colon = buffer.indexOf(":");
      const length = Number(buffer.toString("utf8", 0, colon));
      if (colon < 0 || buffer.length < colon + 1 + length) return;
      const message = JSON.parse(buffer.toString("utf8", colon + 1, colon + 1 + length));
      buffer = buffer.subarray(colon + 1 + length);
      if (!Array.isArray(message)) continue; // the greeting
      const [, id, error, result] = message;
      const { done, fail } = waiting.get(id);
      waiting.delete(id);
      if (error) fail(new Error(error.message));
      else done(result);
    }
  });
  return (command, params = {}) => new Promise((done, fail) => {
    const id = ++last;
    waiting.set(id, { done, fail });
    const text = JSON.stringify([0, id, command, params]);
    socket.write(`${Buffer.byteLength(text)}:${text}`);
  });
}

const problems = [];
const check = (what, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${ok || detail === "" ? "" : `: ${detail}`}`);
  if (!ok) problems.push(what);
};

try {
  const send = await control();
  await send("WebDriver:NewSession", {});
  await send("Marionette:SetContext", { value: "chrome" });
  const run = async (script) =>
    (await send("WebDriver:ExecuteScript", { script, args: [], newSandbox: true })).value;
  const screenshot = async (file) => {
    const { value } = await send("WebDriver:TakeScreenshot", { full: false, hash: false });
    await writeFile(join(shots, `${file}.png`), Buffer.from(value, "base64"));
  };

  await run(`const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
    PlacesUtils.bookmarks.insertTree({ guid: PlacesUtils.bookmarks.toolbarGuid, children: [
      { title: "Example", url: "https://example.com/" },
      { title: "Reading", type: PlacesUtils.bookmarks.TYPE_FOLDER, children: [{ title: "One", url: "https://example.org/" }] },
    ] });`);
  await run("window.resizeTo(1280, 800)");
  await wait(5000);
  const page = await run("return gBrowser.currentURI.spec");
  check("the first window shows our new tab page", /^moz-extension:.*\/newtab\.html$/.test(page), page);
  check("there is nothing to go back to", !(await run("return gBrowser.canGoBack")));
  await run('document.documentElement.removeAttribute("remotecontrol")');
  await screenshot("first-window");
  // The browser can't draw its own close, minimise and zoom buttons, so on a Mac capture the screen too.
  if (mac) spawn("screencapture", ["-x", join(shots, "mac-desktop.png")], { stdio: "inherit" }).on("error", () => {});
  await wait(mac ? 2000 : 0);

  const version = await run("return Services.appinfo.version");
  check(`it is Firefox ${firefox} underneath`, version === firefox, version);
  const title = await run('return Services.strings.createBundle("chrome://branding/locale/brand.properties").GetStringFromName("brandShortName")');
  check(`it calls itself ${name}`, title === name, title);

  const shown = await run(`return ["sidebar-button", "fxa-toolbar-menu-button", "alltabs-button",
      "ai-window-toggle", "smartwindow-group-tabs-button", "firefox-view-button"]
    .filter((id) => document.getElementById(id)?.getBoundingClientRect().width > 0
      && document.getElementById(id)?.getBoundingClientRect().height > 0)`);
  check("the extra toolbar buttons are gone", shown.length === 0, shown.join(", "));

  const bar = "return document.getElementById('PersonalToolbar').getBoundingClientRect().height > 0";
  check("the bookmarks bar shows on a new tab", await run(bar));

  // These come from Mozilla's site, so give the download a while.
  const extensions = Object.keys(JSON.parse(await readFile(new URL("extensions.json", import.meta.url), "utf8")));
  let missing = extensions;
  for (let tries = 0; missing.length && tries < 30; tries++) {
    await wait(1000);
    const active = await run("return WebExtensionPolicy.getActiveExtensions().map((extension) => extension.id)");
    missing = extensions.filter((id) => !active.includes(id));
  }
  check(`the extra extensions are installed and on (${extensions.length})`, missing.length === 0, missing.join(", "));
  await wait(3000);
  const tabs = await run("return gBrowser.browsers.map((browser) => browser.currentURI.spec)");
  check("they didn't open pages of their own", tabs.length === 1, tabs.join(", "));

  const styled = await run('return getComputedStyle(document.documentElement).getPropertyValue("--fork-frame") !== ""');
  check("our styles are loaded", styled);

  // Every line in prefs.js must match what the browser ended up with.
  const wanted = [...(await readFile(new URL("prefs.js", import.meta.url), "utf8"))
    .matchAll(/^(?:sticky_)?pref\("([^"]+)", (.+)\);$/gm)].map(([, pref, value]) => [pref, JSON.parse(value)]);
  const wrong = await run(`const d = Services.prefs.getDefaultBranch("");
    return ${JSON.stringify(wanted)}.filter(([p, v]) => {
      try {
        return v !== (typeof v == "boolean" ? d.getBoolPref(p) : typeof v == "number" ? d.getIntPref(p) : d.getStringPref(p));
      } catch { return true; }
    }).map(([p]) => p)`);
  check(`all ${wanted.length} settings took`, wrong.length === 0, wrong.join(", "));

  await run(`gBrowser.selectedTab = gBrowser.addTrustedTab("about:preferences");`);
  await wait(3000);
  await screenshot("settings");
  await run(`gBrowser.selectedTab = gBrowser.addTrustedTab("about:license");`);
  await wait(2000);
  const works = await run("return gBrowser.selectedBrowser.contentTitle || gBrowser.currentURI.spec");
  check("ordinary pages open", /licen[sc]e/i.test(works), works);
  check("the bookmarks bar hides on other pages", !(await run(bar)));
  await run('BrowserCommands.openTab()');
  await wait(1500);
  await screenshot("new-tab");
  await wait(20000); // give background jobs time to start before looking at the traffic
  await send("Marionette:Quit", { flags: ["eForceQuit"] }).catch(() => {});
  await Promise.race([gone, wait(10000)]);

  const hosts = new Set();
  for (const file of await readdir(join(profile, "log"))) {
    const log = await readFile(join(profile, "log", file), "utf8");
    for (const [, host] of log.matchAll(/^.*\bHost: ([\w.:-]+)\s*$/gm)) hosts.add(host);
  }
  const bad = [...hosts].filter((host) => unwanted.test(host));
  check("nothing went to usage data, ad or experiment servers", bad.length === 0, bad.join(", "));
  console.log(`\nServers contacted: ${[...hosts].sort().join(", ") || "none"}`);
} finally {
  if (browser.exitCode === null) browser.kill();
  await Promise.race([gone, wait(5000)]);
  await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
}
if (problems.length) {
  console.error(`\n${problems.length} check(s) failed.`);
  process.exit(1);
}
console.log("\nEverything passed.");
