import { listFolders, topLevelFolders } from "./bookmarks.js";
import { THEMES } from "./photos.js";

/** Wires up the settings panel. `onChange(settings, name)` runs after each edit. */
export function setupSettings({ dialog, openButton, settings, onChange, getPhotoError }) {
  const form = dialog.querySelector("form");
  const status = dialog.querySelector("#key-status");
  const { accessKey, theme, search, rotate, hourFormat, bookmarkFolder } = form.elements;

  theme.replaceChildren(...Object.entries(THEMES).map(([id, { label }]) => new Option(label, id)));

  function showStatus(text, kind = "") {
    status.textContent = text;
    status.dataset.kind = kind;
  }

  function sync() {
    const hasKey = Boolean(settings.accessKey);
    theme.disabled = !hasKey;
    dialog.querySelector("#theme-hint").hidden = hasKey;
    dialog.querySelector("#search-row").hidden = !hasKey || theme.value !== "search";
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

  openButton.addEventListener("click", async () => {
    accessKey.value = settings.accessKey;
    theme.value = settings.theme;
    search.value = settings.search;
    rotate.value = settings.rotate;
    hourFormat.value = settings.hourFormat;
    const error = settings.accessKey && getPhotoError();
    showStatus(error || "", error ? "error" : "");
    sync();
    dialog.showModal();
    await fillFolders();
  });

  form.addEventListener("change", async ({ target }) => {
    settings[target.name] = target.value.trim();
    sync();
    const affectsPhotos = ["accessKey", "theme", "search"].includes(target.name);
    if (affectsPhotos && settings.accessKey) showStatus("Loading photos…");
    await onChange(settings, target.name);
    if (!affectsPhotos) return;
    const error = settings.accessKey && getPhotoError();
    if (error) showStatus(error, "error");
    else showStatus(settings.accessKey ? "Connected to Unsplash." : "", "ok");
  });

  // Enter in a text field saves it and keeps the panel open.
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.matches("input")) event.target.blur();
  });

  dialog.querySelector(".done").addEventListener("click", () => dialog.close());
  // Clicking the photo beside the panel closes it.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}
