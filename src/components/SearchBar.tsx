import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_BY_ID } from '../data/categories';
import type { TimelineItem } from '../data/types';
import { formatTime } from '../time';
import { type DateHit, parseDateQuery } from '../search/parseDate';
import { type WikidataHit, hitToItem, searchWikidata } from '../sources/wikidataSearch';

interface Props {
  items: TimelineItem[];
  pinnedCount: number;
  onPickItem(item: TimelineItem): void;
  onPickDate(hit: DateHit): void;
  onPickNew(item: TimelineItem): void;
  onClearPinned(): void;
}

type Option =
  | { type: 'date'; hit: DateHit }
  | { type: 'item'; item: TimelineItem }
  | { type: 'wd'; hit: WikidataHit };

function score(title: string, q: string): number {
  const t = title.toLowerCase();
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.split(/[\s(,'"-]+/).some((w) => w.startsWith(q))) return 60;
  if (t.includes(q)) return 40;
  // All words present
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1 && words.every((w) => t.includes(w))) return 30;
  return 0;
}

export function SearchBar({ items, pinnedCount, onPickItem, onPickDate, onPickNew, onClearPinned }: Props) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [wd, setWd] = useState<{ q: string; hits: WikidataHit[]; loading: boolean; error?: boolean }>({ q: '', hits: [], loading: false });
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const query = q.trim().toLowerCase();
  const dateHit = useMemo(() => parseDateQuery(q), [q]);
  const local = useMemo(() => {
    if (query.length < 2) return [];
    const scored: Array<[number, TimelineItem]> = [];
    for (const it of items) {
      const s = score(it.title, query);
      if (s) scored.push([s + (6 - it.importance) * 3 + (it.auto ? 0 : 5), it]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    return scored.slice(0, 7).map(([, it]) => it);
  }, [items, query]);

  // Look things up on Wikidata as you type (debounced)
  useEffect(() => {
    if (query.length < 3 || dateHit) {
      setWd({ q: '', hits: [], loading: false });
      return;
    }
    const ctrl = new AbortController();
    setWd((w) => ({ ...w, loading: true }));
    const timer = setTimeout(() => {
      searchWikidata(q.trim(), ctrl.signal)
        .then((hits) => setWd({ q: query, hits, loading: false }))
        .catch(() => {
          if (!ctrl.signal.aborted) setWd({ q: query, hits: [], loading: false, error: true });
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, query, dateHit]);

  const localIds = new Set(local.map((i) => i.wikidata).filter(Boolean));
  const localTitles = new Set(items.map((i) => i.wikipedia.replace(/_/g, ' ')));
  const wdHits = wd.hits.filter((h) => !localIds.has(h.qid) && !(h.wikipedia && localTitles.has(h.wikipedia) && local.some((l) => l.wikipedia.replace(/_/g, ' ') === h.wikipedia))).slice(0, 6);

  const options: Option[] = [
    ...(dateHit ? [{ type: 'date', hit: dateHit } as Option] : []),
    ...local.map((item) => ({ type: 'item', item }) as Option),
    ...wdHits.map((hit) => ({ type: 'wd', hit }) as Option),
  ];

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const choose = (o: Option) => {
    if (o.type === 'date') onPickDate(o.hit);
    else if (o.type === 'item') onPickItem(o.item);
    else onPickNew(hitToItem(o.hit));
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(options.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      const o = options[active];
      if (o) choose(o);
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  let idx = -1;
  const row = (o: Option, content: React.ReactNode) => {
    idx++;
    const i = idx;
    return (
      <li key={i}>
        <button
          className={`s-opt ${i === active ? 'active' : ''}`}
          onMouseEnter={() => setActive(i)}
          onClick={() => choose(o)}
        >
          {content}
        </button>
      </li>
    );
  };

  const showPanel = open && (query.length >= 2 || pinnedCount > 0);

  return (
    <div className="searchbar" ref={boxRef}>
      <span className="s-icon" aria-hidden>⌕</span>
      <input
        ref={inputRef}
        type="search"
        value={q}
        placeholder="Search any event, person, year or date…"
        aria-label="Search the timeline"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {showPanel && (
        <div className="s-panel" role="listbox">
          {dateHit && (
            <>
              <div className="s-head">Go to date</div>
              <ul>{row({ type: 'date', hit: dateHit }, <><span className="s-glyph">📅</span><span className="s-title">{dateHit.label}</span></>)}</ul>
            </>
          )}
          {local.length > 0 && (
            <>
              <div className="s-head">On the timeline</div>
              <ul>
                {local.map((it) =>
                  row({ type: 'item', item: it }, (
                    <>
                      <span className="dot" style={{ background: CATEGORY_BY_ID[it.category].color }} />
                      <span className="s-title">{it.title}</span>
                      <span className="s-date">{formatTime(it.start, it.startPrecision, it.circa)}</span>
                    </>
                  )),
                )}
              </ul>
            </>
          )}
          {query.length >= 3 && !dateHit && (
            <>
              <div className="s-head">
                More from Wikidata {wd.loading && <span className="s-loading">searching…</span>}
              </div>
              {wd.error && <div className="s-empty">Couldn't reach Wikidata right now.</div>}
              {!wd.loading && !wd.error && wdHits.length === 0 && wd.q === query && (
                <div className="s-empty">Nothing with a date found. Try another spelling.</div>
              )}
              <ul>
                {wdHits.map((h) =>
                  row({ type: 'wd', hit: h }, (
                    <>
                      <span className="dot" style={{ background: '#ffd666' }} />
                      <span className="s-title">{h.label}</span>
                      <span className="s-date">
                        {formatTime(h.start, h.startPrecision)}
                        {h.description ? ` · ${h.description}` : ''}
                      </span>
                    </>
                  )),
                )}
              </ul>
            </>
          )}
          {pinnedCount > 0 && (
            <button className="s-clear" onClick={() => { onClearPinned(); setOpen(false); }}>
              Clear {pinnedCount} pinned search result{pinnedCount > 1 ? 's' : ''}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
