import type { CategoryId, TimelineItem } from './types';
import { NOW, type Precision } from '../time';

// Items imported automatically from Wikidata by scripts/import-wikidata.mjs.
// The file holds { groups: { [groupId]: Row[] } } where each row is:
// [qid, title, enwikiTitle, category, kind, start, startPrecision, end|null, endPrecision|null, sitelinks, description]
type Row = [string, string, string, CategoryId, TimelineItem['kind'], number, Precision, number | null, Precision | null, number, string];

// People are filed under the first role named in their description ("English footballer",
// "43rd president of the United States"); occupation lists alone are too broad.
const ROLE_WORDS: Array<[CategoryId, RegExp]> = [
  ['leaders', /\b(president|prime minister|chancellor|king|queen|emperor|empress|monarch|pharaoh|sultan|tsar|czar|shah|khan|caliph|ruler|statesman|stateswoman|politician|dictator|general|admiral|military|governor|prince|princess|duke|regent|revolutionary|activist|leader|senator)\b/],
  ['religion', /\b(philosopher|theologian|pope|saint|prophet|religious|priest|rabbi|bishop|archbishop|cardinal|monk|nun|imam|preacher|missionary|reformer|mystic|guru)\b/],
  ['science', /\b(physicist|chemist|mathematician|astronomer|biologist|scientist|physician|inventor|engineer|economist|computer|psychologist|psychoanalyst|naturalist|geologist|polymath|botanist|zoologist|geneticist|neurologist|surgeon|entrepreneur|businessman|businesswoman|programmer|logician|sociologist|anthropologist|historian|linguist)\b/],
  ['exploration', /\b(explorer|astronaut|cosmonaut|aviator|aviatrix|navigator|mountaineer|pilot)\b/],
  ['arts', /\b(writer|novelist|poet|playwright|dramatist|painter|sculptor|architect|composer|singer|musician|actor|actress|film|director|artist|author|songwriter|rapper|photographer|comedian|pianist|violinist|guitarist|conductor|dancer|filmmaker|screenwriter|television|band|cartoonist|designer|essayist|journalist)\b/],
  ['sports', /\b(footballer|soccer|player|athlete|boxer|racing|swimmer|cyclist|tennis|chess|golfer|sprinter|olympic|wrestler|skater|skier|gymnast|runner|jockey|cricketer|basketball|baseball|hockey|coach|motorcyclist|driver|martial)\b/],
];
export function roleCategory(desc: string, fallback: CategoryId): CategoryId {
  const d = desc.toLowerCase();
  let best = fallback;
  let pos = Infinity;
  for (const [cat, re] of ROLE_WORDS) {
    const m = re.exec(d);
    if (m && m.index < pos) {
      pos = m.index;
      best = cat;
    }
  }
  return best;
}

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
      category: kind === 'person' ? roleCategory(desc ?? '', category) : category,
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
