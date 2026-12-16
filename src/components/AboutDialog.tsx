import { reportIssueUrl } from '../config';

export function AboutDialog({ onClose }: { onClose(): void }) {
  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="About and sources" onClick={(e) => e.stopPropagation()}>
        <button className="close" aria-label="Close" onClick={onClose}>×</button>
        <h2>About this timeline</h2>
        <p>
          A zoomable timeline of human history, from our earliest ancestors to today. Zoomed out, you see only the
          biggest events. Zoom in and more people, events and details appear. At the level of a single day, you see
          people born on that day.
        </p>
        <h3>Where the information comes from</h3>
        <ul>
          <li><strong>Wikipedia</strong>: every item links to its English Wikipedia article. Dates follow Wikipedia unless a note says otherwise.</li>
          <li><strong>Encyclopaedia Britannica</strong>: every item links to Britannica as a second, independently edited source.</li>
          <li><strong>Wikidata</strong>: the free, structured database behind Wikipedia. It powers the "born on this day" list, looked up live.</li>
        </ul>
        <p>
          The timeline does not copy these sites. It shows a title, a short summary and dates, and links out for the full story.
        </p>
        <h3>When sources disagree</h3>
        <p>
          Dates in the distant past are often estimates, and sources sometimes disagree. Where they do, we pick the
          date best supported by current scholarship and explain the choice in a note on the item. "c." means
          "about". Old dates may use the Julian calendar, as the sources do; notes say when it matters.
        </p>
        <h3>Spotted a mistake?</h3>
        <p>
          Please <a href={reportIssueUrl()} target="_blank" rel="noopener noreferrer">report an inaccuracy</a> (needs a free GitHub
          account). Each item also has a "Report a problem" link.
        </p>
        <h3>How to use it</h3>
        <ul>
          <li>Scroll the mouse wheel or pinch to zoom; drag to move; double-click to zoom into a spot.</li>
          <li>Keyboard: + and − to zoom, arrow keys to move.</li>
          <li>Turn categories on and off in the side panel.</li>
        </ul>
      </div>
    </div>
  );
}
