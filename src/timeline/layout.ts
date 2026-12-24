import type { TimelineItem } from '../data/types';
import { NOW } from '../time';

export interface View {
  /** Time at the horizontal centre of the canvas. */
  center: number;
  /** Zoom: pixels per year. */
  pxPerYear: number;
  width: number;
}

export const TICK_H = 34;
export const ERA_H = 20;
export const AXIS_H = TICK_H + ERA_H;
export const BAND_HEADER_H = 24;
export const ROW_H = 36;
export const BAR_H = 26;
const GAP = 10;

export interface PlacedItem {
  item: TimelineItem;
  x1: number;
  x2: number;
  isPoint: boolean;
  row: number;
  labelX: number;
  labelInside: boolean;
  y: number; // top of the bar, in content coordinates
}

/** A horizontal band: a category, or a subcategory when exploring one category. */
export interface BandSpec {
  id: string;
  name: string;
  color: string;
  maxRows: number;
}

export interface Band {
  category: BandSpec;
  y: number;
  height: number;
  placed: PlacedItem[];
  hiddenCount: number;
  /** Opacity: other bands fade while one band grows. */
  alpha: number;
}

/** A band that is growing as the user zooms into it: p goes from 0 (normal) to 1 (it has taken over). */
export interface Grow { id: string; p: number }
/** Rows a growing band can reach just before it opens into its subcategories. */
export const GROW_ROWS = 24;

export const toX = (v: View, t: number) => (t - v.center) * v.pxPerYear + v.width / 2;
export const toT = (v: View, x: number) => (x - v.width / 2) / v.pxPerYear + v.center;
export const itemEnd = (it: TimelineItem) => (it.ongoing ? NOW : it.end ?? it.start);

/**
 * Level of detail: the wider the visible span, the more important an item must be.
 * On top of this, items compete for a fixed number of rows per band, most important first,
 * so zooming in reveals more and more of them, Google Earth style.
 */
export function maxImportanceFor(spanYears: number): number {
  if (spanYears > 150_000) return 2;
  if (spanYears > 12_000) return 3;
  if (spanYears > 1_200) return 4;
  return 5;
}

// Items grouped per category and pre-sorted by priority, cached per items array.
const sortedCache = new WeakMap<TimelineItem[], Map<string, Map<string, TimelineItem[]>>>();
function sortedByBand(items: TimelineItem[], modeKey: string, keyOf: (it: TimelineItem) => string | null): Map<string, TimelineItem[]> {
  let byMode = sortedCache.get(items);
  if (!byMode) sortedCache.set(items, (byMode = new Map()));
  let m = byMode.get(modeKey);
  if (m) return m;
  m = new Map();
  for (const it of items) {
    const k = keyOf(it);
    if (k === null) continue;
    let arr = m.get(k);
    if (!arr) m.set(k, (arr = []));
    arr.push(it);
  }
  for (const arr of m.values()) {
    arr.sort((a, b) => {
      if (a.importance !== b.importance) return a.importance - b.importance;
      // Hand-checked items before automatic imports, then the better-known first.
      if (!!a.auto !== !!b.auto) return a.auto ? 1 : -1;
      if ((b.rank ?? 0) !== (a.rank ?? 0)) return (b.rank ?? 0) - (a.rank ?? 0);
      // Longer things first so big periods anchor the top rows.
      return itemEnd(b) - b.start - (itemEnd(a) - a.start);
    });
  }
  byMode.set(modeKey, m);
  return m;
}

export interface LayoutOptions {
  bands: BandSpec[];
  /** Which band an item goes in (null = hidden). */
  keyOf(it: TimelineItem): string | null;
  /** Identifies keyOf for caching, e.g. "all" or "focus:sports:soccer,tennis". */
  modeKey: string;
  /** Day mode: only items that start or end inside [from, to) are shown. */
  day?: [number, number];
}

const onDay = (it: TimelineItem, [a, b]: [number, number]) =>
  (it.startPrecision === 'day' && it.start >= a && it.start < b) ||
  (it.end !== undefined && it.endPrecision === 'day' && it.end >= a && it.end < b);

export function layoutBands(
  v: View,
  items: TimelineItem[],
  opts: LayoutOptions,
  measure: (text: string) => number,
  grow?: Grow | null,
): Band[] {
  const span = v.width / v.pxPerYear;
  const t0 = v.center - span / 2;
  const t1 = v.center + span / 2;
  const maxImp = maxImportanceFor(span);
  const byCat = sortedByBand(items, opts.modeKey, opts.keyOf);
  const bands: Band[] = [];
  let y = AXIS_H + 8;

  for (const cat of opts.bands) {
    let list = byCat.get(cat.id) ?? [];
    if (opts.day) {
      const d = opts.day;
      list = list.filter((it) => onDay(it, d));
      if (!list.length) continue;
    }
    if (cat.id === 'pinned' && list.length === 0) continue;

    // Zooming into a band: it gets more rows and shows less important items too,
    // while every other band gives up its rows and fades.
    const growing = !!grow && cat.id === grow.id;
    const shrinking = !!grow && !growing && cat.id !== 'pinned';
    const p = grow ? Math.min(1, Math.max(0, grow.p)) : 0;
    const rowCap = growing
      ? Math.round(cat.maxRows + p * Math.max(0, GROW_ROWS - cat.maxRows))
      : shrinking
        ? Math.round(cat.maxRows * (1 - p) * (1 - p))
        : cat.maxRows;
    const impCap = growing ? Math.min(5, maxImp + Math.ceil(p * 3)) : maxImp;

    const rows: Array<Array<[number, number]>> = [];
    const placed: PlacedItem[] = [];
    let hidden = 0;
    let tries = 0;
    for (const it of list) {
      const e = itemEnd(it);
      if (e < t0 - span * 0.02 || it.start > t1) continue;
      // Pinned search results always show.
      if (it.importance > impCap && cat.id !== 'pinned' && !opts.day) {
        hidden++;
        continue;
      }
      // Once a band is full, stop measuring after a while: just count what's left.
      if (rows.length >= rowCap && ++tries > 300) {
        hidden++;
        continue;
      }
      const x1 = toX(v, it.start);
      const x2 = toX(v, e);
      const isPoint = it.kind === 'event' || x2 - x1 < BAR_H;
      const lw = measure(it.title);
      const R = BAR_H / 2;
      let extent: [number, number];
      let labelX: number;
      let labelInside = false;
      if (isPoint) {
        labelX = x1 + R + 6;
        extent = [x1 - R - 2, labelX + lw];
        // Near the right edge, put the label on the left so it stays readable.
        if (labelX + lw > v.width - 4 && x1 - R - 6 - lw >= 0) {
          labelX = x1 - R - 6 - lw;
          extent = [labelX, x1 + R + 2];
        }
      } else {
        const visStart = Math.max(x1, 0);
        const visEnd = Math.min(x2, v.width);
        const chip = BAR_H + 2; // picture chip at the start of the bar
        if (visEnd - visStart >= lw + chip + 14) {
          labelInside = true;
          labelX = visStart + chip + 6;
          extent = [x1, x2];
        } else {
          labelX = Math.max(x2, visStart) + 8;
          extent = [x1, labelX + lw];
          if (labelX + lw > v.width - 4 && x1 - 8 - lw >= 0) {
            labelX = x1 - 8 - lw;
            extent = [labelX, x2];
          }
        }
      }
      if (extent[1] < 0 || extent[0] > v.width) continue;

      let row = -1;
      for (let r = 0; r < rows.length; r++) {
        if (rows[r].every(([a, b]) => extent[1] + GAP <= a || extent[0] >= b + GAP)) {
          row = r;
          break;
        }
      }
      if (row === -1) {
        if (rows.length >= rowCap) {
          hidden++;
          continue;
        }
        rows.push([]);
        row = rows.length - 1;
      }
      rows[row].push(extent);
      placed.push({ item: it, x1, x2, isPoint, row, labelX, labelInside, y: 0 });
    }

    // Empty bands shrink to just their header so they don't waste space.
    const height = rows.length === 0 ? BAND_HEADER_H + 6 : BAND_HEADER_H + rows.length * ROW_H + 8;
    for (const pl of placed) pl.y = y + BAND_HEADER_H + pl.row * ROW_H + (ROW_H - BAR_H) / 2;
    bands.push({ category: cat, y, height, placed, hiddenCount: hidden, alpha: shrinking ? 1 - 0.8 * p : 1 });
    y += height;
  }
  return bands;
}
