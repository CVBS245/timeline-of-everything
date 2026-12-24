import type { TimelineItem } from '../data/types';
import { ERAS } from '../data/eras';
import { NOW, makeTicks } from '../time';
import { getImage } from '../sources/images';
import {
  AXIS_H, BAR_H, BAND_HEADER_H, ERA_H, TICK_H, type Band, type Grow, type LayoutOptions, type View, layoutBands, toT, toX,
} from './layout';

export const FONT = '13px "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const BOLD = '600 13px "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const HEAD = '600 12px "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SMALL = '11px "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export interface Hit { item: TimelineItem; x: number; y: number; w: number; h: number }
/** A clickable band header (screen coordinates). */
export interface HeaderHit { id: string; x: number; y: number; w: number; h: number }

export interface Scene {
  items: TimelineItem[];
  layout: LayoutOptions;
  /** Show an "explore" hint on band headers. */
  headerHint?: string;
  selectedId: string | null;
  hoverId: string | null;
  scrollY: number;
  width: number;
  height: number;
  view: View;
  measure(s: string): number;
  grow?: Grow | null;
}

/** Where a band sits on screen, for working out which band the pointer is over. */
export interface BandRect { id: string; top: number; bottom: number }

export interface DrawResult { hits: Hit[]; headers: HeaderHit[]; bands: BandRect[]; contentH: number }

/** Draws one frame of the timeline. */
export function drawScene(ctx: CanvasRenderingContext2D, s: Scene, clampScroll: (contentH: number, bands: Band[]) => number): DrawResult {
  const v = s.view;
  const W = s.width;
  const H = s.height;

  // Background: deep night gradient with a soft vignette.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#121a29');
  bg.addColorStop(1, '#0a0e16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const t0 = toT(v, 0);
  const t1 = toT(v, W);

  ctx.font = FONT;
  const bands: Band[] = layoutBands(v, s.items, s.layout, s.measure, s.grow);
  const last = bands[bands.length - 1];
  const contentH = last ? last.y + last.height : AXIS_H;
  const sy = clampScroll(contentH, bands);

  // Era tints behind everything
  for (const era of ERAS) {
    if (era.end < t0 || era.start > t1) continue;
    const x1 = Math.max(0, toX(v, era.start));
    const x2 = Math.min(W, toX(v, era.end));
    ctx.fillStyle = hexA(era.color, 0.18);
    ctx.fillRect(x1, AXIS_H, x2 - x1, H - AXIS_H);
  }

  // Grid lines
  const ticks = makeTicks(t0, t1, v.pxPerYear);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (const tk of ticks) {
    const x = Math.round(toX(v, tk.t)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, AXIS_H);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  // Bands (scrolled), clipped below the axis
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, AXIS_H, W, H - AXIS_H);
  ctx.clip();
  ctx.translate(0, -sy);
  const hits: Hit[] = [];
  const headers: HeaderHit[] = [];
  for (const band of bands) {
    ctx.globalAlpha = band.alpha;
    const hw = drawBandHeader(ctx, band, W, s.headerHint);
    headers.push({ id: band.category.id, x: 0, y: band.y - sy, w: hw, h: BAND_HEADER_H });
    for (const p of band.placed) {
      const it = p.item;
      const col = band.category.color;
      const selected = it.id === s.selectedId;
      const hover = it.id === s.hoverId;
      const img = getImage(it.wikipedia);
      const yTop = p.y;
      const cy = yTop + BAR_H / 2;
      const R = BAR_H / 2;

      if (p.isPoint) {
        drawMedallion(ctx, p.x1, cy, R, col, img, it.kind, selected || hover);
      } else {
        const x1 = Math.max(p.x1, -40);
        const x2 = Math.min(p.x2, W + 40);
        const w = Math.max(2, x2 - x1);
        drawBar(ctx, x1, yTop, w, BAR_H, col, it, img, selected || hover);
        // Picture chip pinned to the visible start of the bar
        const chipX = Math.max(p.x1, 0) + R + 1;
        if (w > BAR_H + 4 && chipX + R < p.x2) drawMedallion(ctx, chipX, cy, R - 2, col, img, it.kind, false, true);
      }

      // Label
      ctx.textBaseline = 'middle';
      if (p.labelInside) {
        ctx.font = BOLD;
        ctx.fillStyle = it.kind === 'person' ? '#ffffff' : 'rgba(10,14,22,0.92)';
        if (it.kind !== 'person') {
          ctx.shadowColor = 'rgba(255,255,255,0.25)';
          ctx.shadowBlur = 0;
        }
        ctx.fillText(it.title, p.labelX, cy + 0.5);
      } else {
        ctx.font = FONT;
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 4;
        ctx.fillStyle = selected ? '#ffffff' : 'rgba(236,240,247,0.94)';
        ctx.fillText(it.title, p.labelX, cy + 0.5);
        ctx.shadowBlur = 0;
      }
      ctx.shadowColor = 'transparent';
      ctx.font = FONT;
      const lw = s.measure(it.title);
      const left = p.isPoint ? Math.min(p.x1 - R, p.labelX) : Math.max(Math.min(p.x1, p.labelX), 0);
      const right = p.isPoint ? Math.max(p.x1 + R, p.labelX + lw) : Math.max(p.x2, p.labelX + lw);
      hits.push({ item: it, x: left, y: yTop - 4 - sy, w: right - left, h: BAR_H + 8 });
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // "Today" marker
  const xNow = toX(v, NOW);
  if (xNow >= 0 && xNow <= W) {
    ctx.strokeStyle = 'rgba(255, 214, 102, 0.75)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(xNow + 0.5, AXIS_H);
    ctx.lineTo(xNow + 0.5, H);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawAxis(ctx, v, ticks, W, t0, t1);

  // Soft inner shadow under the axis for depth
  const sh = ctx.createLinearGradient(0, AXIS_H, 0, AXIS_H + 14);
  sh.addColorStop(0, 'rgba(0,0,0,0.45)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, AXIS_H, W, 14);

  // Vertical scroll indicator
  if (contentH > H) {
    const trackH = H - AXIS_H - 8;
    const thumbH = Math.max(30, (trackH * trackH) / (contentH - AXIS_H + 20));
    const maxScroll = contentH - H + 20;
    const thumbY = AXIS_H + 4 + ((trackH - thumbH) * sy) / maxScroll;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, W - 7, thumbY, 4, thumbH, 2);
    ctx.fill();
  }

  const rects = bands.map((b) => ({ id: b.category.id, top: b.y - sy, bottom: b.y + b.height - sy }));
  return { hits, headers, bands: rects, contentH };
}

function drawBandHeader(ctx: CanvasRenderingContext2D, band: Band, W: number, hint?: string): number {
  const col = band.category.color;
  // A faint wash of the category colour so bands read as separate shelves.
  const g = ctx.createLinearGradient(0, band.y, 0, band.y + band.height);
  g.addColorStop(0, hexA(col, 0.09));
  g.addColorStop(1, hexA(col, 0.015));
  ctx.fillStyle = g;
  ctx.fillRect(0, band.y, W, band.height);
  ctx.fillStyle = hexA(col, 0.35);
  ctx.fillRect(0, band.y + band.height - 1, W, 1);

  ctx.fillStyle = col;
  roundRect(ctx, 10, band.y + 7, 10, 10, 3);
  ctx.fill();
  ctx.font = HEAD;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const name = band.category.name.toUpperCase();
  ctx.fillText(name, 28, band.y + 12.5);
  let nameW = ctx.measureText(name).width;
  let headerW = 28 + nameW + 8;
  if (hint && band.category.id !== 'pinned') {
    // A small "Explore ›" pill that invites a click on the header
    ctx.font = SMALL;
    const tw = ctx.measureText(hint).width;
    const px = 28 + nameW + 10;
    roundRect(ctx, px, band.y + 4, tw + 14, 17, 8.5);
    ctx.fillStyle = hexA(col, 0.22);
    ctx.fill();
    ctx.strokeStyle = hexA(col, 0.7);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillText(hint, px + 7, band.y + 12.5);
    nameW += tw + 24;
    headerW = px + tw + 18;
  }
  if (band.hiddenCount > 0 || band.placed.length === 0) {
    ctx.font = SMALL;
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    const msg = band.placed.length === 0 && band.hiddenCount === 0
      ? 'nothing here yet'
      : `+${band.hiddenCount.toLocaleString('en-US')} more, zoom in to see`;
    ctx.fillText(msg, 38 + nameW, band.y + 12.5);
  }
  return headerW;
}

function drawBar(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  col: string, it: TimelineItem, img: HTMLImageElement | null, highlight: boolean,
) {
  const r = it.kind === 'person' ? h / 2 : 6;
  // Drop shadow for depth
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = it.kind === 'person' ? shade(col, -0.55) : shade(col, -0.15);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  // Picture as a faded backdrop across wide bars
  if (img && w > 140) {
    const ih = h;
    const iw = Math.max(w * 0.5, (img.width / img.height) * ih);
    const ix = x + w - iw;
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * (it.kind === 'person' ? 0.45 : 0.4);
    ctx.drawImage(img, ix, y - (iw / img.width * img.height - ih) / 2, iw, (iw / img.width) * img.height);
    ctx.globalAlpha = a0;
    const fade = ctx.createLinearGradient(ix, 0, ix + iw * 0.6, 0);
    const base = it.kind === 'person' ? shade(col, -0.55) : shade(col, -0.15);
    fade.addColorStop(0, base);
    fade.addColorStop(1, hexA(base, 0));
    ctx.fillStyle = fade;
    ctx.fillRect(ix, y, iw * 0.6 + 1, h);
  }
  // Glossy top highlight + darker bottom = a rounded, 3-D look
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  if (it.kind === 'person') {
    g.addColorStop(0, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0.25)');
  } else {
    g.addColorStop(0, 'rgba(255,255,255,0.45)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0.28)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // Ongoing things fade out at "today"
  if (it.ongoing) {
    const f = ctx.createLinearGradient(x + w - 60, 0, x + w, 0);
    f.addColorStop(0, 'rgba(10,14,22,0)');
    f.addColorStop(1, 'rgba(10,14,22,0.85)');
    ctx.fillStyle = f;
    ctx.fillRect(x + w - 60, y, 60, h);
  }
  ctx.restore();

  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.lineWidth = highlight ? 2 : 1;
  ctx.strokeStyle = highlight ? '#ffffff' : it.kind === 'person' ? hexA(col, 0.95) : hexA(shade(col, 0.35), 0.9);
  if (it.circa && !highlight) ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** A round picture medallion with a coloured ring; a diamond/dot when there's no picture yet. */
function drawMedallion(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, col: string,
  img: HTMLImageElement | null, kind: TimelineItem['kind'], highlight: boolean, inBar = false,
) {
  ctx.save();
  if (!inBar) {
    // Glow
    const glow = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.7);
    glow.addColorStop(0, hexA(col, highlight ? 0.55 : 0.35));
    glow.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(cx - R * 1.8, cy - R * 1.8, R * 3.6, R * 3.6);
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = shade(col, -0.45);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  if (img) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R - 1.5, 0, Math.PI * 2);
    ctx.clip();
    const s = Math.max((2 * R) / img.width, (2 * R) / img.height);
    const w = img.width * s;
    const h = img.height * s;
    // Portraits: bias towards the top, where faces usually are
    const dy = kind === 'person' ? -(h - 2 * R) * 0.3 : -(h - 2 * R) / 2;
    ctx.drawImage(img, cx - w / 2, cy - R + dy, w, h);
    const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    ctx.restore();
  } else {
    // Placeholder glyph until the picture arrives
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, 1, cx, cy, R);
    g.addColorStop(0, shade(col, 0.45));
    g.addColorStop(1, shade(col, -0.2));
    ctx.fillStyle = g;
    ctx.beginPath();
    if (kind === 'event') {
      const d = R * 0.55;
      ctx.moveTo(cx, cy - d);
      ctx.lineTo(cx + d, cy);
      ctx.lineTo(cx, cy + d);
      ctx.lineTo(cx - d, cy);
      ctx.closePath();
    } else {
      ctx.arc(cx, cy, R * 0.45, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R - 0.75, 0, Math.PI * 2);
  ctx.lineWidth = highlight ? 2.5 : 1.75;
  ctx.strokeStyle = highlight ? '#ffffff' : col;
  ctx.stroke();
  ctx.restore();
}

function drawAxis(ctx: CanvasRenderingContext2D, v: View, ticks: { t: number; label: string }[], W: number, t0: number, t1: number) {
  const g = ctx.createLinearGradient(0, 0, 0, AXIS_H);
  g.addColorStop(0, '#1d2638');
  g.addColorStop(1, '#141b29');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, AXIS_H);

  ctx.font = FONT;
  ctx.textBaseline = 'middle';
  for (const tk of ticks) {
    const x = Math.round(toX(v, tk.t)) + 0.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(x, TICK_H - 9);
    ctx.lineTo(x, TICK_H);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(tk.label, x + 5, TICK_H / 2 - 1);
  }

  // Era strip
  ctx.font = SMALL;
  for (const era of ERAS) {
    if (era.end < t0 || era.start > t1) continue;
    const x1 = Math.max(0, toX(v, era.start));
    const x2 = Math.min(W, toX(v, era.end));
    const eg = ctx.createLinearGradient(0, TICK_H, 0, AXIS_H);
    eg.addColorStop(0, shade(era.color, 0.25));
    eg.addColorStop(1, era.color);
    ctx.fillStyle = eg;
    ctx.fillRect(x1, TICK_H, x2 - x1, ERA_H);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x2 - 1, TICK_H, 1, ERA_H);
    const tw = ctx.measureText(era.name).width;
    if (x2 - x1 > tw + 12) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const lx = Math.min(Math.max(x1 + 6, 6), x2 - tw - 6);
      ctx.fillText(era.name, lx, TICK_H + ERA_H / 2);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, AXIS_H - 1, W, 1);
}

export function hexA(hex: string, a: number): string {
  if (hex.startsWith('rgb')) return hex.replace(/rgba?\(([^,]+),([^,]+),([^,)]+)(,[^)]+)?\)/, `rgba($1,$2,$3,${a})`);
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Lighten (amt > 0) or darken (amt < 0) a hex colour; returns rgb(). */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  } else {
    r *= 1 + amt;
    g *= 1 + amt;
    b *= 1 + amt;
  }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
