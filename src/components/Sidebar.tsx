import { useMemo, useState } from 'react';
import { CATEGORIES, CATEGORY_BY_ID } from '../data/categories';
import type { CategoryId, TimelineItem } from '../data/types';
import { formatTime } from '../time';
import { reportIssueUrl } from '../config';

interface Props {
  open: boolean;
  onClose(): void;
  enabled: Set<CategoryId>;
  onToggle(id: CategoryId): void;
  onSetAll(on: boolean): void;
  items: TimelineItem[];
  onPick(item: TimelineItem): void;
  onAbout(): void;
}

export function Sidebar({ open, onClose, enabled, onToggle, onSetAll, items, onPick, onAbout }: Props) {
  const [query, setQuery] = useState('');
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const it of items) c[it.category] = (c[it.category] ?? 0) + 1;
    return c;
  }, [items]);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return items.filter((it) => it.title.toLowerCase().includes(q)).slice(0, 12);
  }, [items, query]);

  return (
    <>
      {open && <div className="scrim" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Categories and search">
        <div className="search">
          <input
            type="search"
            placeholder="Search people and events…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search the timeline"
          />
          {results.length > 0 && (
            <ul className="results">
              {results.map((it) => (
                <li key={it.id}>
                  <button onClick={() => { onPick(it); setQuery(''); }}>
                    <span className="dot" style={{ background: CATEGORY_BY_ID[it.category].color }} />
                    <span className="r-title">{it.title}</span>
                    <span className="r-date">{formatTime(it.start, it.startPrecision, it.circa)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="cat-head">
          <h2>Categories</h2>
          <div className="cat-all">
            <button onClick={() => onSetAll(true)}>All</button>
            <button onClick={() => onSetAll(false)}>None</button>
          </div>
        </div>
        <ul className="cats">
          {CATEGORIES.map((c) => (
            <li key={c.id}>
              <label className={`cat ${enabled.has(c.id) ? 'on' : ''}`} title={c.description}>
                <input type="checkbox" checked={enabled.has(c.id)} onChange={() => onToggle(c.id)} />
                <span className="swatch" style={{ background: c.color }} />
                <span className="cat-name">{c.name}</span>
                <span className="cat-count">{counts[c.id] ?? 0}</span>
              </label>
            </li>
          ))}
        </ul>

        <div className="legend">
          <h2>Key</h2>
          <div><span className="lg-bar" /> Empire, era or event spanning time</div>
          <div><span className="lg-life" /> A person's lifespan</div>
          <div><span className="lg-diamond" /> A single event</div>
          <div><span className="lg-fade" /> Still going today</div>
        </div>

        <div className="side-links">
          <button className="link-btn" onClick={onAbout}>About &amp; sources</button>
          <a className="link-btn" href={reportIssueUrl()} target="_blank" rel="noopener noreferrer">Report an inaccuracy</a>
        </div>
      </aside>
    </>
  );
}
