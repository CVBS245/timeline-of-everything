import { useMemo, useState } from 'react';
import { CATEGORY_BY_ID } from '../data/categories';
import { OTHER, subOf, subcategoryList } from '../data/subcategories';
import type { CategoryId, TimelineItem } from '../data/types';
import { formatTime } from '../time';

interface Props {
  category: CategoryId;
  items: TimelineItem[];
  /** Selected subcategories; empty = all. */
  selected: Set<string>;
  onToggle(id: string): void;
  onOnly(id: string): void;
  onAll(): void;
  onPickItem(it: TimelineItem): void;
  onExit(): void;
}

export interface SubInfo {
  id: string;
  name: string;
  total: number;
  people: TimelineItem[];
}

/** Subcategories that actually have items, with their people, most important first. */
export function subInfo(category: CategoryId, items: TimelineItem[]): SubInfo[] {
  const defs = [...subcategoryList(category), { id: OTHER, name: 'Other' }];
  const map = new Map<string, SubInfo>(defs.map((s) => [s.id, { id: s.id, name: s.name, total: 0, people: [] }]));
  for (const it of items) {
    if (it.category !== category) continue;
    const info = map.get(subOf(it))!;
    info.total++;
    if (it.kind === 'person') info.people.push(it);
  }
  for (const s of map.values()) {
    s.people.sort((a, b) => a.importance - b.importance || (b.rank ?? 0) - (a.rank ?? 0) || (a.auto ? 1 : 0) - (b.auto ? 1 : 0));
  }
  return [...map.values()].filter((s) => s.total > 0);
}

export function SubcategoryPopup({ category, items, selected, onToggle, onOnly, onAll, onPickItem, onExit }: Props) {
  const cat = CATEGORY_BY_ID[category];
  const subs = useMemo(() => subInfo(category, items), [category, items]);
  const [peopleOf, setPeopleOf] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [minimised, setMinimised] = useState(false);
  const total = subs.reduce((n, s) => n + s.total, 0);
  const people = subs.find((s) => s.id === peopleOf);
  const shownPeople = people
    ? people.people.filter((p) => !filter || p.title.toLowerCase().includes(filter.toLowerCase())).slice(0, 150)
    : [];

  return (
    <div className={`subpop ${minimised ? 'min' : ''}`} style={{ borderColor: cat.color }} role="dialog" aria-label={`Explore ${cat.name}`}>
      <header className="subpop-head" style={{ background: `linear-gradient(90deg, ${cat.color}33, transparent)` }}>
        <span className="swatch" style={{ background: cat.color }} />
        <div className="subpop-title">
          <div className="muted small">Exploring</div>
          <strong>{cat.name}</strong>
        </div>
        <button className="icon-btn small" aria-label={minimised ? 'Expand' : 'Minimise'} onClick={() => setMinimised((m) => !m)}>
          {minimised ? '▸' : '▾'}
        </button>
        <button className="icon-btn small" aria-label="Stop exploring this category" title="Show all categories again" onClick={onExit}>×</button>
      </header>

      {!minimised && !people && (
        <>
          <div className="subpop-bar">
            <button className={`chip ${selected.size === 0 ? 'on' : ''}`} onClick={onAll}>All {total.toLocaleString('en-US')}</button>
            <span className="muted small">Pick one or more. Tap "People" to browse who's in it.</span>
          </div>
          <ul className="subpop-list">
            {subs.map((s) => {
              const on = selected.size === 0 || selected.has(s.id);
              return (
                <li key={s.id} className={on ? 'on' : ''}>
                  <label>
                    <input type="checkbox" checked={selected.has(s.id)} onChange={() => onToggle(s.id)} />
                    <span className="sp-name">{s.name}</span>
                    <span className="cnt">{s.total.toLocaleString('en-US')}</span>
                  </label>
                  <button className="sp-only" onClick={() => onOnly(s.id)} title={`Show only ${s.name}`}>Only</button>
                  {s.people.length > 0 && (
                    <button className="sp-people" onClick={() => { setPeopleOf(s.id); setFilter(''); }}>
                      People {s.people.length} ›
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {!minimised && people && (
        <div className="subpop-people">
          <button className="link-like back" onClick={() => setPeopleOf(null)}>‹ All {cat.name.toLowerCase()}</button>
          <h3>{people.name}: people</h3>
          <input
            type="search"
            placeholder={`Find someone in ${people.name}…`}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter people"
          />
          <ul>
            {shownPeople.map((p) => (
              <li key={p.id}>
                <button onClick={() => { onOnly(people.id); onPickItem(p); }}>
                  <span className="pp-name">{p.title}</span>
                  <span className="pp-meta">
                    {formatTime(p.start, p.startPrecision, p.circa)}
                    {p.summary ? ` · ${p.summary.replace(/\.$/, '')}` : ''}
                  </span>
                </button>
              </li>
            ))}
            {shownPeople.length === 0 && <li className="muted small">No one matches.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
