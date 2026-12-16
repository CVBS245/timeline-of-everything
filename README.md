# Timeline of Everything

A free, zoomable timeline of human history, from our earliest ancestors to today. Zoom out for the big picture and zoom in for more detail, down to the people born on a single day.

**Live site:** https://cvbs245.github.io/timeline-of-everything/

## Features

- Smooth zoom from 7 million years ago to a single day (mouse wheel, pinch, double-click, or + and − keys).
- More detail appears as you zoom in. Each item has an importance from 1 to 5, and the most important items get space first.
- Categories you can switch on and off: prehistory, empires, leaders, religion and philosophy, science, exploration, wars, arts, sports, and disasters.
- Empires, wars and lifespans are drawn as side-by-side bars, so you can see what overlapped.
- Every item links to Wikipedia and Britannica, says which source its dates follow, and explains any disagreement between sources.
- At day level, a live list of people born that day comes from Wikidata.
- A "Report an inaccuracy" link opens a pre-filled GitHub issue.

## Develop

```bash
npm install
npm run dev        # local dev server
npm run build      # static site in dist/
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

## Adding items

Items live in `src/data/items.ts`. Each item needs a title, a category, dates with a precision, an importance from 1 to 5, a one-line summary and a Wikipedia article title. Add a `dateNote` when sources disagree.

See [the architecture and build plan](docs/PLAN.md) for the roadmap.
