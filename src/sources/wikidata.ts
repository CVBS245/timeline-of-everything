// "On this day" lookups, made live from the visitor's browser against the Wikidata Query
// Service (free, no key, CORS-enabled): people born or who died on a day, and dated events.
// Results are ranked by how many Wikipedia language editions cover them (a rough fame measure).

export interface DayEntry {
  qid: string;
  name: string;
  description?: string;
  wikipedia?: string;
  sitelinks: number;
  /** For events: the Wikidata type ("battle", "film") and what the date marks. */
  type?: string;
  what?: string;
}

const ENDPOINT = 'https://query.wikidata.org/sparql';
const cache = new Map<string, DayEntry[]>();

function pad(n: number, w = 2) {
  return String(Math.abs(n)).padStart(w, '0');
}
function dateLiteral(y: number, m: number, d: number) {
  // Wikidata's query service stores dates in the proleptic Gregorian calendar, year 0 = 1 BCE.
  const year = y < 0 ? `-${pad(y, 4)}` : pad(y, 4);
  return `"${year}-${pad(m)}-${pad(d)}T00:00:00Z"^^xsd:dateTime`;
}

export type DayKind = 'births' | 'deaths' | 'events';

export function dayQuery(kind: DayKind, y: number, m: number, d: number, limit = 60): string {
  const date = dateLiteral(y, m, d);
  if (kind === 'events') {
    return `SELECT ?p ?pLabel ?desc ?links ?article ?typeLabel ?what WHERE {
  VALUES (?prop ?what) { (wdt:P585 "happened") (wdt:P580 "began") (wdt:P582 "ended") (wdt:P577 "released") (wdt:P571 "founded") (wdt:P1191 "first performed") (wdt:P619 "launched") }
  ?p ?prop ${date} ;
     wikibase:sitelinks ?links .
  FILTER(?links >= 4)
  FILTER NOT EXISTS { ?p wdt:P31 wd:Q5 }
  OPTIONAL { ?p wdt:P31 ?type . }
  OPTIONAL { ?article schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> . }
  OPTIONAL { ?p schema:description ?desc . FILTER(LANG(?desc) = "en") }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
ORDER BY DESC(?links)
LIMIT ${limit * 3}`;
  }
  const prop = kind === 'births' ? 'P569' : 'P570';
  return `SELECT ?p ?pLabel ?desc ?links ?article WHERE {
  ?p wdt:${prop} ${date} ;
     wdt:P31 wd:Q5 ;
     wikibase:sitelinks ?links .
  OPTIONAL { ?article schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> . }
  OPTIONAL { ?p schema:description ?desc . FILTER(LANG(?desc) = "en") }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
ORDER BY DESC(?links)
LIMIT ${limit}`;
}

export function dayQueryUrl(kind: DayKind, y: number, m: number, d: number): string {
  return `https://query.wikidata.org/#${encodeURIComponent(dayQuery(kind, y, m, d))}`;
}

export async function fetchDay(kind: DayKind, y: number, m: number, d: number, signal?: AbortSignal): Promise<DayEntry[]> {
  const key = `${kind}:${y}-${m}-${d}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const url = `${ENDPOINT}?format=json&query=${encodeURIComponent(dayQuery(kind, y, m, d))}`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/sparql-results+json' } });
  if (!res.ok) throw new Error(`Wikidata responded ${res.status}`);
  const json = await res.json();
  const seen = new Set<string>();
  const out: DayEntry[] = [];
  for (const b of json.results.bindings) {
    const qid = String(b.p.value).split('/').pop()!;
    if (seen.has(qid)) continue;
    const name = b.pLabel?.value ?? qid;
    if (/^Q\d+$/.test(name)) continue; // no English name
    seen.add(qid);
    out.push({
      qid,
      name,
      description: b.desc?.value,
      wikipedia: b.article?.value,
      sitelinks: Number(b.links?.value ?? 0),
      type: b.typeLabel?.value,
      what: b.what?.value,
    });
  }
  cache.set(key, out);
  return out;
}

// ---- "This date in other years", from Wikipedia's On this day feed ----
export interface OnThisDayEntry {
  year?: number;
  text: string;
  url?: string;
}
export interface OnThisDay {
  selected: OnThisDayEntry[];
  events: OnThisDayEntry[];
  births: OnThisDayEntry[];
  deaths: OnThisDayEntry[];
  holidays: OnThisDayEntry[];
}
const otdCache = new Map<string, OnThisDay>();

export async function fetchOnThisDay(m: number, d: number, signal?: AbortSignal): Promise<OnThisDay> {
  const key = `${m}-${d}`;
  const hit = otdCache.get(key);
  if (hit) return hit;
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/${pad(m)}/${pad(d)}`, { signal });
  if (!res.ok) throw new Error(`Wikipedia responded ${res.status}`);
  const j = await res.json();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const map = (arr: any[] = []): OnThisDayEntry[] =>
    arr.map((e) => ({ year: e.year, text: e.text, url: e.pages?.[0]?.content_urls?.desktop?.page }));
  const out: OnThisDay = {
    selected: map(j.selected),
    events: map(j.events),
    births: map(j.births),
    deaths: map(j.deaths),
    holidays: map(j.holidays),
  };
  otdCache.set(key, out);
  return out;
}
