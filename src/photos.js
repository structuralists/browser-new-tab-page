import { BUILT_IN_KEY } from "./config.js";
import { STARTER_PHOTOS } from "./starter-photos.js";

const API = "https://api.unsplash.com/photos/random";
const BATCH = 30; // the most Unsplash returns in one request
const REFILL_AT = 5; // fetch more once this few unseen photos are left
const RETRY_MS = 10 * 60_000;

/** Unsplash topics by id. "search" uses the person's own words instead. */
export const THEMES = {
  nature: { label: "Nature", topic: "6sMVjTLSkeQ" },
  wallpapers: { label: "Wallpapers", topic: "bo8jQKTaE0Y" },
  travel: { label: "Travel", topic: "Fzo3zuOHN6w" },
  architecture: { label: "Architecture", topic: "rnSKDHwwYUk" },
  textures: { label: "Textures", topic: "iUIsnVtjB0Y" },
  animals: { label: "Animals", topic: "Jpg6Kidl-Hk" },
  search: { label: "Search" },
};

export class PhotoError extends Error {
  constructor(message, { badKey = false } = {}) {
    super(message);
    this.badKey = badKey;
  }
}

const OK = { error: null, badKey: false, retryAt: 0 };
const failed = (error, now) => ({
  error: error.message,
  badKey: Boolean(error.badKey),
  retryAt: now + RETRY_MS,
});

/** The person's own key if they added one, or else the one built in. */
export const keyFor = (settings) => settings.accessKey || BUILT_IN_KEY;

/** Names where photos should come from, so a settings change can be noticed. */
export function sourceOf(settings) {
  if (!keyFor(settings)) return "starter";
  const query = settings.search.trim();
  return settings.theme === "search" && query ? `search:${query}` : `theme:${themeOf(settings.theme)}`;
}

const themeOf = (theme) => (THEMES[theme]?.topic ? theme : "nature");

export function requestUrl(settings) {
  const url = new URL(API);
  url.searchParams.set("count", BATCH);
  url.searchParams.set("orientation", "landscape");
  url.searchParams.set("content_filter", "high");
  const query = settings.search.trim();
  if (settings.theme === "search" && query) url.searchParams.set("query", query);
  else url.searchParams.set("topics", THEMES[themeOf(settings.theme)].topic);
  return url.href;
}

/** Keeps only what the page needs from an Unsplash API photo. */
export function toPhoto(item) {
  return {
    raw: item.urls.raw,
    color: item.color ?? null,
    name: item.user?.name ?? null,
    nameUrl: item.user?.links?.html ?? null,
    photoUrl: item.links?.html ?? null,
    place: item.location?.name ?? null,
    downloadUrl: item.links?.download_location ?? null,
  };
}

async function callUnsplash(url, accessKey) {
  let response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Client-ID ${accessKey}`, "Accept-Version": "v1" },
    });
  } catch {
    throw new PhotoError("Couldn’t reach Unsplash. Check your connection.");
  }
  if (response.status === 401) {
    throw new PhotoError("Unsplash didn’t accept that key. Copy the Access Key, not the Secret Key.", { badKey: true });
  }
  if (response.status === 403 || response.status === 429) {
    throw new PhotoError("Unsplash’s hourly limit was reached. New photos will load later.");
  }
  if (response.status === 404) {
    throw new PhotoError("Unsplash found no photos for that search. Try different words.");
  }
  if (!response.ok) {
    throw new PhotoError(`Unsplash returned an error (${response.status}). Try again later.`);
  }
  return response.json();
}

export async function fetchBatch(settings) {
  const items = await callUnsplash(requestUrl(settings), keyFor(settings));
  const photos = (Array.isArray(items) ? items : []).filter((i) => i?.urls?.raw).map(toPhoto);
  if (!photos.length) {
    throw new PhotoError("Unsplash found no photos for that search. Try different words.");
  }
  return photos;
}

/** Unsplash asks apps to report when a photo is put to use. */
export function reportUse(photo, settings) {
  const key = keyFor(settings);
  if (!photo.downloadUrl || !key) return;
  callUnsplash(photo.downloadUrl, key).catch(() => {});
}

export function shuffle(list, random = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function isDue(shownAt, rotate, now = Date.now()) {
  if (rotate === "tab") return true;
  if (rotate === "hour") return now - shownAt >= 60 * 60_000;
  if (rotate === "day") return new Date(shownAt).toDateString() !== new Date(now).toDateString();
  return false;
}

/**
 * Works out which photo to show.
 *
 * State is { source, queue, index, shownAt, starter, error, badKey, retryAt }. `starter`
 * marks a queue of built-in photos that stands in until Unsplash answers.
 */
export async function choosePhoto(state, settings, { advance = false, now = Date.now(), fetchPhotos = fetchBatch } = {}) {
  const source = sourceOf(settings);
  const fresh = !state?.queue?.length || state.source !== source;
  let next = fresh
    ? { source, queue: [], index: 0, shownAt: 0, starter: false, ...OK }
    : { ...state };

  const moving = fresh || advance || isDue(next.shownAt, settings.rotate, now);
  if (!moving) return next;

  if (!fresh) next.index += 1;
  next.shownAt = now;

  const wantsApi = source !== "starter";
  const ranOut = next.index >= next.queue.length || next.starter;
  if (wantsApi && ranOut && now >= next.retryAt) {
    try {
      next = { ...next, queue: await fetchPhotos(settings), index: 0, starter: false, ...OK };
    } catch (error) {
      next = { ...next, ...failed(error, now) };
    }
  }
  if (!next.queue.length) {
    next = { ...next, queue: shuffle(STARTER_PHOTOS), index: 0, starter: wantsApi };
  }
  if (next.index >= next.queue.length) next.index = 0;
  return next;
}

/** Tops the queue up ahead of time so opening a tab never waits on the API. */
export async function refill(state, settings, { now = Date.now(), fetchPhotos = fetchBatch } = {}) {
  const left = state.queue.length - 1 - state.index;
  if (state.source === "starter" || state.starter || left >= REFILL_AT || now < state.retryAt) return state;
  try {
    const more = await fetchPhotos(settings);
    return { ...state, queue: [...state.queue.slice(state.index), ...more], index: 0, ...OK };
  } catch (error) {
    return { ...state, ...failed(error, now) };
  }
}

/** Asks Unsplash's image server for a size that covers this screen. */
export function sizedUrl(raw, { width, height }, pixelRatio = 1) {
  // Photos are mostly 3:2, so a tall screen needs a wider image to stay covered.
  const needed = Math.max(width, height * 1.5) * pixelRatio;
  const snapped = Math.ceil(Math.min(Math.max(needed, 1280), 3840) / 240) * 240;
  const url = new URL(raw);
  url.searchParams.set("w", snapped);
  url.searchParams.set("q", "80");
  url.searchParams.set("auto", "format");
  url.searchParams.set("fit", "max");
  return url.href;
}

/** Unsplash asks for these tags on credit links. */
export function creditUrl(href) {
  const url = new URL(href);
  url.searchParams.set("utm_source", "browser_new_tab_page");
  url.searchParams.set("utm_medium", "referral");
  return url.href;
}
