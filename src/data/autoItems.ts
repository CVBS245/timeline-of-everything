import type { CategoryId, TimelineItem } from './types';
import { NOW, type Precision } from '../time';

// Items imported automatically from Wikidata by scripts/import-wikidata.mjs.
// The file holds { groups: { [groupId]: Row[] } } where each row is:
// [qid, title, enwikiTitle, category, kind, start, startPrecision, end|null, endPrecision|null, sitelinks, description]
type Row = [string, string, string, CategoryId, TimelineItem['kind'], number, Precision, number | null, Precision | null, number, string];

export function importanceFromSitelinks(n: number): TimelineItem['importance'] {
  if (n >= 200) return 2;
  if (n >= 120) return 3;
  if (n >= 70) return 4;
  return 5;
}

export async function loadAutoItems(existing: TimelineItem[]): Promise<TimelineItem[]> {
  const res = await fetch('./data/wikidata-items.json');
  if (!res.ok) return [];
  const data: { groups: Record<string, Row[]> } = await res.json();
  const rows = Object.values(data.groups ?? {}).flat();
  const seenQ = new Set(existing.map((i) => i.wikidata).filter(Boolean));
  const seenT = new Set(existing.map((i) => i.wikipedia.replace(/ /g, '_')));
  const out: TimelineItem[] = [];
  for (const r of rows) {
    const [qid, title, wiki, category, kind, start, sp, end, ep, sl, desc] = r;
    if (seenQ.has(qid) || seenT.has(wiki.replace(/ /g, '_'))) continue;
    seenQ.add(qid);
    out.push({
      id: `auto-${qid}`,
      title,
      category,
      kind,
      start,
      startPrecision: sp,
      end: end ?? undefined,
      endPrecision: ep ?? undefined,
      // No end date: a country that still exists, or a living person.
      ongoing: end === null && (kind === 'period' || (kind === 'person' && start > NOW - 105)),
      importance: importanceFromSitelinks(sl),
      summary: desc ? desc.charAt(0).toUpperCase() + desc.slice(1) + '.' : '',
      wikipedia: wiki,
      wikidata: qid,
      dateSource: 'Wikidata (imported automatically)',
      dateNote: 'Imported automatically from Wikidata and not yet checked by hand. Use "Report a problem" if something looks wrong.',
      auto: true,
      rank: sl,
    });
  }
  return out;
}
