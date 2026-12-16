import type { Precision } from '../time';

export type CategoryId =
  | 'pinned'
  | 'evolution'
  | 'empires'
  | 'leaders'
  | 'religion'
  | 'science'
  | 'exploration'
  | 'wars'
  | 'arts'
  | 'sports'
  | 'disasters';

export interface Category {
  id: CategoryId;
  name: string;
  color: string;
  description: string;
  /** How many rows this band can use before items are hidden until you zoom in. */
  maxRows: number;
  defaultOn: boolean;
}

export interface SourceLink {
  label: string;
  url: string;
}

export interface TimelineItem {
  id: string;
  title: string;
  category: CategoryId;
  /** 'person' items are lifespans (birth to death). */
  kind: 'event' | 'period' | 'person';
  start: number;
  /** Omit for a single moment. Use NOW-based value or `ongoing: true` for things still going. */
  end?: number;
  ongoing?: boolean;
  startPrecision: Precision;
  endPrecision?: Precision;
  /** Date is approximate ("c."). */
  circa?: boolean;
  /** 1 = shown even fully zoomed out ... 5 = only shown when zoomed in close. */
  importance: 1 | 2 | 3 | 4 | 5;
  summary: string;
  /** Wikipedia article title (English), used to build the link. */
  wikipedia: string;
  /** Wikidata Q-id, when known. */
  wikidata?: string;
  /** Extra outside sources beyond Wikipedia/Britannica. */
  extraSources?: SourceLink[];
  /** Which source the dates shown here were taken from. */
  dateSource: string;
  /** Where sources disagree, what they say and why we chose what we did. */
  dateNote?: string;
  /** Imported automatically from Wikidata rather than hand-checked. */
  auto?: boolean;
  /** How well known it is (number of Wikipedia language editions), used to rank items. */
  rank?: number;
}
