// Search for anything — an event, person, war, invention — that isn't on the timeline yet,
// using Wikidata's free search API, and read its dates so we can zoom straight to it.
import type { TimelineItem } from '../data/types';
import { NOW, type Precision, ymd } from '../time';

export interface WikidataHit {
  qid: string;
  label: string;
  description?: string;
  wikipedia?: string;
  start: number;
  end?: number;
  startPrecision: Precision;
  endPrecision?: Precision;
  kind: TimelineItem['kind'];
  ongoing?: boolean;
}

const API = 'https://www.wikidata.org/w/api.php';

interface WdTime { time: string; precision: number }

/** Wikidata JSON time -> decimal astronomical year. Wikidata's JSON has no year 0: -44 means 44 BCE. */
export function parseWdTime(v: WdTime): { t: number; p: Precision } | null {
  const m = v.time.match(/^([+-])(\d+)-(\d\d)-(\d\d)/);
  if (!m) return null;
  let y = Number(m[2]);
  if (m[1] === '-') y = 1 - y;
  const mo = Math.max(1, Number(m[3]));
  const d = Math.max(1, Number(m[4]));
  const p = v.precision;
  if (p <= 5) {
    const yearsAgo = NOW - y;
    return { t: y, p: yearsAgo > 1e6 ? 'mya' : 'ka' };
  }
  if (p <= 7) return { t: y, p: 'century' };
  if (p === 8) return { t: y, p: 'decade' };
  if (p === 9) return { t: y, p: 'year' };
  if (p === 10) return { t: ymd(y, mo, 1), p: 'month' };
  return { t: ymd(y, mo, d), p: 'day' };
}

// Which properties to read for start and end dates, in order of preference.
const DATE_PAIRS: Array<[string, string | null, TimelineItem['kind']]> = [
  ['P569', 'P570', 'person'], // born / died
  ['P580', 'P582', 'period'], // start / end time
  ['P585', null, 'event'], // point in time
  ['P571', 'P576', 'period'], // founded / dissolved
  ['P577', null, 'event'], // publication date
  ['P575', null, 'event'], // discovered or invented
  ['P619', null, 'event'], // launch date
  ['P1191', null, 'event'], // first performance
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function firstTime(claims: any, prop: string): WdTime | null {
  const list = claims?.[prop];
  if (!list?.length) return null;
  // Prefer "preferred" rank, then the first normal one
  const best = list.find((c: any) => c.rank === 'preferred') ?? list.find((c: any) => c.rank === 'normal') ?? list[0];
  const v = best?.mainsnak?.datavalue?.value;
  return v?.time ? v : null;
}

export async function searchWikidata(query: string, signal?: AbortSignal): Promise<WikidataHit[]> {
  const sp = new URLSearchParams({
    action: 'wbsearchentities', search: query, language: 'en', uselang: 'en', type: 'item',
    limit: '10', format: 'json', origin: '*',
  });
  const r1 = await fetch(`${API}?${sp}`, { signal });
  const j1 = await r1.json();
  const ids: string[] = (j1.search ?? []).map((s: { id: string }) => s.id);
  if (!ids.length) return [];

  const gp = new URLSearchParams({
    action: 'wbgetentities', ids: ids.join('|'), props: 'claims|sitelinks|descriptions|labels',
    languages: 'en', sitefilter: 'enwiki', format: 'json', origin: '*',
  });
  const r2 = await fetch(`${API}?${gp}`, { signal });
  const j2 = await r2.json();

  const out: WikidataHit[] = [];
  for (const id of ids) {
    const e = j2.entities?.[id];
    if (!e) continue;
    for (const [sp1, ep, kind] of DATE_PAIRS) {
      const st = firstTime(e.claims, sp1);
      if (!st) continue;
      const s = parseWdTime(st);
      if (!s) continue;
      const et = ep ? firstTime(e.claims, ep) : null;
      const en = et ? parseWdTime(et) : null;
      const living = kind === 'person' && !en;
      out.push({
        qid: id,
        label: e.labels?.en?.value ?? id,
        description: e.descriptions?.en?.value,
        wikipedia: e.sitelinks?.enwiki?.title,
        start: s.t,
        startPrecision: s.p,
        end: en && en.t > s.t ? en.t : undefined,
        endPrecision: en?.p,
        kind: en && en.t > s.t ? kind : kind === 'person' ? 'person' : 'event',
        ongoing: living && NOW - s.t < 110,
      });
      break;
    }
  }
  return out;
}

export function hitToItem(h: WikidataHit): TimelineItem {
  return {
    id: `wd-${h.qid}`,
    title: h.label,
    category: 'pinned',
    kind: h.kind,
    start: h.start,
    end: h.end,
    ongoing: h.ongoing,
    startPrecision: h.startPrecision,
    endPrecision: h.endPrecision,
    importance: 1,
    summary: h.description ? capitalise(h.description) + '.' : 'Found with the timeline search.',
    wikipedia: h.wikipedia ?? h.label,
    wikidata: h.qid,
    dateSource: 'Wikidata (looked up live by your search)',
    dateNote: 'This item came from your search and has not been checked by hand.',
    auto: true,
  };
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
