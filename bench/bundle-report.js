import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { ROOT, RESULTS_DIR, VERSIONS, round, improvement } from './common.js'

function chunks(version) {
  const dir = path.join(ROOT, version, 'dist')
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
  const assets = path.join(dir, 'assets')
  return fs
    .readdirSync(assets)
    .filter((f) => f.endsWith('.js') || f.endsWith('.css'))
    .map((file) => {
      const body = fs.readFileSync(path.join(assets, file))
      return {
        file,
        rawKB: round(body.length / 1024, 2),
        gzipKB: round(zlib.gzipSync(body, { level: 9 }).length / 1024, 2),
        brotliKB: round(zlib.brotliCompressSync(body).length / 1024, 2),
        loadedUpfront: html.includes(file),
      }
    })
    .sort((a, b) => b.rawKB - a.rawKB)
}

function dashboardRouteKB(version, list) {
  if (version === 'initial') return list.filter((c) => c.file.endsWith('.js'))
  return list.filter((c) => c.file.endsWith('.js') && (c.loadedUpfront || /^(Dashboard|employees|vendor-window)-/.test(c.file)))
}

const lines = ['# Bundle analysis', '', `Generated ${new Date().toISOString()} from \`dist/\` production builds.`, '']
const totals = {}
for (const version of VERSIONS) {
  const list = chunks(version)
  const firstRoute = dashboardRouteKB(version, list)
  totals[version] = {
    totalRaw: round(list.filter((c) => c.file.endsWith('.js')).reduce((s, c) => s + c.rawKB, 0), 1),
    totalGzip: round(list.filter((c) => c.file.endsWith('.js')).reduce((s, c) => s + c.gzipKB, 0), 1),
    firstRouteRaw: round(firstRoute.reduce((s, c) => s + c.rawKB, 0), 1),
    firstRouteGzip: round(firstRoute.reduce((s, c) => s + c.gzipKB, 0), 1),
    chunkCount: list.filter((c) => c.file.endsWith('.js')).length,
  }
  lines.push(`## ${version}`, '', '| Chunk | Raw (KB) | Gzip (KB) | Brotli (KB) | In index.html |', '|---|---:|---:|---:|:---:|')
  for (const c of list) lines.push(`| ${c.file} | ${c.rawKB} | ${c.gzipKB} | ${c.brotliKB} | ${c.loadedUpfront ? 'yes' : 'lazy'} |`)
  lines.push('')
}
lines.push('## Comparison', '', '| Metric | Initial | Optimized | Improvement |', '|---|---:|---:|---:|')
const rows = [
  ['JS needed for the Employees route, raw (KB)', 'firstRouteRaw'],
  ['JS needed for the Employees route, gzip (KB)', 'firstRouteGzip'],
  ['Total JS emitted, raw (KB)', 'totalRaw'],
  ['Total JS emitted, gzip (KB)', 'totalGzip'],
]
for (const [label, key] of rows) {
  lines.push(`| ${label} | ${totals.initial[key]} | ${totals.optimized[key]} | ${improvement(totals.initial[key], totals.optimized[key])}% |`)
}
lines.push(`| JS chunks | ${totals.initial.chunkCount} | ${totals.optimized.chunkCount} | — |`, '')
fs.mkdirSync(RESULTS_DIR, { recursive: true })
fs.writeFileSync(path.join(RESULTS_DIR, 'bundles.md'), lines.join('\n'))
fs.writeFileSync(path.join(RESULTS_DIR, 'bundles.json'), JSON.stringify(totals, null, 2))
console.log(lines.join('\n'))
