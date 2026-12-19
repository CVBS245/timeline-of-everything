import { useMemo } from 'react';
import { CATEGORIES } from '../data/categories';
import type { CategoryId, TimelineItem } from '../data/types';
import { reportIssueUrl } from '../config';

interface Props {
  open: boolean;
  onClose(): void;
  enabled: Set<CategoryId>;
  onToggle(id: CategoryId): void;
  onSetAll(on: boolean): void;
  items: TimelineItem[];
  focus: CategoryId | null;
  onExplore(id: CategoryId): void;
  onAbout(): void;
}

export function Sidebar({ open, onClose, enabled, onToggle, onSetAll, items, focus, onExplore, onAbout }: Props) {
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const it of items) c[it.category] = (c[it.category] ?? 0) + 1;
    return c;
  }, [items]);

  return (
    <>
      {open && <div className="scrim" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Categories and search">
        <div className="cat-head">
          <h2>Categories</h2>
          <div className="cat-all">
            <button onClick={() => onSetAll(true)}>All</button>
            <button onClick={() => onSetAll(false)}>None</button>
          </div>
        </div>
        <ul className="cats">
          {CATEGORIES.filter((c) => c.id !== 'pinned').map((c) => (
            <li key={c.id}>
              <label className={`cat ${enabled.has(c.id) ? 'on' : ''}`} title={c.description}>
                <input type="checkbox" checked={enabled.has(c.id)} onChange={() => onToggle(c.id)} />
                <span className="swatch" style={{ background: c.color }} />
                <span className="cat-name">{c.name}</span>
                <span className="cat-count">{(counts[c.id] ?? 0).toLocaleString('en-US')}</span>
              </label>
              <button
                className={`explore-btn ${focus === c.id ? 'on' : ''}`}
                onClick={() => onExplore(c.id)}
                title={`Zoom into ${c.name}: hide other categories and pick subcategories`}
                aria-label={`Explore ${c.name}`}
              >
                Explore ›
              </button>
            </li>
          ))}
        </ul>

        <div className="legend">
          <h2>Key</h2>
          <div><span className="lg-bar" /> Empire, era or event spanning time</div>
          <div><span className="lg-life" /> A person's lifespan</div>
          <div><span className="lg-diamond" /> A single event</div>
          <div><span className="lg-fade" /> Still going today</div>
          <div><span className="lg-dash" /> Dates are approximate</div>
        </div>

        <div className="side-links">
          <button className="link-btn" onClick={onAbout}>About &amp; sources</button>
          <a className="link-btn" href={reportIssueUrl()} target="_blank" rel="noopener noreferrer">Report an inaccuracy</a>
        </div>
      </aside>
    </>
  );
}
