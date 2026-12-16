import { CATEGORY_BY_ID } from '../data/categories';
import type { TimelineItem } from '../data/types';
import { formatTime, toYMD } from '../time';
import { sourcesFor } from '../sources/links';
import { reportIssueUrl } from '../config';
import { useEffect, useState } from 'react';
import { getImageInfo, largerThumb, onImagesChanged } from '../sources/images';
import { wikipediaUrl } from '../sources/links';

interface Props {
  item: TimelineItem;
  onClose(): void;
  onZoom(): void;
}

function lifespanYears(it: TimelineItem): number | null {
  if (it.kind !== 'person' || it.end === undefined) return null;
  const a = toYMD(it.start);
  const b = toYMD(it.end);
  let age = b.y - a.y;
  if (b.m < a.m || (b.m === a.m && b.d < a.d)) age--;
  return age;
}

export function DetailPanel({ item, onClose, onZoom }: Props) {
  const cat = CATEGORY_BY_ID[item.category];
  const start = formatTime(item.start, item.startPrecision, item.circa);
  const end = item.end !== undefined ? formatTime(item.end, item.endPrecision ?? item.startPrecision, item.circa) : null;
  const age = lifespanYears(item);
  const [, bump] = useState(0);
  useEffect(() => onImagesChanged(() => bump((n) => n + 1)), []);
  const pic = getImageInfo(item.wikipedia);

  let when: string;
  if (item.kind === 'person') {
    when = item.ongoing ? `Born ${start}` : `${start} – ${end}`;
  } else if (item.kind === 'period') {
    when = item.ongoing ? `${start} – present` : `${start} – ${end}`;
  } else {
    when = start;
  }

  return (
    <aside className="detail" aria-label={`Details for ${item.title}`}>
      <button className="close" aria-label="Close details" onClick={onClose}>×</button>
      {pic && (
        <figure className="d-pic" style={{ borderColor: cat.color }}>
          <img src={largerThumb(pic.thumb)} alt="" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = 'none'; }} />
          {pic.file && (
            <figcaption>
              <a href={wikipediaUrl(`File:${pic.file}`)} target="_blank" rel="noopener noreferrer">Image credit and licence</a>
            </figcaption>
          )}
        </figure>
      )}
      <div className="d-cat" style={{ color: cat.color }}>
        <span className="swatch" style={{ background: cat.color }} /> {cat.name}
      </div>
      <h2>{item.title}</h2>
      {item.auto && <div className="d-badge">Imported from Wikidata, not yet checked by hand</div>}
      <div className="d-when">
        {when}
        {age !== null && !item.circa && <span className="d-age"> (aged {age})</span>}
      </div>
      {item.summary && <p className="d-summary">{item.summary}</p>}

      <h3>Learn more</h3>
      <ul className="d-sources">
        {sourcesFor(item).map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">{s.label} ↗</a>
          </li>
        ))}
      </ul>

      <div className="d-provenance">
        <div><strong>Dates from:</strong> {item.dateSource}</div>
        {item.dateNote && <div className="d-note"><strong>Note:</strong> {item.dateNote}</div>}
      </div>

      <div className="d-actions">
        <button onClick={onZoom}>Zoom to this</button>
        <a href={reportIssueUrl(item.title, item.id)} target="_blank" rel="noopener noreferrer">Report a problem</a>
      </div>
    </aside>
  );
}
