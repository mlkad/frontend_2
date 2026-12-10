import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'
import { ROOT, RESULTS_DIR, CHROME_PATH, VERSIONS, serve, median, round, improvement, writeJson } from './common.js'

const RUNS = Number(process.env.RUNS || 5)
const CPU_THROTTLE = Number(process.env.CPU_THROTTLE || 1)
const SEARCH_TERM = 'malika'

const IN_PAGE_HELPERS = () => {
  window.__nextPaint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
  window.__longTasks = []
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) window.__longTasks.push({ start: e.startTime, duration: e.duration })
  }).observe({ type: 'longtask', buffered: true })
  window.__lcp = 0
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) window.__lcp = e.startTime
  }).observe({ type: 'largest-contentful-paint', buffered: true })
}

function blockingTime(tasks, from, to) {
  return tasks
    .filter((t) => t.start >= from && t.start <= to)
    .reduce((sum, t) => sum + Math.max(0, t.duration - 50), 0)
}

async function collectGarbageAndHeap(client) {
  await client.send('HeapProfiler.collectGarbage')
  const { usedSize } = await client.send('Runtime.getHeapUsage')
  return usedSize / 1024 / 1024
}

async function resetCounters(page) {
  return page.evaluate(() => {
    window.__RENDER_LOG__.length = 0
    window.__RENDER_COUNTS__ = {}
    return performance.now()
  })
}

async function readCounters(page, since) {
  return page.evaluate((since) => {
    const log = window.__RENDER_LOG__
    const tasks = window.__longTasks.filter((t) => t.start >= since)
    return {
      commits: log.length,
      reactRenderMs: log.reduce((s, e) => s + e.actualDuration, 0),
      maxCommitMs: log.reduce((m, e) => Math.max(m, e.actualDuration), 0),
      rowRenders: window.__RENDER_COUNTS__.EmployeeRow || 0,
      componentRenders: { ...window.__RENDER_COUNTS__ },
      longTasks: tasks.length,
      totalBlockingMs: tasks.reduce((s, t) => s + Math.max(0, t.duration - 50), 0),
    }
  }, since)
}

async function measureRun(browser, url) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  const client = await page.createCDPSession()
  await client.send('Network.clearBrowserCache')
  await client.send('Emulation.setCPUThrottlingRate', { rate: CPU_THROTTLE })
  await page.evaluateOnNewDocument(IN_PAGE_HELPERS)

  const result = {}
  const jsBytes = { transfer: 0, decoded: 0 }
  page.on('response', async (res) => {
    if (res.url().endsWith('.js')) {
      const len = Number(res.headers()['content-length'] || 0)
      jsBytes.transfer += len
    }
  })

  await page.goto(url, { waitUntil: 'load' })
  await page.waitForSelector('[data-testid="employee-row"]')
  await page.evaluate(() => window.__nextPaint())

  result.load = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]
    const scripts = performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.js'))
    return {
      fcpMs: fcp ? fcp.startTime : 0,
      lcpMs: window.__lcp,
      domContentLoadedMs: nav.domContentLoadedEventEnd,
      loadEventMs: nav.loadEventEnd,
      tableReadyMs: performance.now(),
      jsRequests: scripts.length,
      jsDecodedKB: scripts.reduce((s, r) => s + r.decodedBodySize, 0) / 1024,
      jsTransferKB: scripts.reduce((s, r) => s + r.encodedBodySize, 0) / 1024,
      domNodes: document.getElementsByTagName('*').length,
      renderedRows: document.querySelectorAll('[data-testid="employee-row"]').length,
      initialRenderMs: window.__RENDER_LOG__.reduce((s, e) => s + e.actualDuration, 0),
    }
  })
  result.load.totalBlockingMs = await page.evaluate(
    (end) => window.__longTasks.filter((t) => t.start <= end).reduce((s, t) => s + Math.max(0, t.duration - 50), 0),
    result.load.tableReadyMs
  )
  result.load.heapMB = await collectGarbageAndHeap(client)

  let since = await resetCounters(page)
  await new Promise((r) => setTimeout(r, 5000))
  result.idle = await readCounters(page, since)

  since = await resetCounters(page)
  const typing = await page.evaluate(async (term) => {
    const input = document.querySelector('input[type="search"]')
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    const counter = document.querySelector('[data-testid="result-count"]')
    let lastChange = performance.now()
    const observer = new MutationObserver(() => (lastChange = performance.now()))
    observer.observe(counter, { childList: true, characterData: true, subtree: true })
    const latencies = []
    const start = performance.now()
    for (let i = 1; i <= term.length; i++) {
      const t0 = performance.now()
      setter.call(input, term.slice(0, i))
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await window.__nextPaint()
      latencies.push(performance.now() - t0)
    }
    const typedAt = performance.now()
    await new Promise((r) => setTimeout(r, 1500))
    observer.disconnect()
    return {
      keystrokeLatencies: latencies,
      avgKeystrokeMs: latencies.reduce((a, b) => a + b, 0) / latencies.length,
      maxKeystrokeMs: Math.max(...latencies),
      resultsSettledMs: Math.max(lastChange, typedAt) - start,
      resultCount: counter.textContent,
    }
  }, SEARCH_TERM)
  result.search = { ...typing, ...(await readCounters(page, since)) }

  await page.evaluate(async () => {
    const input = document.querySelector('input[type="search"]')
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(input, '')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 1000))
  })

  since = await resetCounters(page)
  const sortMs = await page.evaluate(async () => {
    const t0 = performance.now()
    document.querySelector('[data-sort="salary"]').click()
    await window.__nextPaint()
    return performance.now() - t0
  })
  result.sort = { interactionMs: sortMs, ...(await readCounters(page, since)) }

  since = await resetCounters(page)
  const selectMs = await page.evaluate(async () => {
    const t0 = performance.now()
    document.querySelectorAll('[data-testid="employee-row"]')[3].click()
    await window.__nextPaint()
    return performance.now() - t0
  })
  result.select = { interactionMs: selectMs, ...(await readCounters(page, since)) }

  since = await resetCounters(page)
  const scroll = await page.evaluate(async () => {
    const body = document.querySelector('.table-body')
    const frames = []
    const duration = 3000
    const distance = 44 * 2000
    const start = performance.now()
    let last = start
    await new Promise((resolve) => {
      const step = (now) => {
        frames.push(now - last)
        last = now
        const progress = Math.min(1, (now - start) / duration)
        body.scrollTop = progress * distance
        if (progress < 1) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    })
    const elapsed = performance.now() - start
    const dropped = frames.filter((f) => f > 1000 / 60 * 1.5).length
    return { fps: (frames.length / elapsed) * 1000, frames: frames.length, droppedFrames: dropped, maxFrameMs: Math.max(...frames) }
  })
  result.scroll = { ...scroll, ...(await readCounters(page, since)) }

  since = await resetCounters(page)
  const nav = await page.evaluate(async () => {
    const t0 = performance.now()
    document.querySelector('a[href="/analytics"]').click()
    await new Promise((resolve) => {
      const check = () => (document.querySelectorAll('.recharts-surface').length >= 4 ? resolve() : requestAnimationFrame(check))
      check()
    })
    await window.__nextPaint()
    return performance.now() - t0
  })
  result.navigation = { analyticsMs: nav, ...(await readCounters(page, since)) }
  result.navigation.heapMB = await collectGarbageAndHeap(client)

  await page.close()
  return result
}

function aggregate(runs) {
  const pick = (fn) => round(median(runs.map(fn)), 1)
  return {
    runs: runs.length,
    fcpMs: pick((r) => r.load.fcpMs),
    lcpMs: pick((r) => r.load.lcpMs),
    tableReadyMs: pick((r) => r.load.tableReadyMs),
    loadTotalBlockingMs: pick((r) => r.load.totalBlockingMs),
    initialRenderMs: pick((r) => r.load.initialRenderMs),
    jsRequests: pick((r) => r.load.jsRequests),
    jsTransferKB: pick((r) => r.load.jsTransferKB),
    jsDecodedKB: pick((r) => r.load.jsDecodedKB),
    domNodes: pick((r) => r.load.domNodes),
    renderedRows: pick((r) => r.load.renderedRows),
    heapAfterLoadMB: pick((r) => r.load.heapMB),
    idleCommits5s: pick((r) => r.idle.commits),
    idleReactRenderMs5s: pick((r) => r.idle.reactRenderMs),
    idleRowRenders5s: pick((r) => r.idle.rowRenders),
    idleBlockingMs5s: pick((r) => r.idle.totalBlockingMs),
    searchAvgKeystrokeMs: pick((r) => r.search.avgKeystrokeMs),
    searchMaxKeystrokeMs: pick((r) => r.search.maxKeystrokeMs),
    searchSettledMs: pick((r) => r.search.resultsSettledMs),
    searchReactRenderMs: pick((r) => r.search.reactRenderMs),
    searchRowRenders: pick((r) => r.search.rowRenders),
    searchResult: runs[0].search.resultCount,
    sortMs: pick((r) => r.sort.interactionMs),
    sortReactRenderMs: pick((r) => r.sort.reactRenderMs),
    sortRowRenders: pick((r) => r.sort.rowRenders),
    selectMs: pick((r) => r.select.interactionMs),
    selectReactRenderMs: pick((r) => r.select.reactRenderMs),
    selectRowRenders: pick((r) => r.select.rowRenders),
    scrollFps: pick((r) => r.scroll.fps),
    scrollDroppedFrames: pick((r) => r.scroll.droppedFrames),
    scrollMaxFrameMs: pick((r) => r.scroll.maxFrameMs),
    analyticsNavigationMs: pick((r) => r.navigation.analyticsMs),
    heapOnAnalyticsMB: pick((r) => r.navigation.heapMB),
  }
}

const METRICS = [
  ['Initial load', 'fcpMs', 'First Contentful Paint (ms)', true],
  ['Initial load', 'lcpMs', 'Largest Contentful Paint (ms)', true],
  ['Initial load', 'tableReadyMs', 'Time until table is interactive (ms)', true],
  ['Initial load', 'loadTotalBlockingMs', 'Total Blocking Time during load (ms)', true],
  ['Initial load', 'initialRenderMs', 'React initial render (Profiler actualDuration, ms)', true],
  ['Initial load', 'jsTransferKB', 'JavaScript transferred, gzip (KB)', true],
  ['Initial load', 'jsDecodedKB', 'JavaScript parsed, uncompressed (KB)', true],
  ['Initial load', 'jsRequests', 'JavaScript requests', false],
  ['Initial load', 'domNodes', 'DOM nodes', true],
  ['Initial load', 'renderedRows', 'Rendered table rows', true],
  ['Initial load', 'heapAfterLoadMB', 'JS heap after load (MB)', true],
  ['Idle (5 s, clock ticking)', 'idleCommits5s', 'React commits', true],
  ['Idle (5 s, clock ticking)', 'idleReactRenderMs5s', 'React render time (ms)', true],
  ['Idle (5 s, clock ticking)', 'idleRowRenders5s', 'EmployeeRow renders', true],
  ['Idle (5 s, clock ticking)', 'idleBlockingMs5s', 'Main-thread blocking time (ms)', true],
  ['Search "malika"', 'searchAvgKeystrokeMs', 'Avg. keystroke-to-paint latency (ms)', true],
  ['Search "malika"', 'searchMaxKeystrokeMs', 'Worst keystroke-to-paint latency (ms)', true],
  ['Search "malika"', 'searchSettledMs', 'Time until results settled (ms)', true],
  ['Search "malika"', 'searchReactRenderMs', 'React render time (ms)', true],
  ['Search "malika"', 'searchRowRenders', 'EmployeeRow renders', true],
  ['Sort by salary', 'sortMs', 'Click-to-paint latency (ms)', true],
  ['Sort by salary', 'sortReactRenderMs', 'React render time (ms)', true],
  ['Sort by salary', 'sortRowRenders', 'EmployeeRow renders', true],
  ['Select a row', 'selectMs', 'Click-to-paint latency (ms)', true],
  ['Select a row', 'selectReactRenderMs', 'React render time (ms)', true],
  ['Select a row', 'selectRowRenders', 'EmployeeRow renders', true],
  ['Scroll 2,000 rows (3 s)', 'scrollFps', 'Frames per second', false],
  ['Scroll 2,000 rows (3 s)', 'scrollDroppedFrames', 'Dropped frames (>25 ms)', true],
  ['Scroll 2,000 rows (3 s)', 'scrollMaxFrameMs', 'Longest frame (ms)', true],
  ['Navigation', 'analyticsNavigationMs', 'Employees → Analytics, charts visible (ms)', true],
  ['Navigation', 'heapOnAnalyticsMB', 'JS heap on Analytics page (MB)', true],
]

function toMarkdown(summary) {
  const lines = [
    `# Benchmark results`,
    '',
    `Generated ${new Date().toISOString()} · ${RUNS} runs per version (median) · CPU throttling ${CPU_THROTTLE}x · Chrome headless · 1440×900 · profiling builds served with gzip`,
    '',
    '| Scenario | Metric | Initial | Optimized | Improvement |',
    '|---|---|---:|---:|---:|',
  ]
  for (const [group, key, label, lowerIsBetter] of METRICS) {
    const before = summary.initial[key]
    const after = summary.optimized[key]
    const delta = lowerIsBetter ? improvement(before, after) : round(((after - before) / (before || 1)) * 100, 1)
    const sign = delta > 0 ? '+' : ''
    const verdict = lowerIsBetter ? `${sign}${delta}% ${delta >= 0 ? 'better' : 'worse'}` : `${sign}${delta}%`
    lines.push(`| ${group} | ${label} | ${before} | ${after} | ${verdict} |`)
  }
  return lines.join('\n') + '\n'
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-first-run', '--disable-extensions', '--js-flags=--expose-gc'],
  })
  const summary = {}
  const raw = {}
  let port = 5101
  for (const version of VERSIONS) {
    const dir = path.join(ROOT, version, 'dist-profile')
    if (!fs.existsSync(dir)) throw new Error(`Missing ${dir}. Run "npm run build:all" first.`)
    const server = await serve(dir, port)
    const url = `http://localhost:${port}/`
    port++
    const runs = []
    await measureRun(browser, url)
    for (let i = 0; i < RUNS; i++) {
      process.stdout.write(`${version}: run ${i + 1}/${RUNS}\r`)
      runs.push(await measureRun(browser, url))
    }
    process.stdout.write('\n')
    raw[version] = runs
    summary[version] = aggregate(runs)
    server.close()
  }
  await browser.close()
  const suffix = CPU_THROTTLE === 1 ? '' : `-cpu${CPU_THROTTLE}x`
  writeJson(`benchmark-raw${suffix}.json`, raw)
  writeJson(`benchmark-summary${suffix}.json`, summary)
  const md = toMarkdown(summary)
  fs.writeFileSync(path.join(RESULTS_DIR, `benchmark${suffix}.md`), md)
  console.log(md)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
