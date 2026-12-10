import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const RESULTS_DIR = path.join(ROOT, 'docs', 'results')
export const SCREENSHOTS_DIR = path.join(ROOT, 'docs', 'screenshots')
export const CHROME_PATH =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
export const VERSIONS = ['initial', 'optimized']

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
}

export function serve(dir, port) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    let file = path.join(dir, urlPath)
    if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(dir, 'index.html')
    }
    const body = fs.readFileSync(file)
    const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }
    if (file.includes(`${path.sep}assets${path.sep}`)) headers['Cache-Control'] = 'public, max-age=31536000, immutable'
    if (/\bgzip\b/.test(req.headers['accept-encoding'] || '') && /\.(js|css|html)$/.test(file)) {
      headers['Content-Encoding'] = 'gzip'
      res.writeHead(200, headers)
      res.end(zlib.gzipSync(body))
      return
    }
    res.writeHead(200, headers)
    res.end(body)
  })
  return new Promise((resolve) => server.listen(port, () => resolve(server)))
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function round(value, digits = 1) {
  const f = 10 ** digits
  return Math.round(value * f) / f
}

export function improvement(before, after) {
  if (!before) return 0
  return round(((before - after) / before) * 100, 1)
}

export function writeJson(name, data) {
  fs.mkdirSync(RESULTS_DIR, { recursive: true })
  fs.writeFileSync(path.join(RESULTS_DIR, name), JSON.stringify(data, null, 2))
}
