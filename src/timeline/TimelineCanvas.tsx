import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import type { CategoryId, TimelineItem } from '../data/types';
import { CATEGORIES } from '../data/categories';
import { MAX_T, MIN_T, NOW, makeTicks } from '../time';
import {
  AXIS_H, BAR_H, type Band, type View, layoutBands, toT, toX,
} from './layout';

export interface TimelineHandle {
  /** Animate so that [t0, t1] fills the screen. */
  flyTo(t0: number, t1: number): void;
  zoomBy(factor: number): void;
}

interface Props {
  items: TimelineItem[];
  enabled: Set<CategoryId>;
  selectedId: string | null;
  onSelect(item: TimelineItem | null): void;
  onViewChange(v: View): void;
}

const FONT = '12px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const BOLD = '600 12px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MAX_PX_PER_YEAR = 365.25 * 900; // one day ~ 900 px

interface Hit { item: TimelineItem; x: number; y: number; w: number; h: number }

export const TimelineCanvas = forwardRef<TimelineHandle, Props>(function TimelineCanvas(
  { items, enabled, selectedId, onSelect, onViewChange },
  ref,
) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef<View>({ center: 0, pxPerYear: 1, width: 800 });
  const height = useRef(600);
  const scrollY = useRef(0);
  const contentH = useRef(0);
  const hits = useRef<Hit[]>([]);
  const frame = useRef(0);
  const anim = useRef<number | null>(null);
  const initialised = useRef(false);
  const widthCache = useRef(new Map<string, number>());
  const props = useRef({ items, enabled, selectedId, onSelect, onViewChange });
  props.current = { items, enabled, selectedId, onSelect, onViewChange };

  const minPx = () => view.current.width / ((MAX_T - MIN_T) * 1.02);

  const clamp = () => {
    const v = view.current;
    v.pxPerYear = Math.min(MAX_PX_PER_YEAR, Math.max(minPx(), v.pxPerYear));
    const half = v.width / 2 / v.pxPerYear;
    const lo = MIN_T + half * 0.2;
    const hi = MAX_T - half * 0.2;
    v.center = lo > hi ? (MIN_T + MAX_T) / 2 : Math.min(hi, Math.max(lo, v.center));
    const maxScroll = Math.max(0, contentH.current - height.current + 20);
    scrollY.current = Math.min(maxScroll, Math.max(0, scrollY.current));
  };

  const draw = useCallback(() => {
    frame.current = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const v = view.current;
    const W = v.width;
    const H = height.current;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0e131d';
    ctx.fillRect(0, 0, W, H);

    const t0 = toT(v, 0);
    const t1 = toT(v, W);
    const { items, enabled, selectedId } = props.current;

    ctx.font = FONT;
    const measure = (s: string) => {
      let w = widthCache.current.get(s);
      if (w === undefined) {
        w = ctx.measureText(s).width;
        widthCache.current.set(s, w);
      }
      return w;
    };
    const bands: Band[] = layoutBands(v, items, CATEGORIES, enabled, measure);
    const last = bands[bands.length - 1];
    contentH.current = last ? last.y + last.height : AXIS_H;
    clamp();
    const sy = scrollY.current;

    // Grid + axis ticks
    const ticks = makeTicks(t0, t1, v.pxPerYear);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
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
    const newHits: Hit[] = [];
    bands.forEach((band, i) => {
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.025)';
        ctx.fillRect(0, band.y, W, band.height);
      }
      const col = band.category.color;
      ctx.fillStyle = col;
      ctx.fillRect(8, band.y + 6, 8, 8);
      ctx.font = BOLD;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.textBaseline = 'middle';
      ctx.fillText(band.category.name, 22, band.y + 10);
      if (band.hiddenCount > 0 || band.placed.length === 0) {
        const nameW = ctx.measureText(band.category.name).width;
        ctx.font = FONT;
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        const msg = band.placed.length === 0 && band.hiddenCount === 0
          ? 'nothing in this period yet'
          : `+${band.hiddenCount} more, zoom in to see`;
        ctx.fillText(msg, 30 + nameW, band.y + 10);
      }
      ctx.font = FONT;

      for (const p of band.placed) {
        const it = p.item;
        const selected = it.id === selectedId;
        const yTop = p.y;
        if (p.isPoint) {
          const cx = p.x1;
          const cy = yTop + BAR_H / 2;
          ctx.fillStyle = col;
          ctx.beginPath();
          if (it.kind === 'event') {
            ctx.moveTo(cx, cy - 6);
            ctx.lineTo(cx + 6, cy);
            ctx.lineTo(cx, cy + 6);
            ctx.lineTo(cx - 6, cy);
            ctx.closePath();
          } else {
            ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
          }
          ctx.fill();
          if (selected) {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        } else {
          const x1 = Math.max(p.x1, -10);
          const x2 = Math.min(p.x2, W + 10);
          const w = Math.max(2, x2 - x1);
          if (it.kind === 'person') {
            ctx.fillStyle = hexA(col, 0.35);
            roundRect(ctx, x1, yTop, w, BAR_H, 8);
            ctx.fill();
            ctx.strokeStyle = hexA(col, 0.9);
            ctx.lineWidth = 1.5;
            roundRect(ctx, x1, yTop, w, BAR_H, 8);
            ctx.stroke();
          } else {
            if (it.ongoing) {
              const g = ctx.createLinearGradient(x1, 0, x1 + w, 0);
              g.addColorStop(0, hexA(col, 0.85));
              g.addColorStop(0.85, hexA(col, 0.85));
              g.addColorStop(1, hexA(col, 0.2));
              ctx.fillStyle = g;
            } else {
              ctx.fillStyle = hexA(col, it.circa ? 0.7 : 0.85);
            }
            roundRect(ctx, x1, yTop, w, BAR_H, 3);
            ctx.fill();
          }
          if (selected) {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            roundRect(ctx, x1, yTop, w, BAR_H, it.kind === 'person' ? 8 : 3);
            ctx.stroke();
          }
        }
        ctx.fillStyle = p.labelInside && it.kind !== 'person' ? '#0e131d' : 'rgba(255,255,255,0.92)';
        ctx.font = p.labelInside && it.kind !== 'person' ? BOLD : FONT;
        ctx.fillText(it.title, p.labelX, yTop + BAR_H / 2 + 0.5);
        ctx.font = FONT;
        const lw = measure(it.title);
        const hx = p.isPoint ? p.x1 - 7 : Math.max(p.x1, 0);
        const hw = p.isPoint ? lw + 16 : Math.max(p.x2 - hx, p.labelInside ? 0 : p.labelX + lw - hx);
        newHits.push({ item: it, x: hx, y: yTop - 3 - sy, w: hw, h: BAR_H + 6 });
      }
    });
    ctx.restore();
    hits.current = newHits;

    // "Today" marker
    const xNow = toX(v, NOW);
    if (xNow >= 0 && xNow <= W) {
      ctx.strokeStyle = 'rgba(255, 214, 102, 0.7)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xNow + 0.5, AXIS_H);
      ctx.lineTo(xNow + 0.5, H);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Axis bar on top
    ctx.fillStyle = '#151c2a';
    ctx.fillRect(0, 0, W, AXIS_H);
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.moveTo(0, AXIS_H - 0.5);
    ctx.lineTo(W, AXIS_H - 0.5);
    ctx.stroke();
    ctx.font = FONT;
    ctx.textBaseline = 'middle';
    for (const tk of ticks) {
      const x = Math.round(toX(v, tk.t)) + 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.moveTo(x, AXIS_H - 10);
      ctx.lineTo(x, AXIS_H);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(tk.label, x + 4, AXIS_H / 2 - 2);
    }

    // Vertical scroll hint
    if (contentH.current > H) {
      const trackH = H - AXIS_H;
      const thumbH = Math.max(30, (trackH * trackH) / (contentH.current - AXIS_H + 20));
      const maxScroll = contentH.current - H + 20;
      const thumbY = AXIS_H + ((trackH - thumbH) * sy) / maxScroll;
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      roundRect(ctx, W - 6, thumbY, 4, thumbH, 2);
      ctx.fill();
    }

    props.current.onViewChange({ ...v });
  }, []);

  const requestDraw = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(draw);
  }, [draw]);

  const stopAnim = () => {
    if (anim.current) cancelAnimationFrame(anim.current);
    anim.current = null;
  };

  const zoomAt = useCallback((factor: number, x: number) => {
    const v = view.current;
    const tAt = toT(v, x);
    v.pxPerYear *= factor;
    clamp();
    v.center = tAt - (x - v.width / 2) / v.pxPerYear;
    clamp();
    requestDraw();
  }, [requestDraw]);

  const flyTo = useCallback((a: number, b: number) => {
    stopAnim();
    const v = view.current;
    const span = Math.max(b - a, 1 / 365.25);
    const targetK = Math.min(MAX_PX_PER_YEAR, Math.max(minPx(), (v.width * 0.9) / span));
    const targetC = (a + b) / 2;
    const k0 = Math.log(v.pxPerYear);
    const k1 = Math.log(targetK);
    const c0 = v.center;
    const startTime = performance.now();
    const dur = 900;
    const step = (now: number) => {
      const p = Math.min(1, (now - startTime) / dur);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      v.pxPerYear = Math.exp(k0 + (k1 - k0) * e);
      // Move the centre in proportion to how far we've zoomed so the target stays steady.
      const zoomProgress = k1 === k0 ? e : (Math.log(v.pxPerYear) - k0) / (k1 - k0);
      const mix = k1 > k0 ? Math.max(e, zoomProgress) : e;
      v.center = c0 + (targetC - c0) * Math.min(1, mix * 1.15);
      clamp();
      draw();
      anim.current = p < 1 ? requestAnimationFrame(step) : null;
    };
    anim.current = requestAnimationFrame(step);
  }, [draw]);

  useImperativeHandle(ref, () => ({
    flyTo,
    zoomBy: (f: number) => {
      stopAnim();
      zoomAt(f, view.current.width / 2);
    },
  }), [flyTo, zoomAt]);

  // Resize handling
  useEffect(() => {
    const wrap = wrapRef.current!;
    const canvas = canvasRef.current!;
    const ro = new ResizeObserver(() => {
      const r = wrap.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      canvas.style.width = `${r.width}px`;
      canvas.style.height = `${r.height}px`;
      const v = view.current;
      if (!initialised.current) {
        initialised.current = true;
        v.width = r.width;
        // Start showing the last ~6,000 years: the span of recorded history.
        v.pxPerYear = (r.width * 0.92) / 6000;
        v.center = NOW - 2900;
      } else {
        v.width = r.width;
      }
      height.current = r.height;
      clamp();
      draw();
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [draw]);

  // Redraw when data/filters/selection change
  useEffect(() => {
    requestDraw();
  }, [items, enabled, selectedId, requestDraw]);

  // Input: wheel, drag, pinch, tap, keyboard
  useEffect(() => {
    const canvas = canvasRef.current!;
    const pointers = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinchDist = 0;

    const local = (e: { clientX: number; clientY: number }) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stopAnim();
      const { x } = local(e);
      const scale = e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 300 : 1;
      const dx = e.deltaX * scale;
      const dy = e.deltaY * scale;
      if (e.shiftKey) {
        scrollY.current += dy || dx;
        clamp();
        requestDraw();
      } else if (Math.abs(dx) > Math.abs(dy)) {
        view.current.center += dx / view.current.pxPerYear;
        clamp();
        requestDraw();
      } else {
        zoomAt(Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0018)), x);
      }
    };

    const onDown = (e: PointerEvent) => {
      stopAnim();
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, local(e));
      moved = 0;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) {
        // Hover cursor
        const { x, y } = local(e);
        canvas.style.cursor = hitTest(x, y) ? 'pointer' : 'grab';
        return;
      }
      const cur = local(e);
      if (pointers.size === 1) {
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        moved += Math.abs(dx) + Math.abs(dy);
        view.current.center -= dx / view.current.pxPerYear;
        scrollY.current -= dy;
        pointers.set(e.pointerId, cur);
        clamp();
        requestDraw();
      } else if (pointers.size === 2) {
        pointers.set(e.pointerId, cur);
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = (a.x + b.x) / 2;
        if (pinchDist > 0) zoomAt(dist / pinchDist, mid);
        pinchDist = dist;
        moved += 10;
      }
    };
    const onUp = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchDist = 0;
      if (p && pointers.size === 0 && moved < 6) {
        const h = hitTest(p.x, p.y);
        props.current.onSelect(h ? h.item : null);
      }
    };
    const onDbl = (e: MouseEvent) => {
      const { x, y } = local(e);
      if (hitTest(x, y)) return;
      const v = view.current;
      const t = toT(v, x);
      const span = v.width / v.pxPerYear / 3;
      flyTo(t - span / 2, t + span / 2);
    };
    const onKey = (e: KeyboardEvent) => {
      const v = view.current;
      if (e.key === '+' || e.key === '=') zoomAt(1.5, v.width / 2);
      else if (e.key === '-' || e.key === '_') zoomAt(1 / 1.5, v.width / 2);
      else if (e.key === 'ArrowLeft') { v.center -= (v.width * 0.15) / v.pxPerYear; clamp(); requestDraw(); }
      else if (e.key === 'ArrowRight') { v.center += (v.width * 0.15) / v.pxPerYear; clamp(); requestDraw(); }
      else if (e.key === 'ArrowUp') { scrollY.current -= 60; clamp(); requestDraw(); }
      else if (e.key === 'ArrowDown') { scrollY.current += 60; clamp(); requestDraw(); }
      else return;
      e.preventDefault();
    };
    const hitTest = (x: number, y: number) => {
      if (y < AXIS_H) return null;
      for (let i = hits.current.length - 1; i >= 0; i--) {
        const h = hits.current[i];
        if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
      }
      return null;
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('dblclick', onDbl);
    canvas.addEventListener('keydown', onKey);
    return () => {
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('dblclick', onDbl);
      canvas.removeEventListener('keydown', onKey);
    };
  }, [flyTo, requestDraw, zoomAt]);

  return (
    <div ref={wrapRef} className="timeline-wrap">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        aria-label="Zoomable timeline. Scroll or pinch to zoom, drag to move, use arrow keys and plus/minus on a keyboard."
        className="timeline-canvas"
      />
    </div>
  );
});

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}


