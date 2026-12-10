# Benchmark results

Generated 2026-12-10T16:30:54.226Z · 5 runs per version (median) · CPU throttling 1x · Chrome headless · 1440×900 · profiling builds served with gzip

| Scenario | Metric | Initial | Optimized | Improvement |
|---|---|---:|---:|---:|
| Initial load | First Contentful Paint (ms) | 1344 | 52 | +96.1% better |
| Initial load | Largest Contentful Paint (ms) | 1344 | 52 | +96.1% better |
| Initial load | Time until table is interactive (ms) | 1428.3 | 78.3 | +94.5% better |
| Initial load | Total Blocking Time during load (ms) | 618 | 0 | +100% better |
| Initial load | React initial render (Profiler actualDuration, ms) | 641.9 | 18.6 | +97.1% better |
| Initial load | JavaScript transferred, gzip (KB) | 170 | 63.6 | +62.6% better |
| Initial load | JavaScript parsed, uncompressed (KB) | 598.2 | 192.8 | +67.8% better |
| Initial load | JavaScript requests | 1 | 5 | +400% |
| Initial load | DOM nodes | 130117 | 395 | +99.7% better |
| Initial load | Rendered table rows | 10000 | 21 | +99.8% better |
| Initial load | JS heap after load (MB) | 41 | 4.7 | +88.5% better |
| Idle (5 s, clock ticking) | React commits | 5 | 5 | 0% better |
| Idle (5 s, clock ticking) | React render time (ms) | 2820.2 | 1.5 | +99.9% better |
| Idle (5 s, clock ticking) | EmployeeRow renders | 50000 | 0 | +100% better |
| Idle (5 s, clock ticking) | Main-thread blocking time (ms) | 2270 | 0 | +100% better |
| Search "malika" | Avg. keystroke-to-paint latency (ms) | 196.6 | 16.8 | +91.5% better |
| Search "malika" | Worst keystroke-to-paint latency (ms) | 603.4 | 20.9 | +96.5% better |
| Search "malika" | Time until results settled (ms) | 1179.8 | 100.5 | +91.5% better |
| Search "malika" | React render time (ms) | 860.7 | 19.2 | +97.8% better |
| Search "malika" | EmployeeRow renders | 14889 | 62 | +99.6% better |
| Sort by salary | Click-to-paint latency (ms) | 2331 | 20 | +99.1% better |
| Sort by salary | React render time (ms) | 1768.4 | 13.1 | +99.3% better |
| Sort by salary | EmployeeRow renders | 30000 | 21 | +99.9% better |
| Select a row | Click-to-paint latency (ms) | 642 | 4 | +99.4% better |
| Select a row | React render time (ms) | 1726.1 | 0.7 | +100% better |
| Select a row | EmployeeRow renders | 30000 | 1 | +100% better |
| Scroll 2,000 rows (3 s) | Frames per second | 16.6 | 60.1 | +262% |
| Scroll 2,000 rows (3 s) | Dropped frames (>25 ms) | 9 | 0 | +100% better |
| Scroll 2,000 rows (3 s) | Longest frame (ms) | 699.9 | 16.8 | +97.6% better |
| Navigation | Employees → Analytics, charts visible (ms) | 275.2 | 81.8 | +70.3% better |
| Navigation | JS heap on Analytics page (MB) | 10 | 6.1 | +39% better |
