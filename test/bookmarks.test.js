import assert from "node:assert/strict";
import test from "node:test";
import { barFolders, countThatFit, hostOf, listFolders, pickBookmarks } from "../src/bookmarks.js";
import { formatTime } from "../src/clock.js";

const site = (id, url = `https://${id}.com/`) => ({ id, title: id, url });
const chrome = [
  { id: "1", title: "Bookmarks bar", children: [site("a"), { id: "9", title: "Work", children: [site("b")] }, site("js", "javascript:alert(1)")] },
  { id: "2", title: "Other bookmarks", children: [] },
];
const ids = (nodes) => nodes.map((node) => node.id);

test("shows the bookmarks bar, without bookmarklets", () => {
  assert.deepEqual(ids(pickBookmarks(chrome, "bar")), ["a", "9"]);
});

test("finds Firefox's toolbar and drops separators and saved queries", () => {
  const firefox = [
    { id: "menu________", title: "Bookmarks Menu", children: [] },
    { id: "toolbar_____", title: "Bookmarks Toolbar", children: [site("a"), { id: "s", type: "separator" }, site("q", "place:sort=8")] },
  ];
  assert.deepEqual(ids(pickBookmarks(firefox, "bar")), ["a"]);
});

test("joins Chrome's synced and on-device bars", () => {
  const two = [
    { id: "1", folderType: "bookmarks-bar", children: [site("a")] },
    { id: "7", folderType: "bookmarks-bar", children: [site("b")] },
    { id: "2", folderType: "other", children: [site("c")] },
  ];
  assert.equal(barFolders(two).length, 2);
  assert.deepEqual(ids(pickBookmarks(two, "bar")), ["a", "b"]);
});

test("picks a nested folder, falls back if it's gone, and can hide everything", () => {
  assert.deepEqual(ids(pickBookmarks(chrome, "9")), ["b"]);
  assert.deepEqual(ids(pickBookmarks(chrome, "deleted")), ["a", "9"]);
  assert.deepEqual(pickBookmarks(chrome, "none"), []);
});

test("lists folders with their depth", () => {
  assert.deepEqual(listFolders(chrome).map((f) => [f.title, f.depth]), [["Bookmarks bar", 0], ["Work", 1], ["Other bookmarks", 0]]);
});

test("site names", () => {
  assert.equal(hostOf("https://www.example.com/x"), "example.com");
  assert.equal(hostOf("about:config"), "about");
});

test("clock formats", () => {
  const at = (h) => new Date(2026, 0, 1, h, 5);
  assert.equal(formatTime(at(15), "12", "en-US"), "3:05");
  assert.equal(formatTime(at(0), "12", "en-US"), "12:05");
  assert.equal(formatTime(at(15), "24", "en-US"), "15:05");
  assert.equal(formatTime(at(0), "24", "en-US"), "00:05");
  assert.equal(formatTime(at(15), "auto", "en-GB"), "15:05");
});

test("fits as many bookmarks as the bar has room for", () => {
  assert.equal(countThatFit([100, 100, 100], 304, 2, 30), 3);
  assert.equal(countThatFit([100, 100, 100], 303, 2, 30), 2); // 30 + 102 + 102 = 234
  assert.equal(countThatFit([100, 100, 100], 233, 2, 30), 1);
  assert.equal(countThatFit([100, 100, 100], 50, 2, 30), 0);
  assert.equal(countThatFit([100], 100, 2, 30), 1);
});
