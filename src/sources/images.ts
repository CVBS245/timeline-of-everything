// Pictures for timeline items, loaded on demand from Wikipedia's "page image" for each item's
// article (the lead image editors chose for that article, usually from Wikimedia Commons).
// Images are hot-linked, never copied, and the detail panel credits the file page.

export interface PageImage {
  thumb: string;
  /** File name, for the credit link. */
  file?: string;
  img?: HTMLImageElement;
  loaded: boolean;
}

const API = 'https://en.wikipedia.org/w/api.php';
const THUMB = 160;
const BATCH = 50;

const known = new Map<string, PageImage | null>(); // null = article has no image
const queued = new Set<string>();
const inflight = new Set<string>();
let timer: number | undefined;
const listeners = new Set<() => void>();

export function onImagesChanged(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function notify() {
  for (const fn of listeners) fn();
}

/** Returns the loaded image for a Wikipedia title, or null. Starts loading it if needed. */
export function getImage(title: string): HTMLImageElement | null {
  const k = known.get(title);
  if (k === undefined) {
    if (!inflight.has(title)) queue(title);
    return null;
  }
  if (!k) return null;
  if (!k.img) loadImg(k);
  return k.loaded ? k.img! : null;
}

export function getImageInfo(title: string): PageImage | null | undefined {
  if (!known.has(title) && !inflight.has(title)) queue(title);
  return known.get(title);
}

/** A bigger version of the same picture for the detail panel. */
export function largerThumb(url: string, width = 500): string {
  // Wikimedia only serves standard thumbnail widths (e.g. 250, 330, 500, 960).
  return url.replace(/\/(\d+)px-/, `/${width}px-`);
}

function loadImg(p: PageImage) {
  const img = new Image();
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    p.loaded = true;
    notify();
  };
  img.src = p.thumb;
  p.img = img;
}

function queue(title: string) {
  queued.add(title);
  if (timer === undefined) timer = window.setTimeout(flush, 60);
}

async function flush() {
  timer = undefined;
  const titles = [...queued].slice(0, BATCH);
  titles.forEach((t) => {
    queued.delete(t);
    inflight.add(t);
  });
  if (queued.size) timer = window.setTimeout(flush, 120);
  if (!titles.length) return;

  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    origin: '*',
    prop: 'pageimages',
    piprop: 'thumbnail|name',
    pithumbsize: String(THUMB),
    pilimit: String(BATCH),
    redirects: '1',
    titles: titles.map((t) => t.replace(/_/g, ' ')).join('|'),
  });
  try {
    const res = await fetch(`${API}?${params}`);
    const json = await res.json();
    // Map normalised/redirected titles back to what we asked for.
    const back = new Map<string, string>();
    for (const t of titles) back.set(t.replace(/_/g, ' '), t);
    for (const n of json.query?.normalized ?? []) back.set(n.to, back.get(n.from) ?? n.from);
    for (const r of json.query?.redirects ?? []) back.set(r.to, back.get(r.from) ?? r.from);
    for (const page of json.query?.pages ?? []) {
      const orig = back.get(page.title) ?? page.title;
      known.set(orig, page.thumbnail ? { thumb: page.thumbnail.source, file: page.pageimage, loaded: false } : null);
    }
    for (const t of titles) if (!known.has(t)) known.set(t, null);
  } catch {
    // Offline or blocked: draw without pictures. Try again later.
    for (const t of titles) setTimeout(() => inflight.delete(t), 30_000);
    return;
  }
  for (const t of titles) inflight.delete(t);
  notify();
}
