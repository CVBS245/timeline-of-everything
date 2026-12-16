import type { Category, CategoryId, TimelineItem } from '../data/types';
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

export interface Band {
  category: Category;
  y: number;
  height: number;
  placed: PlacedItem[];
  hiddenCount: number;
}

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
const sortedCache = new WeakMap<TimelineItem[], Map<CategoryId, TimelineItem[]>>();
function sortedByCategory(items: TimelineItem[]): Map<CategoryId, TimelineItem[]> {
  let m = sortedCache.get(items);
  if (m) return m;
  m = new Map();
  for (const it of items) {
    let arr = m.get(it.category);
    if (!arr) m.set(it.category, (arr = []));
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
  sortedCache.set(items, m);
  return m;
}

export function layoutBands(
  v: View,
  items: TimelineItem[],
  categories: Category[],
  enabled: Set<CategoryId>,
  measure: (text: string) => number,
): Band[] {
  const span = v.width / v.pxPerYear;
  const t0 = v.center - span / 2;
  const t1 = v.center + span / 2;
  const maxImp = maxImportanceFor(span);
  const byCat = sortedByCategory(items);
  const bands: Band[] = [];
  let y = AXIS_H + 8;

  for (const cat of categories) {
    if (!enabled.has(cat.id)) continue;
    const list = byCat.get(cat.id) ?? [];
    if (cat.id === 'pinned' && list.length === 0) continue;

    const rows: Array<Array<[number, number]>> = [];
    const placed: PlacedItem[] = [];
    let hidden = 0;
    let tries = 0;
    for (const it of list) {
      const e = itemEnd(it);
      if (e < t0 - span * 0.02 || it.start > t1) continue;
      // Pinned search results always show.
      if (it.importance > maxImp && cat.id !== 'pinned') {
        hidden++;
        continue;
      }
      // Once a band is full, stop measuring after a while: just count what's left.
      if (rows.length >= cat.maxRows && ++tries > 300) {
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
        if (rows.length >= cat.maxRows) {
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
    for (const p of placed) p.y = y + BAND_HEADER_H + p.row * ROW_H + (ROW_H - BAR_H) / 2;
    bands.push({ category: cat, y, height, placed, hiddenCount: hidden });
    y += height;
  }
  return bands;
}
