# Architecture and build plan

## Architecture

- **Time model:** every date is a decimal year (2024.5 = mid-2024; 0 = 1 BCE; negative = earlier). The calendar uses the proleptic Gregorian calendar.
- **Renderer:** `src/timeline/TimelineCanvas.tsx` draws the axis, bands and items on a canvas, and handles wheel, drag, pinch, tap and keyboard input.
- **Level of detail:** `src/timeline/layout.ts`. The wider the view, the higher the importance an item needs to appear. Items then compete for a fixed number of rows per category, most important first.
- **Data:** `src/data/` holds typed items. The plan is to move them to JSON per category as the data set grows.
- **Live lookups:** `src/sources/wikidata.ts` queries the Wikidata Query Service from the browser to list people born on a given day.
- **Hosting:** static files on GitHub Pages.

## Sources

Wikipedia is the default for dates and the main link, with Britannica as the second link and the tie-breaker. Wikidata supplies structured facts and the "born on this day" list. Where sources disagree, the item carries a `dateNote` explaining the choice.

## Stages

1. v0.1 (done): zoomable timeline, category toggles, search, details with sources, born on this day, a report link, and a phone layout.
2. Go live on GitHub Pages, and add shareable links to a place and zoom level.
3. Grow to about 1,000 checked items in JSON, with a script that checks links and compares dates with Wikidata.
4. Add events and deaths for each day and year, and region filters.
5. Comparison tools: pin and compare items, "what else was happening", and a mini-map of all time.
6. Accessibility, a text list view, offline support and a contributor guide.
