import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import type { TimelineItem } from '../data/types';
import { MAX_T, MIN_T, NOW } from '../time';
import { AXIS_H, type Grow, type LayoutOptions, type View, toT } from './layout';
import { type BandRect, FONT, type HeaderHit, type Hit, drawScene } from './draw';
import { onImagesChanged } from '../sources/images';

export interface TimelineHandle {
  /** Animate so that [t0, t1] fills the screen. */
  flyTo(t0: number, t1: number, revealId?: string): void;
  zoomBy(factor: number): void;
  /** Scroll the bands back to the top. */
  scrollTop(): void;
}

interface Props {
  items: TimelineItem[];
  layout: LayoutOptions;
  headerHint?: string;
  selectedId: string | null;
  onSelect(item: TimelineItem | null): void;
  onHeaderClick?(bandId: string): void;
  onViewChange(v: View): void;
  /** Zooming into a band has made it take over the view. */
  onGrowComplete?(bandId: string): void;
  /**
   * Zooming back out past the start of a drill-down. Return the band to shrink back from
   * (it starts fully grown in the restored view), or null if there is nothing to go back to.
   */
  onShrinkOut?(): string | null;
}

/** How much the timeline must zoom in (as a factor) for one band to take over. */
const GROW_ZOOM = 5;
/** How far to zoom out of a drill-down before stepping back up a level. */
const SHRINK_ZOOM = 2.5;

const MAX_PX_PER_YEAR = 365.25 * 900; // one day ~ 900 px


export const TimelineCanvas = forwardRef<TimelineHandle, Props>(function TimelineCanvas(
  { items, layout, headerHint, selectedId, onSelect, onHeaderClick, onViewChange, onGrowComplete, onShrinkOut },
  ref,
) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef<View>({ center: 0, pxPerYear: 1, width: 800 });
  const height = useRef(600);
  const scrollY = useRef(0);
  const contentH = useRef(0);
  const hits = useRef<Hit[]>([]);
  const hoverId = useRef<string | null>(null);
  const frame = useRef(0);
  const anim = useRef<number | null>(null);
  const initialised = useRef(false);
  const widthCache = useRef(new Map<string, number>());
  const props = useRef({ items, layout, headerHint, selectedId, onSelect, onHeaderClick, onViewChange, onGrowComplete, onShrinkOut });
  props.current = { items, layout, headerHint, selectedId, onSelect, onHeaderClick, onViewChange, onGrowComplete, onShrinkOut };
  const bandRects = useRef<BandRect[]>([]);
  // The band being zoomed into, how far (p, 0..1), and where its top was on screen when it started.
  const grow = useRef<(Grow & { anchorTop: number }) | null>(null);
  const outAcc = useRef(0);
  const headerHits = useRef<HeaderHit[]>([]);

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
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = FONT;
    const measure = (s: string) => {
      let w = widthCache.current.get(s);
      if (w === undefined) {
        ctx.font = FONT;
        w = ctx.measureText(s).width;
        widthCache.current.set(s, w);
      }
      return w;
    };
    const { items, layout, headerHint, selectedId } = props.current;
    const res = drawScene(ctx, {
      items, layout, headerHint, selectedId, hoverId: hoverId.current, scrollY: scrollY.current,
      width: v.width, height: height.current, view: v, measure, grow: grow.current,
    }, (ch, bands) => {
      contentH.current = ch;
      // Keep the growing band under the pointer at first, then slide it up to the top as it takes over.
      const g = grow.current;
      const b = g && bands.find((x) => x.category.id === g.id);
      if (g && b) {
        const p = Math.min(1, Math.max(0, g.p));
        const top = g.anchorTop * (1 - p) + (AXIS_H + 8) * p;
        scrollY.current = b.y - top;
      }
      clamp();
      return scrollY.current;
    });
    hits.current = res.hits;
    bandRects.current = res.bands;
    headerHits.current = res.headers;
    props.current.onViewChange({ ...v });
  }, []);

  const requestDraw = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(draw);
  }, [draw]);

  const stopAnim = () => {
    if (anim.current) cancelAnimationFrame(anim.current);
    anim.current = null;
  };

  /**
   * Zooming with the pointer over a band "grows" that band: it shows more and more items
   * while the others fade. Once it has taken over, the app opens it into subcategories.
   * Zooming out reverses the steps.
   */
  const growStep = (factor: number, y?: number) => {
    const P = props.current;
    if (P.layout.day) {
      grow.current = null;
      return;
    }
    const step = Math.log(factor) / Math.log(GROW_ZOOM);
    const g = grow.current;
    if (step > 0) {
      outAcc.current = 0;
      if (!g) {
        if (y === undefined || y < AXIS_H || !P.onGrowComplete) return;
        const real = bandRects.current.filter((b) => b.id !== 'pinned');
        if (real.length < 2) return; // nothing to fade: plain time zoom
        const b = real.find((r) => y >= r.top && y < r.bottom);
        if (!b) return;
        grow.current = { id: b.id, p: step, anchorTop: Math.max(AXIS_H + 8, b.top) };
      } else {
        g.p += step;
      }
      const cur = grow.current!;
      if (cur.p >= 1) {
        grow.current = null;
        scrollY.current = 0;
        P.onGrowComplete?.(cur.id);
      }
    } else if (step < 0) {
      if (g) {
        g.p += step;
        if (g.p <= 0) grow.current = null;
        return;
      }
      if (!P.onShrinkOut) return;
      outAcc.current -= Math.log(factor);
      if (outAcc.current >= Math.log(SHRINK_ZOOM)) {
        outAcc.current = 0;
        const back = P.onShrinkOut();
        if (back) grow.current = { id: back, p: 1, anchorTop: AXIS_H + 8 };
      }
    }
  };

  const zoomAt = useCallback((factor: number, x: number, y?: number) => {
    if (y !== undefined) growStep(factor, y);
    const v = view.current;
    const tAt = toT(v, x);
    v.pxPerYear *= factor;
    clamp();
    v.center = tAt - (x - v.width / 2) / v.pxPerYear;
    clamp();
    requestDraw();
  }, [requestDraw]);

  // Scroll vertically so a given item is in view (after a fly-to).
  const reveal = (id: string) => {
    const h = hits.current.find((x) => x.item.id === id);
    if (!h) return;
    if (h.y < AXIS_H + 10 || h.y + h.h > height.current - 30) {
      scrollY.current += h.y - (AXIS_H + 50);
      clamp();
      draw();
    }
  };

  const flyTo = useCallback((a: number, b: number, revealId?: string) => {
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
      if (p >= 1 && revealId) reveal(revealId);
    };
    anim.current = requestAnimationFrame(step);
  }, [draw]);

  useImperativeHandle(ref, () => ({
    flyTo,
    zoomBy: (f: number) => {
      stopAnim();
      zoomAt(f, view.current.width / 2);
    },
    scrollTop: () => {
      grow.current = null;
      outAcc.current = 0;
      scrollY.current = 0;
      requestDraw();
    },
  }), [flyTo, zoomAt, requestDraw]);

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

  // Redraw as pictures arrive
  useEffect(() => onImagesChanged(requestDraw), [requestDraw]);

  // Redraw when data/filters/selection change
  useEffect(() => {
    const g = grow.current;
    if (g && !layout.bands.some((b) => b.id === g.id)) grow.current = null;
    requestDraw();
  }, [items, layout, headerHint, selectedId, requestDraw]);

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
      const { x, y } = local(e);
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
        zoomAt(Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0018)), x, y);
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
        const h = hitTest(x, y);
        canvas.style.cursor = h || (props.current.onHeaderClick && headerTest(x, y)) ? 'pointer' : 'grab';
        const id = h ? h.item.id : null;
        if (id !== hoverId.current) {
          hoverId.current = id;
          requestDraw();
        }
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
        if (pinchDist > 0) zoomAt(dist / pinchDist, mid, (a.y + b.y) / 2);
        pinchDist = dist;
        moved += 10;
      }
    };
    const onUp = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchDist = 0;
      if (p && pointers.size === 0 && moved < 6) {
        const hh = headerTest(p.x, p.y);
        if (hh && props.current.onHeaderClick) {
          props.current.onHeaderClick(hh.id);
          return;
        }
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
    const headerTest = (x: number, y: number) => {
      if (y < AXIS_H) return null;
      return headerHits.current.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) ?? null;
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
        aria-label="Zoomable timeline. Scroll or pinch over a category to zoom into it, over the dates to zoom in time only. Drag to move, use arrow keys and plus/minus on a keyboard."
        className="timeline-canvas"
      />
    </div>
  );
});
