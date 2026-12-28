import { renderBookmarks, watchBookmarks } from "./bookmarks.js";
import { startClock } from "./clock.js";
import { choosePhoto, creditUrl, refill, reportUse, sizedUrl } from "./photos.js";
import { setupSettings } from "./settings.js";
import { load, savePhotos, saveSettings } from "./store.js";

const $ = (id) => document.getElementById(id);

const stored = await load();
const { settings } = stored;
let { photos } = stored;

const redrawClock = startClock($("time"), $("date"), () => settings.hourFormat);

const drawBookmarks = () => renderBookmarks($("bookmarks"), settings.bookmarkFolder);
drawBookmarks();
watchBookmarks(drawBookmarks);

const photoSrc = (photo) => sizedUrl(photo.raw, screen, devicePixelRatio);

let latestDraw = 0;

async function loadImage(photo) {
  const image = new Image();
  image.alt = "";
  image.src = photoSrc(photo);
  await image.decode();
  return image;
}

function drawCredit(photo) {
  const link = (text, href) => Object.assign(document.createElement("a"), { textContent: text, href: creditUrl(href) });
  const unsplash = link("Unsplash", "https://unsplash.com/");
  const line = $("credit");
  if (photo.name) {
    line.replaceChildren(link("Photo", photo.photoUrl), " by ", link(photo.name, photo.nameUrl), " on ", unsplash);
  } else {
    line.replaceChildren("Photo from ", unsplash);
  }
  if (photo.place) line.append(` · ${photo.place}`);
}

async function drawPhoto({ advance = false } = {}) {
  const draw = ++latestDraw;
  const before = photos?.queue?.[photos.index];
  const chosen = await choosePhoto(photos, settings, { advance });
  if (draw !== latestDraw) return; // a newer choice was made while this one loaded
  photos = chosen;

  // If a photo won't load, try a few after it rather than leave the page blank.
  const { queue, index } = photos;
  for (let step = 0; step < Math.min(8, queue.length); step++) {
    const at = (index + step) % queue.length;
    const photo = queue[at];
    if (photo.color) document.documentElement.style.setProperty("--photo-color", photo.color);
    const started = performance.now();
    let image;
    try {
      image = await loadImage(photo);
    } catch {
      continue;
    }
    if (draw !== latestDraw) return;
    // A cached photo is ready almost at once, and fading it in would look like a flash.
    if (performance.now() - started > 120) image.classList.add("fade");
    const old = $("photo").lastElementChild;
    $("photo").append(image);
    if (old) setTimeout(() => old.remove(), 700);
    drawCredit(photo);
    photos.index = at;
    if (photo.raw !== before?.raw) reportUse(photo, settings.accessKey);
    break;
  }

  await savePhotos(photos);
  const filled = await refill(photos, settings);
  if (draw !== latestDraw) return;
  photos = filled;
  await savePhotos(photos);
  // Load the next photo now so the browser has it cached when it's needed.
  new Image().src = photoSrc(photos.queue[(photos.index + 1) % photos.queue.length]);
}

$("next").addEventListener("click", () => drawPhoto({ advance: true }));

setupSettings({
  popover: $("settings"),
  settings,
  getPhotoState: () => photos,
  async onChange(changed, name) {
    await saveSettings(changed);
    if (name === "hourFormat") redrawClock();
    if (name === "bookmarkFolder") await drawBookmarks();
    if (["accessKey", "theme", "search"].includes(name)) {
      photos = null; // start over, even if the last attempt failed a moment ago
      await drawPhoto();
    }
  },
});

await drawPhoto();
