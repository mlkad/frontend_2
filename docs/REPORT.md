# Performance Profiling and Optimization of a Data-Intensive Frontend Application

**Assignment 2** · Rendering Performance, Profiling, Memoization, Virtualization and Code Splitting

**Author:** Malika · **Application:** StaffPulse, an employee analytics dashboard (React 18, Vite 5)

## 1. Introduction

This report describes how I profiled and optimized StaffPulse, a React dashboard that displays and processes **10,000 employee records**, five times the 2,000 records the assignment requires. The app has three routes:

- **Employees:** a toolbar with search and department and status filters, five KPI cards, a sortable table with nine columns, and a details panel with top performers and per-department statistics.
- **Analytics:** four Recharts charts: average salary by department, hires per year, status breakdown, and performance distribution.
- **Settings:** light and dark theme.

The repository has two versions with identical features and markup:

- `initial/` is the baseline, written the way many dashboards are written under deadline pressure.
- `optimized/` is the same app after the changes described in sections 4 and 5.

Every number in this report was produced by scripts in `bench/` and can be reproduced with `npm run build:all && npm run bench && npm run lighthouse && npm run bundles`.

## 2. Methodology

### 2.1 Tools

| Tool | What it was used for |
| --- | --- |
| React DevTools Profiler | Finding which components re-render, how long each commit takes, and what caused it |
| React `<Profiler>` API with the `react-dom/profiling` build | Measuring render time (`actualDuration`) of every commit in a production build, without DevTools attached |
| Render counters (`countRender`) | Counting how many times each component function runs during a scenario |
| Chrome DevTools Performance panel | Long tasks, layout and paint cost, frame rate. Traces are saved in `docs/results/trace-*-sort.json` |
| Lighthouse 12 (desktop and mobile presets) | FCP, LCP, TBT, Speed Index, TTI, DOM size, JS execution time |
| rollup-plugin-visualizer | Bundle treemaps (`initial/stats.html`, `optimized/stats.html`) |
| Puppeteer (`bench/run-benchmark.js`) | Repeatable interaction scenarios with timing in the page |

### 2.2 Test environment

Apple M1, 8 GB RAM, macOS 15, Google Chrome 158 (headless), viewport 1440×900. Both apps are served from production builds by the same Node static server with gzip compression. The interaction benchmark uses the profiling build so the React Profiler API reports durations. Each scenario was run **5 times per version after one warm-up run**, and the tables show the **median**. Lighthouse used up to 3 runs per preset.

### 2.3 Scenarios and metrics

Seven scenarios were measured: **initial load** (FCP, LCP, time until the table is interactive, Total Blocking Time, React render time, JS size, DOM nodes, JS heap), **idle for 5 s**, **typing "malika" in search**, **sorting by salary**, **selecting a row**, **scrolling 2,000 rows in 3 s** (FPS, dropped frames) and **navigating to Analytics**. For each interaction the benchmark records latency, React render time (Profiler `actualDuration`) and the number of `EmployeeRow` renders. "Click-to-paint" is the time from dispatching the event to the next animation frame after React has committed, which is close to what Chrome reports as Interaction to Next Paint (INP).

## 3. Task 1: Initial performance analysis

### 3.1 Baseline indicators

| Indicator (initial version) | Value |
| --- | ---: |
| JavaScript for the first route (gzip / raw) | 167.5 KB / 589.5 KB, one chunk |
| First Contentful Paint | 1,344 ms |
| Time until the table is interactive | 1,428 ms |
| React initial render | 642 ms |
| DOM nodes after load | 130,117 |
| JS heap after load | 41.0 MB |
| Main-thread blocking time while idle (5 s) | 2,270 ms |
| Sort by salary, click to paint | 2,331 ms |
| Average keystroke latency in search | 197 ms (worst 603 ms) |
| Scrolling | 16.6 FPS, longest frame 700 ms |

Lighthouse confirms the problem. The initial version scores **60/100 on desktop and 58/100 on mobile**, with a Total Blocking Time of **55 s (desktop) and 233 s (mobile, simulated 4x CPU slowdown)**. TBT is this large because Lighthouse waits for the main thread to become quiet before it stops recording, and the initial version never becomes quiet: every clock tick re-renders 10,000 rows. Lighthouse kept recording for about a minute on desktop and accumulated blocking time the whole while. Before the runner got a per-run timeout, Lighthouse also crashed on this page several times with `PROTOCOL_TIMEOUT`, because Chrome was too busy to answer DevTools protocol commands.

All of these are far above the 200 ms "good" threshold for INP. With the initial version, the page feels frozen.

### 3.2 Components responsible for unnecessary rendering

The React Profiler data for an idle page shows one commit every second, and each commit re-renders the whole tree under `App`. The only state that changes on an idle page is `now`, the clock in `App`. The React DevTools Profiler shows the same thing: a clock tick in the initial version takes about 745 ms and is caused by `App` (Figure 1), while in the optimized version it takes 0.2 ms and is caused by `LiveClock` (Figure 2). The Chrome Performance panel shows long tasks around the sort click with an INP of 1,668 ms before (Figure 3) and 17 ms after (Figure 4). The render counters give the exact numbers:

| Component renders | Idle 5 s, initial | Idle 5 s, optimized | Select one row, initial | Select one row, optimized |
| --- | ---: | ---: | ---: | ---: |
| `Header` | 5 | 0 | 3 | 0 |
| `Dashboard` | 5 | 0 | 3 | 1 |
| `Toolbar` | 5 | 0 | 3 | 0 |
| `StatsCards` | 5 | 0 | 3 | 0 |
| `EmployeeTable` | 5 | 0 | 3 | 1 |
| `TableHeader` | 5 | 0 | 3 | 0 |
| `DetailsPanel` | 5 | 0 | 3 | 1 |
| **`EmployeeRow`** | **50,000** | **0** | **30,000** | **1** |

Selecting a single row in the initial version produced three commits. The click itself caused one, and two clock ticks that queued up during the 640 ms of blocking caused the other two. This shows how one bottleneck makes the others worse.

### 3.3 Bottlenecks identified

1. **State placed too high.** `App` owns the clock (`setInterval` every 1 s), so every tick re-renders the dashboard and all 10,000 rows. This is about 560 ms of React work per second, and the page is never idle.
2. **Dataset regenerated on every render.** `useState(generateEmployees(10000))` passes a *value*, not an initializer, so all 10,000 records are generated again on each render and then thrown away.
3. **Derived data recomputed on every render.** Filtering, sorting (with `localeCompare`) and statistics run in the render body of `Dashboard`. The statistics loop over the list once per department (10 × 10,000) and sort the full list just to find the top 5.
4. **Expensive formatting in the hottest path.** `formatCurrency` and `formatDate` construct a new `Intl.NumberFormat` and `Intl.DateTimeFormat` for every cell, which means 20,000 constructor calls per table render.
5. **No memoization and unstable props.** No component is wrapped in `React.memo`, and every render passes new inline arrow functions (`onSelect={() => onSelect(e.id)}`). Even with `memo`, rows would re-render.
6. **No virtualization.** All 10,000 rows (about 13 DOM nodes each) are mounted, which gives 130,117 DOM nodes. Style recalculation and layout scale with this number, and that is why scrolling runs at 16 FPS.
7. **One monolithic bundle.** Recharts (about 400 KB raw) is imported statically by the Analytics page, so it is downloaded, parsed and executed before the Employees page can render, even though the Employees page never uses it.

## 4. Task 2: Rendering optimization

### 4.1 State colocation: moving the clock into `LiveClock`

```jsx
function LiveClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return <div className="clock">Last sync: {now.toLocaleTimeString('en-GB')}</div>
}
```

The tick now re-renders a single `<div>`. Idle React render time dropped from **2,820 ms to 1.5 ms** per 5 seconds, and idle blocking time dropped from **2,270 ms to 0 ms**. This change is not one of the four listed techniques, but it removed the largest source of wasted work. Memoization only hides re-renders, while moving the state removes their cause.

### 4.2 `useMemo` for expensive calculations

```jsx
const searchIndex = useMemo(() => buildSearchIndex(employees), [employees])
const filtered = useMemo(
  () => filterEmployees(searchIndex, { search: deferredSearch, department, status }),
  [searchIndex, deferredSearch, department, status]
)
const sorted = useMemo(() => sortEmployees(filtered, sort.key, sort.dir), [filtered, sort])
const stats = useMemo(() => computeStats(filtered), [filtered])
```

- `buildSearchIndex` lowercases `name`, `email` and `city` once for each record, so filtering does not call `toLowerCase()` 30,000 times per keystroke.
- `computeStats` became a single pass with a `Map` per department and a running top-5, which replaced 10 filters and a full sort.
- Because `stats` keeps the same reference when only the sort order changes, the memoized `StatsCards` and `DetailsPanel` skip rendering entirely on sort.
- `Intl` formatters are created once at module level.
- The dataset is created with a lazy initializer: `useState(() => generateEmployees(10000))`.

### 4.3 `React.memo` and `useCallback`

`EmployeeRow`, `TableHeader`, `EmployeeTable`, `Toolbar`, `StatsCards`, `DetailsPanel`, `Header` and `Dashboard` are wrapped in `React.memo`. For `memo` to work, the props must be referentially stable:

- State setters (`setSearch`, `setSelectedId`, …) are passed directly, because React guarantees they are stable.
- `handleSort` uses `useCallback` with a functional update, so it does not depend on the current sort:

```jsx
const handleSort = useCallback((key) => setSort((prev) =>
  prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }), [setSort])
```

- Each row receives `onSelect` (stable) plus its own `employee.id`, instead of a new closure per row.

As a result, **selecting a row re-renders exactly one `EmployeeRow`**, the row whose `isSelected` changed, plus the table shell and the details panel.

### 4.4 List virtualization with react-window

```jsx
<FixedSizeList className="table-body" height={560} width="100%" itemCount={employees.length}
  itemSize={44} itemData={itemData} itemKey={(i, data) => data.employees[i].id} overscanCount={8}>
  {VirtualRow}
</FixedSizeList>
```

Only the visible rows plus 8 overscan rows are mounted (21 rows at load instead of 10,000). `itemData` is memoized so that `FixedSizeList` does not re-render all visible rows when nothing relevant changed. `itemKey` uses the employee id, so React keeps row identity after sorting.

### 4.5 `useDeferredValue` for search

The input is controlled by the urgent `search` state, while filtering reads `useDeferredValue(search)`. React first paints the new character in the input and then computes the filtered list in an interruptible background render. Average keystroke latency dropped from **197 ms to 17 ms**.

## 5. Task 3: Loading optimization

### 5.1 Route-level lazy loading with `React.lazy` and `Suspense`

```jsx
const loaders = {
  dashboard: () => import('./pages/Dashboard.jsx'),
  analytics: () => import('./pages/Analytics.jsx'),
  settings: () => import('./pages/Settings.jsx'),
}
export const Analytics = lazy(loaders.analytics)
export function preload(name) { loaders[name]?.() }
```

All routes are rendered inside `<Suspense fallback={<div className="page-loader">Loading…</div>}>`. The navigation links call `preload()` on `mouseenter`, so the chunk usually finishes downloading before the click. This hides the main cost of lazy loading, which is a network round trip on first navigation.

### 5.2 Vendor chunks

`manualChunks` puts React, React DOM and React Router into `vendor-react`, and react-window into `vendor-window`. Vendor code changes less often than application code, so with content-hashed file names and `Cache-Control: immutable` returning users download only the small app chunks after a deploy.

### 5.3 Bundle analysis

| Chunk (optimized) | Raw KB | Gzip KB | Loaded |
| --- | ---: | ---: | --- |
| `Analytics` (includes Recharts) | 417.1 | 111.7 | only on the Analytics route |
| `vendor-react` | 160.5 | 52.2 | upfront |
| `vendor-window` | 9.2 | 3.2 | Employees route |
| `Dashboard` | 6.7 | 2.2 | Employees route |
| `index` (App shell, data generator) | 5.9 | 2.8 | upfront |
| `employees` (shared utilities) | 1.9 | 1.0 | Employees route |
| `Settings` | 0.6 | 0.3 | only on the Settings route |

| Bundle metric | Initial | Optimized | Change |
| --- | ---: | ---: | ---: |
| JS needed for the Employees route, raw | 589.5 KB | 184.3 KB | **−68.7%** |
| JS needed for the Employees route, gzip | 167.5 KB | 61.5 KB | **−63.3%** |
| Total JS emitted, gzip | 167.5 KB | 173.5 KB | +3.6% |
| Number of JS chunks | 1 | 7 | — |

The treemaps (`docs/screenshots/*-bundle-treemap.png`) show that in the initial bundle Recharts and its dependencies (d3 modules, lodash, recharts-scale) take up about 70% of the area. In the optimized build they are isolated in the `Analytics` chunk.

## 6. Task 4: Experimental evaluation

### 6.1 Before and after comparison (median of 5 runs)

| Scenario | Metric | Initial | Optimized | Improvement |
| --- | --- | ---: | ---: | ---: |
| Load | First Contentful Paint (ms) | 1,344 | 52 | **96.1%** |
| Load | Time until table is interactive (ms) | 1,428 | 78 | **94.5%** |
| Load | Total Blocking Time (ms) | 618 | 0 | **100%** |
| Load | React initial render (ms) | 641.9 | 18.6 | **97.1%** |
| Load | JS transferred, gzip (KB) | 170.0 | 63.6 | **62.6%** |
| Load | DOM nodes | 130,117 | 395 | **99.7%** |
| Load | JS heap after load (MB) | 41.0 | 4.7 | **88.5%** |
| Idle 5 s | React render time (ms) | 2,820 | 1.5 | **99.9%** |
| Idle 5 s | Main-thread blocking (ms) | 2,270 | 0 | **100%** |
| Search | Avg. keystroke latency (ms) | 196.6 | 16.8 | **91.5%** |
| Search | Worst keystroke latency (ms) | 603.4 | 20.9 | **96.5%** |
| Search | Results settled (ms) | 1,180 | 101 | **91.5%** |
| Sort | Click to paint (ms) | 2,331 | 20 | **99.1%** |
| Select row | Click to paint (ms) | 642 | 4 | **99.4%** |
| Select row | Row renders | 30,000 | 1 | **100%** |
| Scroll | Frames per second | 16.6 | 60.1 | **+262%** |
| Scroll | Longest frame (ms) | 700 | 16.8 | **97.6%** |
| Navigation | Employees → Analytics (ms) | 275 | 82 | **70.3%** |
| Navigation | JS heap on Analytics (MB) | 10.0 | 6.1 | **39.0%** |

Improvement = (initial − optimized) / initial × 100%. For FPS the relative increase is shown. The complete table with 31 metrics is in `docs/results/benchmark.md`.

### 6.2 Lighthouse comparison (median of 3 runs per preset)

| Metric | Desktop, initial | Desktop, optimized | Mobile, initial | Mobile, optimized |
| --- | ---: | ---: | ---: | ---: |
| Performance score | 60 | **100** | 58 | **99** |
| First Contentful Paint (ms) | 423 | 348 (−17.7%) | 1,802 | 1,374 (−23.8%) |
| Largest Contentful Paint (ms) | 508 | 414 (−18.4%) | 2,011 | 1,695 (−15.7%) |
| Total Blocking Time (ms) | 55,248 | **0** (−100%) | 232,998 | **0** (−100%) |
| Speed Index (ms) | 16,122 | 348 (−97.8%) | 51,601 | 1,374 (−97.3%) |
| Time to Interactive (ms) | 61,825 | 414 (−99.3%) | 243,665 | 1,695 (−99.3%) |
| Main-thread work (ms) | 64,425 | 92 (−99.9%) | 254,467 | 316 (−99.9%) |
| DOM elements | 130,108 | 382 (−99.7%) | 130,108 | 382 (−99.7%) |
| Total transfer size (KB) | 170.6 | 65.4 (−61.7%) | 170.6 | 65.4 (−61.7%) |

Lighthouse's FCP and LCP use simulated throttling (Lantern). They are estimated from the network and CPU graph rather than observed, which is why they differ from the Puppeteer values in 6.1 and why the improvement looks smaller. The metrics that depend on main-thread work (TBT, Speed Index, TTI) show the same picture as the interaction benchmark. Full HTML reports are in `docs/results/lighthouse-*.html`.

![Comparison chart](screenshots/comparison-chart.png)

### 6.3 Which techniques had the greatest impact

1. **Virtualization had the largest impact overall.** It is the only change that reduces the *size* of every render and of the DOM itself. It explains the 99.7% fewer DOM nodes, the 88.5% smaller heap, 60 FPS scrolling, and most of the 97% drop in initial render time. FCP improved from 1,344 ms to 52 ms mainly because the first paint no longer waits for 10,000 rows to be rendered and laid out. When served locally, the download size has a much smaller effect on FCP.
2. **Moving the clock state** had the largest impact on *idle* responsiveness. It removed 2.27 s of blocking every 5 s. Without it, any interaction could queue behind a tick, as the three commits on one click in section 3.2 show.
3. **`React.memo` with `useCallback`** turned selection from an O(n) update into O(1): 1 row render instead of 10,000. With virtualization alone, all ~21 visible rows would still re-render on each click. The absolute saving after virtualization is small (a few milliseconds), but it matters on slow devices and grows with the viewport.
4. **`useMemo` and the algorithmic fixes** made sort, filter and stats run only when their inputs change, and made them cheaper when they do run. Sorting no longer recomputes statistics.
5. **Code splitting** reduced first-route JavaScript by 63% (gzip). On a real mobile network this is the main factor for load time. In the local benchmark it matters less than render work, which matches the finding that the initial version was CPU-bound, not network-bound.

### 6.4 Trade-offs

- **Code complexity.** The optimized version has more moving parts: dependency arrays that must be correct, a custom `itemData` object, functional state updates, and a `routes.js` with loaders. A wrong dependency in `useMemo` produces stale data, which is harder to notice than a slow render. Memoization also adds a shallow comparison of props on every render, so it was applied only where props are actually stable.
- **Memory.** Heap usage went down overall because 130,000 DOM nodes and their fibers are gone. Some optimizations do keep extra data in memory: the search index holds about 10,000 extra strings (roughly 1 MB), `byId` is a second `Map` over the dataset, and memoized values stay alive between renders. This is a deliberate trade of a small amount of memory for CPU time.
- **Virtualization limits.** `FixedSizeList` needs a fixed row height (44 px), so rows cannot grow with content. Browser find-in-page (Ctrl+F) only finds rows that are mounted. Screen readers see only the rendered rows, which is why `aria-rowcount` is set on the table. Fast scrolling can briefly show empty overscan space.
- **Lazy loading.** The first visit to Analytics needs an extra request and shows the Suspense fallback for a moment, which is why hover preloading was added. The number of JS requests grew from 1 to 5, and total emitted JS grew by 3.6% because of chunk boilerplate. Under HTTP/2 the extra requests cost little.
- **`useDeferredValue`.** For a short moment the table can show results for the previous query while the input already shows the new one. This is acceptable for search, but it would be wrong for data that must always match the input exactly.

## 7. Conclusion

The initial version was slow because of a few structural problems rather than one slow function: state placed too high, derived data recomputed on every render, 10,000 mounted rows, and a bundle that included a charting library the first page did not use. After profiling showed where the time went, each fix could be checked against a specific metric. Interactions became 91–99% faster, the DOM became 99.7% smaller, the JavaScript for the first route became 63% smaller, and the page stays idle when nothing happens. The most useful lesson was the order of the work: measure first, remove the cause of re-renders (state placement, virtualization), and only then add memoization to prevent the re-renders that remain.

## Appendix A. Reproducing the results

```bash
npm run install:all
npm run build:all
npm run bundles
npm run bench
npm run lighthouse
npm run screenshots
```

To profile manually with React DevTools, run `npm --prefix initial run dev` (or `optimized`). Open React DevTools → Profiler → ⚙ → enable "Record why each component rendered while profiling" and "Highlight updates when components render". Then record while waiting 3 seconds, typing in search, sorting by Salary, and clicking a row.

## Appendix B. Profiling artefacts

React DevTools Profiler recordings were taken on unminified development builds, using the DevTools interface from the `react-devtools-inline` package embedded under the app. The Performance panel screenshots show the traces in `docs/results/trace-*-sort.json`. These are separate recordings, so their timings differ from the medians in section 6.

| | Initial | Optimized |
| --- | --- | --- |
| React Profiler, clock tick | ![](screenshots/react-profiler-initial.png) | ![](screenshots/react-profiler-optimized.png) |
| Performance panel, sort | ![](screenshots/performance-initial.png) | ![](screenshots/performance-optimized.png) |

A row click in the optimized version is shown in `docs/screenshots/react-profiler-optimized-click.png`. Screenshots of both versions, bundle treemaps, Lighthouse reports and the comparison chart are also in `docs/screenshots/`.
