export const ext = globalThis.browser ?? globalThis.chrome;

export const DEFAULT_SETTINGS = {
  accessKey: "",
  theme: "nature",
  search: "",
  rotate: "hour", // "tab" | "hour" | "day" | "manual"
  hourFormat: "auto", // "auto" | "12" | "24"
  bookmarkFolder: "bar", // "bar" | "none" | a bookmark folder id
};

export async function load() {
  const { settings, photos } = await ext.storage.local.get(["settings", "photos"]);
  return { settings: { ...DEFAULT_SETTINGS, ...settings }, photos: photos ?? null };
}

export const saveSettings = (settings) => ext.storage.local.set({ settings });
export const savePhotos = (photos) => ext.storage.local.set({ photos });
