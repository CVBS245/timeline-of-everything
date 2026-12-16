import type { Category, CategoryId, TimelineItem } from '../data/types';
import { NOW } from '../time';

export interface View {
  /** Time at the horizontal centre of the canvas. */
  center: number;
  /** Zoom: pixels per year. */
  pxPerYear: number;
  width: number;
}

export const AXIS_H = 44;
export const BAND_HEADER_H = 20;
export const ROW_H = 24;
export const BAR_H = 16;
const GAP = 8;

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
  if (spanYears > 15_000) return 3;
  if (spanYears > 1_500) return 4;
  return 5;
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
  const bands: Band[] = [];
  let y = AXIS_H + 6;

  for (const cat of categories) {
    if (!enabled.has(cat.id)) continue;
    const candidates = items.filter((it) => {
      if (it.category !== cat.id) return false;
      const e = itemEnd(it);
      // Allow a margin so labels of items just off-screen to the left still count.
      return e >= t0 - span * 0.02 && it.start <= t1;
    });
    candidates.sort((a, b) => {
      // Importance first, then longer things first so big periods anchor the top rows.
      if (a.importance !== b.importance) return a.importance - b.importance;
      return itemEnd(b) - b.start - (itemEnd(a) - a.start);
    });

    const rows: Array<Array<[number, number]>> = [];
    const placed: PlacedItem[] = [];
    let hidden = 0;
    for (const it of candidates) {
      if (it.importance > maxImp) {
        hidden++;
        continue;
      }
      const x1 = toX(v, it.start);
      const x2 = toX(v, itemEnd(it));
      const isPoint = it.kind === 'event' || x2 - x1 < 4;
      const lw = measure(it.title);
      let extent: [number, number];
      let labelX: number;
      let labelInside = false;
      if (isPoint) {
        labelX = x1 + 8;
        extent = [x1 - 6, x1 + 8 + lw];
        // Near the right edge, put the label on the left so it stays readable.
        if (labelX + lw > v.width - 4 && x1 - 8 - lw >= 0) {
          labelX = x1 - 8 - lw;
          extent = [labelX, x1 + 6];
        }
      } else {
        const visStart = Math.max(x1, 0);
        const visEnd = Math.min(x2, v.width);
        if (visEnd - visStart >= lw + 14) {
          labelInside = true;
          labelX = visStart + 6;
          extent = [x1, x2];
        } else {
          labelX = Math.max(x2, visStart) + 6;
          extent = [x1, labelX + lw];
          if (labelX + lw > v.width - 4 && x1 - 6 - lw >= 0) {
            labelX = x1 - 6 - lw;
            extent = [labelX, x2];
          }
        }
      }
      // Skip items whose whole drawn extent is off screen.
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
    const height = rows.length === 0 ? BAND_HEADER_H + 8 : BAND_HEADER_H + rows.length * ROW_H + 8;
    for (const p of placed) p.y = y + BAND_HEADER_H + p.row * ROW_H + (ROW_H - BAR_H) / 2;
    bands.push({ category: cat, y, height, placed, hiddenCount: hidden });
    y += height;
  }
  return bands;
}
