import { ext } from "./store.js";

const isFolder = (node) => !node.url && node.type !== "separator";

/** Drops separators, Firefox's saved queries, and bookmarklets, which can't run on this page. */
export const usable = (nodes = []) =>
  nodes.filter((node) => isFolder(node) || (node.url && !/^(javascript|place|data):/i.test(node.url)));

/** Chrome can have two bookmarks bars: one synced to your account and one on this device. */
export function barFolders(topLevel) {
  const typed = topLevel.filter((node) => node.folderType === "bookmarks-bar");
  if (typed.length) return typed;
  return topLevel.filter((node) => node.id === "1" || node.id === "toolbar_____");
}

export function findFolder(nodes, id) {
  for (const node of nodes) {
    if (!isFolder(node)) continue;
    if (node.id === id) return node;
    const found = findFolder(node.children ?? [], id);
    if (found) return found;
  }
  return null;
}

/** The bookmarks to show. A chosen folder that was deleted falls back to the bar. */
export function pickBookmarks(topLevel, folderId) {
  if (folderId === "none") return [];
  const chosen = folderId !== "bar" && findFolder(topLevel, folderId);
  const folders = chosen ? [chosen] : barFolders(topLevel);
  return usable(folders.flatMap((folder) => folder.children ?? []));
}

export function listFolders(nodes, depth = 0) {
  return nodes.filter(isFolder).flatMap((node) => [
    { id: node.id, title: node.title || "Untitled folder", depth },
    ...listFolders(node.children ?? [], depth + 1),
  ]);
}

export async function topLevelFolders() {
  const [root] = await ext.bookmarks.getTree();
  return root.children ?? [];
}

export function hostOf(url) {
  try {
    const { hostname, protocol } = new URL(url);
    return hostname.replace(/^www\./, "") || protocol.replace(":", "");
  } catch {
    return url;
  }
}

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

function siteIcon(url) {
  // Chrome serves its own saved icons. Firefox has no equivalent, and asking an icon
  // service would tell it every site you bookmark, so use the site's initial there.
  if (location.protocol === "chrome-extension:") {
    const src = new URL(ext.runtime.getURL("/_favicon/"));
    src.searchParams.set("pageUrl", url);
    src.searchParams.set("size", "32");
    return el("img", { src: src.href, alt: "", className: "icon" });
  }
  const host = hostOf(url);
  const hue = [...host].reduce((sum, char) => (sum * 31 + char.codePointAt(0)) % 360, 7);
  const letter = el("span", { className: "icon letter", textContent: host[0]?.toUpperCase() ?? "?" });
  letter.style.setProperty("--hue", hue);
  letter.setAttribute("aria-hidden", "true");
  return letter;
}

function icon(id, className = "icon") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `#${id}`);
  svg.append(use);
  return svg;
}

function bookmarkLink(node) {
  const link = el("a", { href: node.url, title: node.title ? `${node.title}\n${node.url}` : node.url }, siteIcon(node.url));
  // People often clear a bookmark's name to keep just its icon, so respect that.
  if (node.title) link.append(el("span", { className: "label", textContent: node.title }));
  else link.setAttribute("aria-label", hostOf(node.url));
  // Browser pages such as chrome://settings can't be opened by a plain link.
  if (!/^(https?|ftp):/i.test(node.url)) {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const newTab = event.ctrlKey || event.metaKey;
      const opened = newTab ? ext.tabs.create({ url: node.url }) : ext.tabs.update({ url: node.url });
      opened.catch((error) => console.warn(`Can't open ${node.url}:`, error.message));
    });
  }
  return link;
}

/** Fills a folder's menu. Subfolders open in place, with a way back. */
function fillMenu(menu, trail) {
  const folder = trail.at(-1);
  const items = usable(folder.children);
  menu.replaceChildren();
  if (trail.length > 1) {
    const back = el("button", { type: "button", className: "back" }, icon("i-back"), el("span", { className: "label", textContent: folder.title || "Untitled folder" }));
    back.setAttribute("aria-label", `Back from ${folder.title || "untitled folder"}`);
    back.addEventListener("click", () => {
      fillMenu(menu, trail.slice(0, -1));
      menu.querySelector("a, button")?.focus();
    });
    menu.append(back);
  }
  if (!items.length) menu.append(el("p", { className: "empty", textContent: "This folder is empty." }));
  const list = el("ul");
  for (const node of items) {
    if (!isFolder(node)) {
      list.append(el("li", {}, bookmarkLink(node)));
      continue;
    }
    const open = el("button", { type: "button" }, icon("i-folder"), el("span", { className: "label", textContent: node.title || "Untitled folder" }), icon("i-more", "chevron"));
    open.addEventListener("click", () => {
      fillMenu(menu, [...trail, node]);
      menu.querySelector("a, button")?.focus();
    });
    list.append(el("li", {}, open));
  }
  menu.append(list);
  menu.scrollTop = 0;
}

function placeMenu(menu, button) {
  const gap = 12;
  const from = button.getBoundingClientRect();
  const below = innerHeight - from.bottom - gap * 2;
  const above = from.top - gap * 2;
  const goUp = below < 220 && above > below;
  menu.style.maxHeight = `${Math.min(goUp ? above : below, 440)}px`;
  menu.style.left = `${Math.max(gap, Math.min(from.left, innerWidth - menu.offsetWidth - gap))}px`;
  menu.style.top = goUp ? "auto" : `${from.bottom + gap}px`;
  menu.style.bottom = goUp ? `${innerHeight - from.top + gap}px` : "auto";
}

/** A button and its menu. `getFolder` runs on each open, so the menu is never stale. */
function menuButton(name, contents, getFolder) {
  const menu = el("div", { className: "menu", popover: "auto" });
  menu.setAttribute("aria-label", name);
  const button = el("button", { type: "button", title: name }, ...contents);
  button.popoverTargetElement = menu;
  menu.addEventListener("beforetoggle", (event) => {
    if (event.newState === "open") fillMenu(menu, [getFolder()]);
  });
  menu.addEventListener("toggle", (event) => {
    if (event.newState === "open") placeMenu(menu, button);
  });
  return [button, menu];
}

function folderButton(node) {
  const name = node.title || "Untitled folder";
  return menuButton(name, [icon("i-folder"), el("span", { className: "label", textContent: name })], () => node);
}

/** How many items fit in `space`, keeping room for the overflow button if any don't. */
export function countThatFit(widths, space, gap, moreWidth) {
  const total = widths.reduce((sum, width) => sum + width + gap, -gap);
  if (total <= space) return widths.length;
  let used = moreWidth;
  let count = 0;
  while (used + gap + widths[count] <= space) used += gap + widths[count++];
  return count;
}

let stopFitting = () => {};

export async function renderBookmarks(nav, folderId) {
  const nodes = folderId === "none" ? [] : pickBookmarks(await topLevelFolders(), folderId);
  stopFitting();
  nav.hidden = folderId === "none";
  if (!nodes.length) {
    nav.replaceChildren(el("p", { className: "empty", textContent: "No bookmarks here yet. Add some to your bookmarks bar, or pick another folder in settings." }));
    return;
  }

  const items = nodes.map((node) => el("li", {}, ...(isFolder(node) ? folderButton(node) : [bookmarkLink(node)])));
  let shown = nodes.length;
  const more = el("li", { className: "more" }, ...menuButton("More bookmarks", [icon("i-overflow")], () => ({ children: nodes.slice(shown) })));
  more.firstChild.setAttribute("aria-label", "More bookmarks");
  const list = el("ul", {}, ...items, more);
  nav.replaceChildren(list);

  // Like the browser's own bar: one row, and whatever doesn't fit goes in a menu.
  const fit = () => {
    for (const item of [...items, more]) item.hidden = false;
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    shown = countThatFit(items.map((item) => item.offsetWidth), list.clientWidth, gap, more.offsetWidth);
    items.forEach((item, i) => (item.hidden = i >= shown));
    more.hidden = shown === items.length;
  };
  const observer = new ResizeObserver(fit);
  observer.observe(list);
  stopFitting = () => observer.disconnect();
  fit();
}

export function watchBookmarks(onChange) {
  let timer;
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(onChange, 150); // imports fire one event per bookmark
  };
  for (const name of ["onCreated", "onRemoved", "onChanged", "onMoved", "onChildrenReordered"]) {
    ext.bookmarks[name]?.addListener(soon);
  }
}
