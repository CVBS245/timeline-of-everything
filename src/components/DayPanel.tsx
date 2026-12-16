import { useEffect, useState } from 'react';
import { MONTH_NAMES, yearLabel } from '../time';
import { type Birth, birthsQueryUrl, fetchBirths } from '../sources/wikidata';

interface Props { y: number; m: number; d: number }

type State =
  | { status: 'loading' }
  | { status: 'done'; births: Birth[] }
  | { status: 'error'; message: string };

export function DayPanel({ y, m, d }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [collapsed, setCollapsed] = useState(false);
  const monthDay = `${MONTH_NAMES[m - 1]}_${d}`;
  const dateText = `${d} ${MONTH_NAMES[m - 1]} ${yearLabel(y)}`;

  useEffect(() => {
    if (y < 1) {
      setState({ status: 'done', births: [] });
      return;
    }
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    // Small delay so we don't query for every day while someone is panning quickly.
    const timer = setTimeout(() => {
      fetchBirths(y, m, d, ctrl.signal)
        .then((births) => setState({ status: 'done', births }))
        .catch((err) => {
          if (ctrl.signal.aborted) return;
          setState({ status: 'error', message: String(err.message ?? err) });
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [y, m, d]);

  return (
    <section className={`daypanel ${collapsed ? 'collapsed' : ''}`} aria-label={`People born on ${dateText}`}>
      <header>
        <h2>Born on {dateText}</h2>
        <button className="icon-btn small" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? 'Expand' : 'Collapse'}>
          {collapsed ? '▴' : '▾'}
        </button>
      </header>
      {!collapsed && (
        <>
          {y < 1 && <p className="muted">Exact birth dates are not recorded for people born before 1 CE.</p>}
          {state.status === 'loading' && y >= 1 && <p className="muted">Looking up Wikidata…</p>}
          {state.status === 'error' && (
            <p className="muted">
              Couldn't reach Wikidata ({state.message}). Try the links below instead.
            </p>
          )}
          {state.status === 'done' && y >= 1 && state.births.length === 0 && (
            <p className="muted">Wikidata has no one recorded as born on this exact day.</p>
          )}
          {state.status === 'done' && state.births.length > 0 && (
            <ol className="births">
              {state.births.map((b) => (
                <li key={b.qid}>
                  <a href={b.wikipedia ?? `https://www.wikidata.org/wiki/${b.qid}`} target="_blank" rel="noopener noreferrer">
                    {b.name}
                  </a>
                  {b.description && <span className="b-desc"> · {b.description}</span>}
                  <a className="b-src" href={`https://www.wikidata.org/wiki/${b.qid}`} target="_blank" rel="noopener noreferrer" title="Source record on Wikidata">
                    source
                  </a>
                </li>
              ))}
            </ol>
          )}
          <p className="day-sources">
            Source: <a href={birthsQueryUrl(y, m, d)} target="_blank" rel="noopener noreferrer">Wikidata query</a>, most-documented people first.
            Also see{' '}
            <a href={`https://en.wikipedia.org/wiki/${monthDay}#Births`} target="_blank" rel="noopener noreferrer">Wikipedia: {MONTH_NAMES[m - 1]} {d}</a>
            {' '}and{' '}
            <a href={`https://www.britannica.com/on-this-day/${MONTH_NAMES[m - 1]}-${d}`} target="_blank" rel="noopener noreferrer">Britannica: On this day</a>.
            {y < 1583 && ' Dates before 1583 are matched in the modern (Gregorian) calendar, so they can differ by days from the Julian dates in older sources.'}
          </p>
        </>
      )}
    </section>
  );
}
