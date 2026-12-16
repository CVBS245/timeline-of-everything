import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES } from './data/categories';
import { ITEMS as ITEMS1 } from './data/items';
import { ITEMS2 } from './data/items2';

const ITEMS = [...ITEMS1, ...ITEMS2];
import type { CategoryId, TimelineItem } from './data/types';
import { TimelineCanvas, type TimelineHandle } from './timeline/TimelineCanvas';
import { itemEnd, type View } from './timeline/layout';
import { MIN_T, NOW, ago, toYMD, ymd, zoomLevelName } from './time';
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

/** Below this visible span (in years) we show the "born on this day" panel. */
const DAY_LEVEL_SPAN = 4 / 365.25;

export default function App() {
  const timeline = useRef<TimelineHandle>(null);
  const [enabled, setEnabled] = useState<Set<CategoryId>>(
    () => new Set(CATEGORIES.filter((c) => c.defaultOn).map((c) => c.id)),
  );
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
          onSetAll={(on) => setEnabled(new Set(on ? CATEGORIES.map((c) => c.id) : []))}
          items={allItems}
          onAbout={() => setAboutOpen(true)}
        />
        <div className="stage">
          <TimelineCanvas
            ref={timeline}
            items={allItems}
            enabled={enabled}
            selectedId={selected?.id ?? null}
            onSelect={setSelected}
            onViewChange={onViewChange}
          />
          <div className="frame-glare" aria-hidden />
          <div className="hint">Scroll or pinch to zoom · drag to move · tap an item for details</div>
          {dayParts && !selected && <DayPanel y={dayParts[0]} m={dayParts[1]} d={dayParts[2]} />}
          {selected && <DetailPanel item={selected} onClose={() => setSelected(null)} onZoom={() => goToItem(selected)} />}
        </div>
      </div>
      {aboutOpen && <AboutDialog onClose={() => setAboutOpen(false)} />}
    </div>
  );
}
