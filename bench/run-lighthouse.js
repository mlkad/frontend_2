import fs from 'node:fs'
import path from 'node:path'
import { spawn, execSync } from 'node:child_process'
import { ROOT, RESULTS_DIR, CHROME_PATH, VERSIONS, serve, median, round, improvement, writeJson } from './common.js'

const RUNS = Number(process.env.RUNS || 3)
const RUN_TIMEOUT_MS = Number(process.env.LH_TIMEOUT || 240000)
const PRESETS = ['desktop', 'mobile']
const LIGHTHOUSE_BIN = path.join(ROOT, 'node_modules', '.bin', 'lighthouse')
const TMP_DIR = path.join(RESULTS_DIR, '.lighthouse-tmp')

const AUDITS = [
  ['score', 'Performance score', false],
  ['first-contentful-paint', 'First Contentful Paint (ms)', true],
  ['largest-contentful-paint', 'Largest Contentful Paint (ms)', true],
  ['total-blocking-time', 'Total Blocking Time (ms)', true],
  ['speed-index', 'Speed Index (ms)', true],
  ['interactive', 'Time to Interactive (ms)', true],
  ['bootup-time', 'JavaScript execution time (ms)', true],
  ['mainthread-work-breakdown', 'Main-thread work (ms)', true],
  ['dom-size', 'DOM elements', true],
  ['total-byte-weight', 'Total transfer size (KB)', true],
]

function runLighthouse(url, preset, outBase) {
  const args = [
    url,
    '--only-categories=performance',
    '--output=json',
    '--output=html',
    `--output-path=${outBase}`,
    `--chrome-path=${CHROME_PATH}`,
    '--chrome-flags=--headless=new --no-first-run',
    '--max-wait-for-load=90000',
    '--quiet',
  ]
  if (preset === 'desktop') args.push('--preset=desktop')
  return new Promise((resolve) => {
    const child = spawn(LIGHTHOUSE_BIN, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    child.stderr.on('data', (d) => (stderr += d))
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      try {
        execSync('pkill -f "lighthouse\\.[0-9]+"')
      } catch {}
      resolve({ ok: false, error: `timeout after ${RUN_TIMEOUT_MS / 1000}s` })
    }, RUN_TIMEOUT_MS)
    child.on('exit', (code) => {
      clearTimeout(timer)
      const jsonFile = `${outBase}.report.json`
      if (code === 0 && fs.existsSync(jsonFile)) {
        const lhr = JSON.parse(fs.readFileSync(jsonFile, 'utf8'))
        if (lhr.runtimeError) return resolve({ ok: false, error: lhr.runtimeError.code })
        return resolve({ ok: true, lhr, html: `${outBase}.report.html` })
      }
      const match = stderr.match(/LighthouseError: (\w+)|Error: ([^\n]+)/)
      resolve({ ok: false, error: match ? match[1] || match[2] : `exit code ${code}` })
    })
  })
}

function extract(lhr) {
  const out = { score: lhr.categories.performance.score * 100 }
  for (const [id] of AUDITS.slice(1)) {
    const audit = lhr.audits[id]
    out[id] = audit?.numericValue == null ? null : id === 'total-byte-weight' ? audit.numericValue / 1024 : audit.numericValue
  }
  return out
}

function format(value) {
  return value == null ? 'n/a' : value
}

async function main() {
  fs.mkdirSync(TMP_DIR, { recursive: true })
  const summary = {}
  const failures = {}
  let port = 5201
  for (const version of VERSIONS) {
    const server = await serve(path.join(ROOT, version, 'dist'), port)
    const url = `http://localhost:${port}/`
    port++
    summary[version] = {}
    failures[version] = {}
    for (const preset of PRESETS) {
      const runs = []
      const errors = []
      for (let i = 0; i < RUNS; i++) {
        console.log(`${version} ${preset}: run ${i + 1}/${RUNS}`)
        const outBase = path.join(TMP_DIR, `${version}-${preset}-${i}`)
        const result = await runLighthouse(url, preset, outBase)
        if (!result.ok) {
          console.log(`  failed: ${result.error}`)
          errors.push(result.error)
          continue
        }
        runs.push(extract(result.lhr))
        if (runs.length === 1) fs.copyFileSync(result.html, path.join(RESULTS_DIR, `lighthouse-${version}-${preset}.html`))
      }
      failures[version][preset] = { attempted: RUNS, succeeded: runs.length, errors }
      summary[version][preset] = runs.length
        ? Object.fromEntries(Object.keys(runs[0]).map((k) => [k, round(median(runs.map((r) => r[k] ?? 0)), 1)]))
        : null
    }
    server.close()
  }
  fs.rmSync(TMP_DIR, { recursive: true, force: true })
  writeJson('lighthouse-summary.json', { summary, failures })

  const lines = [
    '# Lighthouse results',
    '',
    `Generated ${new Date().toISOString()} · up to ${RUNS} runs per preset (median of successful runs) · production builds · Lighthouse CLI 12 · ${RUN_TIMEOUT_MS / 1000}s timeout per run`,
    '',
  ]
  for (const preset of PRESETS) {
    lines.push(`## ${preset === 'desktop' ? 'Desktop preset' : 'Mobile preset (simulated 4x CPU slowdown, slow 4G)'}`, '')
    lines.push(
      `Successful runs: initial ${failures.initial[preset].succeeded}/${RUNS}, optimized ${failures.optimized[preset].succeeded}/${RUNS}.` +
        (failures.initial[preset].errors.length ? ` Initial failures: ${[...new Set(failures.initial[preset].errors)].join(', ')}.` : ''),
      ''
    )
    lines.push('| Metric | Initial | Optimized | Improvement |', '|---|---:|---:|---:|')
    for (const [id, label, lowerIsBetter] of AUDITS) {
      const before = summary.initial[preset]?.[id]
      const after = summary.optimized[preset]?.[id]
      let text = 'n/a'
      if (before != null && after != null) {
        const delta = lowerIsBetter ? improvement(before, after) : round(after - before, 1)
        text = lowerIsBetter ? `${delta > 0 ? '+' : ''}${delta}%` : `${delta > 0 ? '+' : ''}${delta} pts`
      }
      lines.push(`| ${label} | ${format(before)} | ${format(after)} | ${text} |`)
    }
    lines.push('')
  }
  const md = lines.join('\n')
  fs.writeFileSync(path.join(RESULTS_DIR, 'lighthouse.md'), md)
  console.log(md)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
