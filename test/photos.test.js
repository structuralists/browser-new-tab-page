import assert from "node:assert/strict";
import test from "node:test";
import { PhotoError, choosePhoto, creditUrl, isDue, refill, requestUrl, sizedUrl, sourceOf, toPhoto } from "../src/photos.js";

const base = { accessKey: "k", theme: "nature", search: "", rotate: "hour" };
const batch = (n, tag = "p") => Array.from({ length: n }, (_, i) => ({ raw: `https://images.unsplash.com/${tag}${i}` }));
const now = new Date(2026, 5, 10, 12).getTime();
const fail = async () => { throw new Error("nope"); };

test("without a key, shows starter photos and never calls the API", async () => {
  const state = await choosePhoto(null, { ...base, accessKey: "" }, { now, fetchPhotos: fail });
  assert.equal(state.source, "starter");
  assert.ok(state.queue.length > 5);
  assert.equal(state.error, null);
});

test("keeps the same photo until the hour is up, then moves on", async () => {
  const first = await choosePhoto(null, base, { now, fetchPhotos: async () => batch(30) });
  assert.equal(first.index, 0);
  assert.equal((await choosePhoto(first, base, { now: now + 59 * 60_000 })).index, 0);
  assert.equal((await choosePhoto(first, base, { now: now + 60 * 60_000 })).index, 1);
  assert.equal((await choosePhoto(first, base, { now: now + 1000, advance: true })).index, 1);
});

test("a failed fetch falls back to starter photos, then waits before retrying", async () => {
  const state = await choosePhoto(null, base, { now, fetchPhotos: fail });
  assert.equal(state.starter, true);
  assert.deepEqual([state.error, state.badKey], ["nope", false]);
  let calls = 0;
  const fetchPhotos = async () => { calls++; return batch(30); };
  const soon = await choosePhoto(state, base, { now: now + 60_000, advance: true, fetchPhotos });
  assert.equal(calls, 0);
  const later = await choosePhoto(soon, base, { now: now + 11 * 60_000, advance: true, fetchPhotos });
  assert.equal(calls, 1);
  assert.deepEqual([later.starter, later.error, later.index], [false, null, 0]);
});

test("changing the theme starts a new queue", async () => {
  const first = await choosePhoto(null, base, { now, fetchPhotos: async () => batch(30) });
  const next = await choosePhoto(first, { ...base, theme: "travel" }, { now, fetchPhotos: async () => batch(30, "t") });
  assert.match(next.queue[0].raw, /t0$/);
});

test("refills when few photos are left, and keeps the current one", async () => {
  const state = { source: "theme:nature", queue: batch(10), index: 7, shownAt: now, starter: false, error: null, retryAt: 0 };
  const full = await refill(state, base, { now, fetchPhotos: async () => batch(30, "n") });
  assert.equal(full.queue[full.index].raw, state.queue[7].raw);
  assert.equal(full.queue.length, 33);
  assert.equal(await refill({ ...state, index: 2 }, base, { now, fetchPhotos: fail }).then((s) => s.error), null);
});

test("rotation rules", () => {
  const lateNight = new Date(2026, 5, 10, 23, 59).getTime();
  assert.equal(isDue(lateNight, "day", lateNight + 2 * 60_000), true);
  assert.equal(isDue(now, "day", now + 60_000), false);
  assert.equal(isDue(now, "tab", now), true);
  assert.equal(isDue(0, "manual", now), false);
});

test("builds the API request from the theme or the search words", () => {
  assert.equal(new URL(requestUrl(base)).searchParams.get("topics"), "6sMVjTLSkeQ");
  const search = new URL(requestUrl({ ...base, theme: "search", search: " misty hills " })).searchParams;
  assert.equal(search.get("query"), "misty hills");
  assert.equal(search.get("topics"), null);
  // An empty search shouldn't send an empty query.
  assert.equal(sourceOf({ ...base, theme: "search" }), "theme:nature");
  assert.equal(new URL(requestUrl({ ...base, theme: "search" })).searchParams.get("topics"), "6sMVjTLSkeQ");
});

test("asks for an image that covers the screen and keeps Unsplash's tracking id", () => {
  const url = new URL(sizedUrl("https://images.unsplash.com/a?ixid=abc", { width: 1440, height: 900 }, 2));
  assert.equal(url.searchParams.get("w"), "2880");
  assert.equal(url.searchParams.get("ixid"), "abc");
  assert.equal(new URL(sizedUrl("https://images.unsplash.com/a", { width: 5120, height: 2880 }, 2)).searchParams.get("w"), "3840");
});

test("handles photos with missing details", () => {
  assert.equal(toPhoto({ urls: { raw: "x" } }).name, null);
  assert.equal(creditUrl("https://unsplash.com/@a"), "https://unsplash.com/@a?utm_source=browser_new_tab_page&utm_medium=referral");
});

test("remembers that a key was refused, and forgets it once one works", async () => {
  const refuse = async () => { throw new PhotoError("bad", { badKey: true }); };
  const state = await choosePhoto(null, base, { now, fetchPhotos: refuse });
  assert.equal(state.badKey, true);
  const fixed = await choosePhoto(null, base, { now, fetchPhotos: async () => batch(30) });
  assert.equal(fixed.badKey, false);
});
