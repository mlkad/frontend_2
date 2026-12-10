# StaffPulse: Performance Profiling and Optimization

Assignment 2: *Performance profiling and optimization of a data-intensive frontend application*.

StaffPulse is an employee analytics dashboard built with React 18 and Vite. It shows **10,000 employee records** in a sortable, filterable table, plus KPI cards, a details panel, and an Analytics page with Recharts charts.

The repository has two versions of the same app with identical features and markup:

| Folder | What it is |
| --- | --- |
| [`initial/`](initial/) | The baseline. It has typical performance problems on purpose |
| [`optimized/`](optimized/) | The same app after rendering and loading optimizations |
| [`bench/`](bench/) | Automated measurements with Puppeteer, Lighthouse, a bundle report and screenshots |
| [`docs/`](docs/) | Technical report, result tables, screenshots, Chrome traces |

The full write-up is in [`docs/REPORT.md`](docs/REPORT.md) (PDF: [`docs/StaffPulse_Report.pdf`](docs/StaffPulse_Report.pdf)).

## Getting started

Requirements: Node.js 20 or newer, npm 10 or newer, Google Chrome (used by the benchmarks).

```bash
npm run install:all
npm --prefix initial run dev
npm --prefix optimized run dev
```

Each dev server opens on http://localhost:5173 (Vite picks the next free port if it is busy).

## Reproducing the measurements

```bash
npm run build:all
npm run bundles
npm run bench
npm run lighthouse
npm run screenshots
```

| Command | Output |
| --- | --- |
| `npm run build:all` | `dist/` (production), `dist-profile/` (production + React Profiler), `stats.html` (bundle treemap) for both versions |
| `npm run bundles` | [`docs/results/bundles.md`](docs/results/bundles.md): chunk sizes, raw, gzip and brotli |
| `npm run bench` | [`docs/results/benchmark.md`](docs/results/benchmark.md): load, idle, search, sort, select, scroll and navigation metrics (median of 5 runs) |
| `npm run lighthouse` | [`docs/results/lighthouse.md`](docs/results/lighthouse.md) and HTML reports, desktop and mobile presets (median of 3 runs) |
| `npm run screenshots` | App, bundle treemap, Lighthouse and comparison chart images in [`docs/screenshots/`](docs/screenshots/), and Chrome traces in `docs/results/trace-*.json` |

Environment variables: `RUNS` (number of runs), `CPU_THROTTLE` (for example `CPU_THROTTLE=4 npm run bench`), `CHROME_PATH`.

The traces `docs/results/trace-*-sort.json` open in Chrome DevTools: **Performance → Load profile**.

## Performance problems in `initial/` and fixes in `optimized/`

| Problem in `initial/` | Fix in `optimized/` |
| --- | --- |
| A clock in `App` updates every second, so all 10,000 rows re-render | Clock state moved into its own `LiveClock` component |
| `useState(generateEmployees(10000))` regenerates the dataset on every render | Lazy initializer `useState(() => generateEmployees(10000))` |
| Filtering, sorting and statistics recalculated on every render | `useMemo` with exact dependencies, and a pre-built search index |
| Statistics loop over the data once per department (O(D·N)) and sort the full list for the top 5 | Single pass with a `Map`, and a running top-5 |
| `new Intl.NumberFormat` / `DateTimeFormat` created for each cell | Formatters created once at module level |
| No `React.memo`, inline callbacks create new props on every render | `React.memo` on rows, header, toolbar, cards and panel. `useCallback` and stable state setters |
| All 10,000 rows mounted in the DOM | `react-window` `FixedSizeList` renders only the visible rows |
| Every keystroke filters 10,000 rows synchronously | `useDeferredValue` keeps the input responsive |
| One 603 KB bundle that includes Recharts on every route | `React.lazy` + `Suspense` per route, preloading on hover, vendor chunks |

## Tech stack

React 18.3 · React Router 6 · Recharts 2 · react-window 1.8 · Vite 5 · rollup-plugin-visualizer · Puppeteer · Lighthouse 12
