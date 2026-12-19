import { useEffect, useMemo, useState } from 'react';
import { CATEGORY_BY_ID } from '../data/categories';
import { classifyText } from '../data/subcategories';
import type { CategoryId, TimelineItem } from '../data/types';
import { MONTH_NAMES, yearLabel, ymd } from '../time';
import {
  type DayEntry, type DayKind, type OnThisDay, dayQueryUrl, fetchDay, fetchOnThisDay,
} from '../sources/wikidata';

interface Props {
  y: number;
  m: number;
  d: number;
  /** Items on the timeline that fall on this day. */
  onTimeline: TimelineItem[];
  onPickItem(it: TimelineItem): void;
  /** Fly to a day in another year (from "this date in history"). */
  onGoToDay(t: number): void;
}

type Load<T> = { status: 'loading' } | { status: 'done'; data: T } | { status: 'error' };

function useLoad<T>(key: string, enabled: boolean, fn: (signal: AbortSignal) => Promise<T>): Load<T> {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    // Small delay so we don't query for every day while someone pans quickly.
    const timer = setTimeout(() => {
      fn(ctrl.signal)
        .then((data) => setState({ status: 'done', data }))
        .catch(() => {
          if (!ctrl.signal.aborted) setState({ status: 'error' });
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
  return state;
}

const wdLink = (e: DayEntry) => e.wikipedia ?? `https://www.wikidata.org/wiki/${e.qid}`;

export function DayPanel({ y, m, d, onTimeline, onPickItem, onGoToDay }: Props) {
  const [tab, setTab] = useState<'day' | 'history'>('day');
  const [collapsed, setCollapsed] = useState(false);
  const key = `${y}-${m}-${d}`;
  const dateText = `${d} ${MONTH_NAMES[m - 1]} ${yearLabel(y)}`;
  const ok = y >= 1;

  const births = useLoad<DayEntry[]>(`b${key}`, ok && tab === 'day', (s) => fetchDay('births', y, m, d, s));
  const deaths = useLoad<DayEntry[]>(`d${key}`, ok && tab === 'day', (s) => fetchDay('deaths', y, m, d, s));
  const events = useLoad<DayEntry[]>(`e${key}`, ok && tab === 'day', (s) => fetchDay('events', y, m, d, s));
  const history = useLoad<OnThisDay>(`h${m}-${d}`, tab === 'history', (s) => fetchOnThisDay(m, d, s));

  // Group Wikidata events into the timeline's own categories.
  const eventGroups = useMemo(() => {
    if (events.status !== 'done') return [];
    const groups = new Map<CategoryId | 'other', DayEntry[]>();
    for (const e of events.data) {
      const c = classifyText(`${e.type ?? ''} ${e.name} ${e.description ?? ''}`)?.cat ?? 'other';
      if (!groups.has(c)) groups.set(c, []);
      groups.get(c)!.push(e);
    }
    return [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [events]);

  const timelineGroups = useMemo(() => {
    const g = new Map<CategoryId, TimelineItem[]>();
    for (const it of onTimeline) {
      if (!g.has(it.category)) g.set(it.category, []);
      g.get(it.category)!.push(it);
    }
    return [...g.entries()];
  }, [onTimeline]);

  const count = (l: Load<unknown[]>) => (l.status === 'done' ? l.data.length : null);
  const status = (l: Load<unknown>) =>
    l.status === 'loading' ? <span className="muted"> · looking up…</span> : l.status === 'error' ? <span className="muted"> · couldn't reach Wikidata</span> : null;

  const entryList = (list: DayEntry[], showWhat = false) => (
    <ul className="day-list">
      {list.map((e) => (
        <li key={e.qid}>
          <a href={wdLink(e)} target="_blank" rel="noopener noreferrer">{e.name}</a>
          {(e.description || (showWhat && e.what)) && (
            <span className="b-desc"> · {showWhat && e.what && e.what !== 'happened' ? `${e.what}: ` : ''}{e.description ?? e.type}</span>
          )}
          <a className="b-src" href={`https://www.wikidata.org/wiki/${e.qid}`} target="_blank" rel="noopener noreferrer" title="Source record on Wikidata">source</a>
        </li>
      ))}
    </ul>
  );

  const otdList = (list: { year?: number; text: string; url?: string }[]) => (
    <ul className="day-list">
      {list.map((e, i) => (
        <li key={i}>
          {e.year !== undefined && (
            <button className="year-btn" title={`Zoom to ${d} ${MONTH_NAMES[m - 1]} ${e.year}`} onClick={() => onGoToDay(ymd(e.year!, m, d))}>
              {e.year < 1 ? `${1 - e.year} BCE` : e.year}
            </button>
          )}{' '}
          {e.url ? <a href={e.url} target="_blank" rel="noopener noreferrer">{e.text}</a> : e.text}
        </li>
      ))}
    </ul>
  );

  return (
    <section className={`daypanel ${collapsed ? 'collapsed' : ''}`} aria-label={`What happened on ${dateText}`}>
      <header>
        <h2>{dateText}</h2>
        <button className="icon-btn small" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? 'Expand' : 'Collapse'}>
          {collapsed ? '▴' : '▾'}
        </button>
      </header>
      {!collapsed && (
        <>
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'day'} className={tab === 'day' ? 'on' : ''} onClick={() => setTab('day')}>This day</button>
            <button role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
              {MONTH_NAMES[m - 1]} {d} in other years
            </button>
          </div>

          {tab === 'day' && (
            <>
              {!ok && <p className="muted">Exact dates aren't recorded this far back. Try "{MONTH_NAMES[m - 1]} {d} in other years".</p>}
              {timelineGroups.length > 0 && (
                <details open className="day-group">
                  <summary>On the timeline <span className="cnt">{onTimeline.length}</span></summary>
                  {timelineGroups.map(([cat, list]) => (
                    <div key={cat} className="day-sub">
                      <div className="day-subhead"><span className="swatch" style={{ background: CATEGORY_BY_ID[cat].color }} /> {CATEGORY_BY_ID[cat].name}</div>
                      <ul className="day-list">
                        {list.map((it) => (
                          <li key={it.id}><button className="link-like" onClick={() => onPickItem(it)}>{it.title}</button></li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </details>
              )}
              {ok && (
                <>
                  <details open className="day-group">
                    <summary>Events <span className="cnt">{count(events) ?? ''}</span>{status(events)}</summary>
                    {events.status === 'done' && events.data.length === 0 && <p className="muted">No dated events recorded on Wikidata for this day.</p>}
                    {eventGroups.map(([cat, list]) => (
                      <details key={cat} className="day-sub" open={eventGroups.length <= 3}>
                        <summary className="day-subhead">
                          <span className="swatch" style={{ background: cat === 'other' ? '#888' : CATEGORY_BY_ID[cat].color }} />{' '}
                          {cat === 'other' ? 'Other events' : CATEGORY_BY_ID[cat].name} <span className="cnt">{list.length}</span>
                        </summary>
                        {entryList(list, true)}
                      </details>
                    ))}
                  </details>
                  <details open className="day-group">
                    <summary>Born <span className="cnt">{count(births) ?? ''}</span>{status(births)}</summary>
                    {births.status === 'done' && (births.data.length ? entryList(births.data) : <p className="muted">No one recorded as born this day.</p>)}
                  </details>
                  <details className="day-group">
                    <summary>Died <span className="cnt">{count(deaths) ?? ''}</span>{status(deaths)}</summary>
                    {deaths.status === 'done' && (deaths.data.length ? entryList(deaths.data) : <p className="muted">No one recorded as dying this day.</p>)}
                  </details>
                  <p className="day-sources">
                    Source: Wikidata (<a href={dayQueryUrl('events' as DayKind, y, m, d)} target="_blank" rel="noopener noreferrer">events</a>,{' '}
                    <a href={dayQueryUrl('births', y, m, d)} target="_blank" rel="noopener noreferrer">births</a>,{' '}
                    <a href={dayQueryUrl('deaths', y, m, d)} target="_blank" rel="noopener noreferrer">deaths</a>), most-documented first.
                    {y < 1583 && ' Dates before 1583 are matched in the modern (Gregorian) calendar, so they can differ by days from older sources.'}
                  </p>
                </>
              )}
            </>
          )}

          {tab === 'history' && (
            <>
              {history.status === 'loading' && <p className="muted">Loading Wikipedia's "On this day"…</p>}
              {history.status === 'error' && <p className="muted">Couldn't reach Wikipedia right now.</p>}
              {history.status === 'done' && (
                <>
                  <p className="muted small">Tap a year to zoom to that day.</p>
                  {([
                    ['Highlights', history.data.selected, true],
                    ['Events', history.data.events, false],
                    ['Births', history.data.births, false],
                    ['Deaths', history.data.deaths, false],
                    ['Holidays and observances', history.data.holidays, false],
                  ] as const).map(([name, list, open]) =>
                    list.length ? (
                      <details key={name} className="day-group" open={open}>
                        <summary>{name} <span className="cnt">{list.length}</span></summary>
                        {otdList(list)}
                      </details>
                    ) : null,
                  )}
                  <p className="day-sources">
                    Source: <a href={`https://en.wikipedia.org/wiki/${MONTH_NAMES[m - 1]}_${d}`} target="_blank" rel="noopener noreferrer">Wikipedia: {MONTH_NAMES[m - 1]} {d}</a>. Also see{' '}
                    <a href={`https://www.britannica.com/on-this-day/${MONTH_NAMES[m - 1]}-${d}`} target="_blank" rel="noopener noreferrer">Britannica: On this day</a>.
                  </p>
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
