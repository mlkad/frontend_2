import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer-core'
import { ROOT, RESULTS_DIR, SCREENSHOTS_DIR, CHROME_PATH, VERSIONS, serve } from './common.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function captureApp(browser, version, port) {
  const server = await serve(path.join(ROOT, version, 'dist-profile'), port)
  const url = `http://localhost:${port}/`
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForSelector('[data-testid="employee-row"]')
  await page.click('[data-testid="employee-row"]:nth-child(3)').catch(() => {})
  await wait(400)
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `${version}-dashboard.png`) })

  await page.tracing.start({ path: path.join(RESULTS_DIR, `trace-${version}-sort.json`), screenshots: true })
  await page.click('[data-sort="salary"]')
  await wait(1500)
  await page.tracing.stop()

  await page.click('a[href="/analytics"]')
  await page.waitForFunction(() => document.querySelectorAll('.recharts-surface').length >= 4)
  await wait(400)
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `${version}-analytics.png`) })
  await page.close()
  server.close()
}

async function captureFile(browser, file, out, { width = 1440, height = 900, fullPage = false, delay = 1500 } = {}) {
  if (!fs.existsSync(file)) return console.warn(`skip ${file}`)
  const page = await browser.newPage()
  await page.setViewport({ width, height })
  await page.goto(pathToFileURL(file).href, { waitUntil: 'load' })
  await wait(delay)
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, out), fullPage })
  await page.close()
}

function bar(label, before, after, unit, lowerIsBetter = true) {
  const max = Math.max(before, after) || 1
  const pct = lowerIsBetter ? Math.round(((before - after) / (before || 1)) * 100) : Math.round(((after - before) / (before || 1)) * 100)
  return `
    <div class="metric">
      <div class="title">${label}<span>${lowerIsBetter ? '−' : '+'}${Math.abs(pct)}%</span></div>
      <div class="line"><em>Initial</em><div class="track"><div class="fill before" style="width:${(before / max) * 100}%"></div></div><b>${before} ${unit}</b></div>
      <div class="line"><em>Optimized</em><div class="track"><div class="fill after" style="width:${Math.max(0.6, (after / max) * 100)}%"></div></div><b>${after} ${unit}</b></div>
    </div>`
}

function chartsHtml(b, lh, bundles) {
  const metrics = [
    ['Initial bundle for Employees route (gzip)', bundles.initial.firstRouteGzip, bundles.optimized.firstRouteGzip, 'KB'],
    ['Time until table is interactive', b.initial.tableReadyMs, b.optimized.tableReadyMs, 'ms'],
    ['DOM nodes after load', b.initial.domNodes, b.optimized.domNodes, ''],
    ['JS heap after load', b.initial.heapAfterLoadMB, b.optimized.heapAfterLoadMB, 'MB'],
    ['React render time while idle (5 s)', b.initial.idleReactRenderMs5s, b.optimized.idleReactRenderMs5s, 'ms'],
    ['Avg. keystroke latency (search)', b.initial.searchAvgKeystrokeMs, b.optimized.searchAvgKeystrokeMs, 'ms'],
    ['Sort by salary, click to paint', b.initial.sortMs, b.optimized.sortMs, 'ms'],
    ['Select a row, click to paint', b.initial.selectMs, b.optimized.selectMs, 'ms'],
    ['Lighthouse TBT (mobile)', lh.initial.mobile['total-blocking-time'], lh.optimized.mobile['total-blocking-time'], 'ms'],
    ['Lighthouse LCP (mobile)', lh.initial.mobile['largest-contentful-paint'], lh.optimized.mobile['largest-contentful-paint'], 'ms'],
  ]
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:Inter,system-ui,-apple-system,sans-serif;margin:0;padding:28px;background:#fff;color:#111827;width:1100px}
    h1{font-size:20px;margin:0 0 4px} p{margin:0 0 20px;color:#6b7280;font-size:13px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:18px 32px}
    .title{font-size:13px;font-weight:600;margin-bottom:6px;display:flex;justify-content:space-between}
    .title span{color:#047857}
    .line{display:grid;grid-template-columns:70px 1fr 90px;align-items:center;gap:8px;font-size:12px;margin:3px 0}
    .line em{font-style:normal;color:#6b7280} .line b{font-weight:500;text-align:right;font-variant-numeric:tabular-nums}
    .track{background:#f3f4f6;border-radius:4px;height:14px;overflow:hidden}
    .fill{height:100%;border-radius:4px} .before{background:#b91c1c} .after{background:#2563eb}
  </style></head><body>
    <h1>StaffPulse: initial vs optimized</h1>
    <p>Median of repeated runs, headless Chrome, 10,000 employee records. Shorter bars are better.</p>
    <div class="grid">${metrics.map((m) => bar(...m)).join('')}</div>
  </body></html>`
}

async function main() {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true })
  const browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: true })
  let port = 5301
  for (const version of VERSIONS) await captureApp(browser, version, port++)
  for (const version of VERSIONS) {
    await captureFile(browser, path.join(ROOT, version, 'stats.html'), `${version}-bundle-treemap.png`, { delay: 2500 })
    for (const preset of ['mobile', 'desktop']) {
      await captureFile(browser, path.join(RESULTS_DIR, `lighthouse-${version}-${preset}.html`), `${version}-lighthouse-${preset}.png`, {
        width: 1100,
        height: 1300,
        delay: 2500,
      })
    }
  }
  const b = JSON.parse(fs.readFileSync(path.join(RESULTS_DIR, 'benchmark-summary.json'), 'utf8'))
  const lh = JSON.parse(fs.readFileSync(path.join(RESULTS_DIR, 'lighthouse-summary.json'), 'utf8')).summary
  const bundles = JSON.parse(fs.readFileSync(path.join(RESULTS_DIR, 'bundles.json'), 'utf8'))
  const chartFile = path.join(RESULTS_DIR, 'comparison-chart.html')
  fs.writeFileSync(chartFile, chartsHtml(b, lh, bundles))
  await captureFile(browser, chartFile, 'comparison-chart.png', { width: 1160, height: 470, delay: 300 })
  await browser.close()
  console.log('screenshots written to', SCREENSHOTS_DIR)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
