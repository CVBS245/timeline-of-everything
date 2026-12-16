import type { SourceLink, TimelineItem } from '../data/types';

export function wikipediaUrl(title: string): string {
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_')).replace(/%2F/g, '/')}`;
}
export function britannicaSearchUrl(query: string): string {
  return `https://www.britannica.com/search?query=${encodeURIComponent(query)}`;
}
export function wikidataUrl(qid: string): string {
  return `https://www.wikidata.org/wiki/${qid}`;
}

/** All outside sources for an item, most useful first. */
export function sourcesFor(item: TimelineItem): SourceLink[] {
  const plain = item.wikipedia.replace(/_/g, ' ').replace(/\s*\(.*\)$/, '');
  const links: SourceLink[] = [
    { label: 'Wikipedia', url: wikipediaUrl(item.wikipedia) },
    { label: 'Britannica', url: britannicaSearchUrl(plain) },
  ];
  if (item.wikidata) links.push({ label: 'Wikidata (structured facts)', url: wikidataUrl(item.wikidata) });
  return links.concat(item.extraSources ?? []);
}
