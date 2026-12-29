import { listFolders, topLevelFolders } from "./bookmarks.js";
import { THEMES, keyFor } from "./photos.js";

const PHOTO_SETTINGS = ["accessKey", "theme", "search"];

function choice(name, value, text) {
  const label = document.createElement("label");
  const input = Object.assign(document.createElement("input"), { type: "radio", name, value });
  const span = Object.assign(document.createElement("span"), { textContent: text });
  label.append(input, span);
  return label;
}

/**
 * Wires up the settings popover. `onChange(settings, name)` runs after each edit, and
 * `getPhotoState()` returns the photo queue, whose `error` and `badKey` are shown here.
 */
export function setupSettings({ popover, settings, onChange, getPhotoState }) {
  const form = popover.querySelector("form");
  const part = (name) => popover.querySelector(`[data-part="${name}"]`);
  part("theme-choices").replaceChildren(
    ...Object.entries(THEMES).map(([id, { label }]) => choice("theme", id, label)),
  );
  const { accessKey, theme, search, rotate, hourFormat, bookmarkFolder } = form.elements;

  let editingKey = false;

  function showStatus(text, isError = false) {
    part("status").textContent = text;
    part("status").classList.toggle("error", isError);
  }

  /** Shows the controls that apply right now: a key first, then themes once it works. */
  function sync() {
    const hasKey = Boolean(keyFor(settings));
    const ownKey = Boolean(settings.accessKey);
    const works = hasKey && !getPhotoState()?.badKey;
    part("key-entry").hidden = works && !editingKey;
    part("key-intro").hidden = hasKey;
    part("key-saved").hidden = !works || editingKey;
    part("key-source").textContent = ownKey ? "Using your Unsplash key" : "Connected to Unsplash";
    part("change-key").textContent = ownKey ? "Change key" : "Use my own key";
    part("theme").hidden = !works;
    part("search").hidden = theme.value !== "search";
  }

  function showPhotoResult() {
    const error = keyFor(settings) && getPhotoState()?.error;
    showStatus(error || "", Boolean(error));
    sync();
  }

  async function fillFolders() {
    const folders = listFolders(await topLevelFolders());
    bookmarkFolder.replaceChildren(
      new Option("Bookmarks bar", "bar"),
      new Option("Don’t show bookmarks", "none"),
      ...folders.map(({ id, title, depth }) => new Option(`${"\u2003".repeat(depth)}${title}`, id)),
    );
    bookmarkFolder.value = settings.bookmarkFolder;
    if (bookmarkFolder.selectedIndex < 0) bookmarkFolder.value = "bar";
  }

  popover.addEventListener("beforetoggle", (event) => {
    if (event.newState === "closed") {
      // Clicking away should save a half-finished edit, and leaving a field does that.
      if (document.activeElement?.matches("#settings input")) document.activeElement.blur();
      return;
    }
    editingKey = false;
    accessKey.value = settings.accessKey;
    theme.value = settings.theme;
    search.value = settings.search;
    rotate.value = settings.rotate;
    hourFormat.value = settings.hourFormat;
    showPhotoResult();
    fillFolders();
  });

  let latestEdit = 0;

  form.addEventListener("change", async ({ target }) => {
    const { name } = target;
    settings[name] = target.value.trim();
    if (!PHOTO_SETTINGS.includes(name)) return onChange(settings, name);

    const edit = ++latestEdit;
    // Picking "Search" does nothing until there are words to search for.
    const waiting = name === "theme" && settings.theme === "search" && !settings.search;
    if (waiting) {
      sync();
      search.focus();
      return;
    }
    if (keyFor(settings)) showStatus("Loading photos…");
    await onChange(settings, name);
    if (edit !== latestEdit) return;
    if (name === "accessKey") editingKey = false;
    showPhotoResult();
  });

  part("change-key").addEventListener("click", () => {
    editingKey = true;
    sync();
    accessKey.focus();
    accessKey.select();
  });

  // Enter in a text field saves it and keeps the popover open.
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.matches("[type=text], [type=password]")) event.target.blur();
  });
}
