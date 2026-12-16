// "Born on this day" lookups, made live from the visitor's browser against the
// Wikidata Query Service (free, no key, CORS-enabled). Results are ranked by how many
// Wikipedia language editions have an article about the person, as a rough fame measure.

export interface Birth {
  qid: string;
  name: string;
  description?: string;
  wikipedia?: string;
  sitelinks: number;
}

const ENDPOINT = 'https://query.wikidata.org/sparql';
const cache = new Map<string, Birth[]>();

function pad(n: number, w = 2) {
  return String(Math.abs(n)).padStart(w, '0');
}

export function birthsQuery(y: number, m: number, d: number, limit = 40): string {
  // Wikidata stores dates normalised to the proleptic Gregorian calendar, with year 0 = 1 BCE.
  const year = y < 0 ? `-${pad(y, 4)}` : pad(y, 4);
  const date = `${year}-${pad(m)}-${pad(d)}T00:00:00Z`;
  return `SELECT ?p ?pLabel ?desc ?links ?article WHERE {
  ?p wdt:P569 "${date}"^^xsd:dateTime ;
     wdt:P31 wd:Q5 ;
     wikibase:sitelinks ?links .
  OPTIONAL { ?article schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> . }
  OPTIONAL { ?p schema:description ?desc . FILTER(LANG(?desc) = "en") }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
ORDER BY DESC(?links)
LIMIT ${limit}`;
}

export function birthsQueryUrl(y: number, m: number, d: number): string {
  return `https://query.wikidata.org/#${encodeURIComponent(birthsQuery(y, m, d))}`;
}

export async function fetchBirths(y: number, m: number, d: number, signal?: AbortSignal): Promise<Birth[]> {
  const key = `${y}-${m}-${d}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const url = `${ENDPOINT}?format=json&query=${encodeURIComponent(birthsQuery(y, m, d))}`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/sparql-results+json' } });
  if (!res.ok) throw new Error(`Wikidata responded ${res.status}`);
  const json = await res.json();
  const seen = new Set<string>();
  const out: Birth[] = [];
  for (const b of json.results.bindings) {
    const qid = String(b.p.value).split('/').pop()!;
    if (seen.has(qid)) continue;
    seen.add(qid);
    out.push({
      qid,
      name: b.pLabel?.value ?? qid,
      description: b.desc?.value,
      wikipedia: b.article?.value,
      sitelinks: Number(b.links?.value ?? 0),
    });
  }
  cache.set(key, out);
  return out;
}
