import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES } from './data/categories';
import { ITEMS as ITEMS1 } from './data/items';
import { ITEMS2 } from './data/items2';

const ITEMS = [...ITEMS1, ...ITEMS2];
import type { CategoryId, TimelineItem } from './data/types';
import { TimelineCanvas, type TimelineHandle } from './timeline/TimelineCanvas';
import { type BandSpec, type LayoutOptions, itemEnd, type View } from './timeline/layout';
import { shade } from './timeline/draw';
import { subOf } from './data/subcategories';
import { SubcategoryPopup, subInfo } from './components/SubcategoryPopup';
import { MIN_T, MONTH_NAMES, NOW, ago, toYMD, yearLabel, ymd, zoomLevelName } from './time';
import { Sidebar } from './components/Sidebar';
import { DetailPanel } from './components/DetailPanel';
import { DayPanel } from './components/DayPanel';
import { AboutDialog } from './components/AboutDialog';
import { reportIssueUrl } from './config';
import { SearchBar } from './components/SearchBar';
import { loadAutoItems } from './data/autoItems';

const PRESETS: Array<{ label: string; range: () => [number, number] }> = [
  { label: 'Everything (7 million years)', range: () => [MIN_T, NOW] },
  { label: 'Human evolution', range: () => [ago(4_000_000), ago(5_000)] },
  { label: 'Since farming began', range: () => [ago(13_000), NOW] },
  { label: 'Recorded history', range: () => [-3500, NOW] },
  { label: 'Ancient world', range: () => [-3200, 600] },
  { label: 'Middle Ages', range: () => [450, 1520] },
  { label: 'Early modern era', range: () => [1450, 1800] },
  { label: 'Modern era', range: () => [1750, NOW] },
  { label: '20th century', range: () => [1895, 2005] },
  { label: 'A single day: 14 March 1879', range: () => [ymd(1879, 3, 14), ymd(1879, 3, 15)] },
];

/** Below this visible span (in years) we're at day level: show only that day. */
const DAY_LEVEL_SPAN = 4 / 365.25;
/** The starting view, also used by "Zoom out & reset". */
const HOME: [number, number] = [-3500, NOW];
const ALL_ON = () => new Set(CATEGORIES.filter((c) => c.defaultOn).map((c) => c.id));

export default function App() {
  const timeline = useRef<TimelineHandle>(null);
  const [enabled, setEnabled] = useState<Set<CategoryId>>(ALL_ON);
  /** The category being explored (others are switched off), or null. */
  const [focus, setFocus] = useState<CategoryId | null>(null);
  /** Subcategories picked in the pop-up; empty = all of them. */
  const [subSel, setSubSel] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<TimelineItem | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [levelName, setLevelName] = useState('');
  const [dayKey, setDayKey] = useState<string | null>(null);
  const lastReported = useRef({ level: '', day: '' as string | null });
  const [autoItems, setAutoItems] = useState<TimelineItem[]>([]);
  const [pinned, setPinned] = useState<TimelineItem[]>([]);
  const allItems = useMemo(() => [...pinned, ...ITEMS, ...autoItems], [pinned, autoItems]);

  useEffect(() => {
    loadAutoItems(ITEMS).then(setAutoItems).catch(() => setAutoItems([]));
  }, []);

  const onViewChange = useCallback((v: View) => {
    const span = v.width / v.pxPerYear;
    const level = zoomLevelName(span);
    let day: string | null = null;
    if (span <= DAY_LEVEL_SPAN) {
      const { y, m, d } = toYMD(v.center);
      day = `${y}-${m}-${d}`;
    }
    if (level !== lastReported.current.level) {
      lastReported.current.level = level;
      setLevelName(level);
    }
    if (day !== lastReported.current.day) {
      lastReported.current.day = day;
      setDayKey(day);
    }
  }, []);

  const toggle = useCallback((id: CategoryId) => {
    setFocus(null);
    setSubSel(new Set());
    setEnabled((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const goToItem = useCallback((it: TimelineItem) => {
    const s = it.start;
    const e = itemEnd(it);
    const span = Math.max(e - s, Math.max(Math.abs(NOW - s) * 0.02, 2));
    timeline.current?.flyTo(s - span * 0.4, e + span * 0.4, it.id);
    setSelected(it);
    setSidebarOpen(false);
  }, []);

  /** Zoom into one category: switch the others off and open the subcategory pop-up. */
  const explore = useCallback((id: CategoryId) => {
    if (id === 'pinned') return;
    setFocus(id);
    setSubSel(new Set());
    setEnabled(new Set([id]));
    setSelected(null);
    setSidebarOpen(false);
    timeline.current?.scrollTop();
  }, []);

  const stopExploring = useCallback(() => {
    setFocus(null);
    setSubSel(new Set());
    setEnabled(ALL_ON());
  }, []);

  /** Zoom back out to the start and switch every category back on. */
  const resetAll = useCallback(() => {
    stopExploring();
    setSelected(null);
    timeline.current?.scrollTop();
    timeline.current?.flyTo(...HOME);
  }, [stopExploring]);

  /** Zooming into a band until it takes over: a category opens into subcategories, a subcategory is shown on its own. */
  const onGrowComplete = useCallback((id: string) => {
    if (id === 'pinned') return;
    if (!focus) explore(id as CategoryId);
    else setSubSel(new Set([id]));
  }, [focus, explore]);

  /** Zooming back out steps up one level: one subcategory → all of them → every category. */
  const onShrinkOut = useCallback((): string | null => {
    if (!focus) return null;
    if (subSel.size > 0) {
      const back = subSel.size === 1 ? [...subSel][0] : null;
      setSubSel(new Set());
      return back;
    }
    const back = focus;
    stopExploring();
    return back;
  }, [focus, subSel, stopExploring]);

  // Zooming all the way into one day shows every category for that day.
  useEffect(() => {
    if (dayKey && focus) stopExploring();
  }, [dayKey, focus, stopExploring]);

  const subs = useMemo(() => (focus ? subInfo(focus, allItems) : []), [focus, allItems]);

  const layout: LayoutOptions = useMemo(() => {
    const dayRange: [number, number] | undefined = dayKey
      ? (() => {
          const [yy, mm, dd] = dayKey.split('-').map(Number);
          const t = ymd(yy, mm, dd);
          return [t, t + 1 / 365.25] as [number, number];
        })()
      : undefined;
    if (!focus) {
      return {
        bands: CATEGORIES.filter((c) => enabled.has(c.id)),
        keyOf: (it) => it.category,
        modeKey: 'all',
        day: dayRange,
      };
    }
    const base = CATEGORIES.find((c) => c.id === focus)!;
    const shown = subs.filter((s) => subSel.size === 0 || subSel.has(s.id));
    const bands: BandSpec[] = shown.map((s, i) => ({
      id: s.id,
      name: s.name,
      // Alternate lighter and darker shades of the category colour so bands are easy to tell apart.
      color: i % 2 === 0 ? base.color : shade(base.color, 0.3),
      maxRows: shown.length === 1 ? 14 : shown.length <= 3 ? 7 : 4,
    }));
    const pinnedBand = CATEGORIES.find((c) => c.id === 'pinned')!;
    return {
      bands: [pinnedBand, ...bands],
      keyOf: (it) => (it.category === 'pinned' ? 'pinned' : it.category === focus ? subOf(it) : null),
      modeKey: `focus:${focus}`,
      day: dayRange,
    };
  }, [focus, subs, subSel, enabled, dayKey]);

  const dayItems = useMemo(() => {
    if (!layout.day) return [];
    const [a, b] = layout.day;
    return allItems.filter(
      (it) =>
        (it.startPrecision === 'day' && it.start >= a && it.start < b) ||
        (it.end !== undefined && it.endPrecision === 'day' && it.end >= a && it.end < b),
    );
  }, [layout.day, allItems]);

  const onDateJump = (value: string) => {
    const [yy, mm, dd] = value.split('-').map(Number);
    if (!yy || !mm || !dd) return;
    const t = ymd(yy, mm, dd);
    timeline.current?.flyTo(t, t + 1 / 365.25);
  };

  const dayParts = useMemo(() => (dayKey ? dayKey.split('-').map(Number) : null), [dayKey]);

  return (
    <div className="app">
      <header className="topbar">
        <button className="icon-btn menu-btn" aria-label="Show categories" onClick={() => setSidebarOpen((o) => !o)}>
          ☰
        </button>
        <h1 className="brand">Timeline of Everything</h1>
        <SearchBar
          items={allItems}
          pinnedCount={pinned.length}
          onPickItem={goToItem}
          onPickDate={(h) => timeline.current?.flyTo(h.start, h.end)}
          onPickNew={(it) => {
            setPinned((p) => [it, ...p.filter((x) => x.id !== it.id)]);
            setEnabled((e) => new Set(e).add('pinned'));
            goToItem(it);
          }}
          onClearPinned={() => {
            setPinned([]);
            if (selected?.category === 'pinned') setSelected(null);
          }}
        />
        <div className="level" title="Current level of detail">
          <span className="level-label">Showing</span> {levelName}
        </div>
        <div className="spacer" />
        <select
          className="preset"
          aria-label="Jump to an era"
          value=""
          onChange={(e) => {
            const p = PRESETS[Number(e.target.value)];
            if (p) timeline.current?.flyTo(...p.range());
          }}
        >
          <option value="" disabled>Jump to…</option>
          {PRESETS.map((p, i) => (
            <option key={p.label} value={i}>{p.label}</option>
          ))}
        </select>
        <input
          type="date"
          className="date-jump"
          aria-label="Go to a date"
          min="0001-01-01"
          onChange={(e) => onDateJump(e.target.value)}
        />
        <button
          className={`reset-btn ${focus || enabled.size < ALL_ON().size || dayKey ? 'active' : ''}`}
          onClick={resetAll}
          title="Zoom back out and show every category"
        >
          ⤢ Zoom out &amp; reset
        </button>
        <div className="zoom-btns">
          <button className="icon-btn" aria-label="Zoom out" onClick={() => timeline.current?.zoomBy(1 / 2)}>−</button>
          <button className="icon-btn" aria-label="Zoom in" onClick={() => timeline.current?.zoomBy(2)}>+</button>
        </div>
        <nav className="menu">
          <button className="link-btn" onClick={() => setAboutOpen(true)}>About &amp; sources</button>
          <a className="link-btn report" href={reportIssueUrl()} target="_blank" rel="noopener noreferrer">
            Report an inaccuracy
          </a>
        </nav>
      </header>

      <div className="main">
        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          enabled={enabled}
          onToggle={toggle}
          onSetAll={(on) => {
            setFocus(null);
            setSubSel(new Set());
            setEnabled(new Set(on ? CATEGORIES.map((c) => c.id) : []));
          }}
          items={allItems}
          focus={focus}
          onExplore={explore}
          onAbout={() => setAboutOpen(true)}
        />
        <div className="stage">
          <TimelineCanvas
            ref={timeline}
            items={allItems}
            layout={layout}
            headerHint={focus ? (subs.length > 1 && subSel.size !== 1 ? 'Only this ›' : undefined) : 'Explore ›'}
            onHeaderClick={(id) => {
              if (!focus) explore(id as CategoryId);
              else if (id !== 'pinned') setSubSel(new Set([id]));
            }}
            selectedId={selected?.id ?? null}
            onSelect={setSelected}
            onViewChange={onViewChange}
            onGrowComplete={onGrowComplete}
            onShrinkOut={onShrinkOut}
          />
          <div className="frame-glare" aria-hidden />
          <div className="hint">Scroll or pinch over a category to zoom into it · over the dates to zoom time only · drag to move</div>
          {focus && (
            <SubcategoryPopup
              category={focus}
              items={allItems}
              selected={subSel}
              onToggle={(id) =>
                setSubSel((prev) => {
                  const n = new Set(prev);
                  if (n.has(id)) n.delete(id);
                  else n.add(id);
                  return n;
                })
              }
              onOnly={(id) => setSubSel(new Set([id]))}
              onAll={() => setSubSel(new Set())}
              onPickItem={goToItem}
              onExit={stopExploring}
            />
          )}
          {dayKey && (
            <div className="day-banner">
              Showing only {dayParts && `${dayParts[2]} ${MONTH_NAMES[dayParts[1] - 1]} ${yearLabel(dayParts[0])}`}
              <button className="link-like" onClick={() => timeline.current?.zoomBy(1 / 40)}>Zoom out</button>
            </div>
          )}
          {dayParts && !selected && (
            <DayPanel
              y={dayParts[0]}
              m={dayParts[1]}
              d={dayParts[2]}
              onTimeline={dayItems}
              onPickItem={setSelected}
              onGoToDay={(t) => timeline.current?.flyTo(t, t + 1 / 365.25)}
            />
          )}
          {selected && <DetailPanel item={selected} onClose={() => setSelected(null)} onZoom={() => goToItem(selected)} />}
        </div>
      </div>
      {aboutOpen && <AboutDialog onClose={() => setAboutOpen(false)} />}
    </div>
  );
}
