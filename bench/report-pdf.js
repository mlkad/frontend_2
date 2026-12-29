import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { marked } from 'marked'
import puppeteer from 'puppeteer-core'
import { ROOT, CHROME_PATH } from './common.js'

const docsDir = path.join(ROOT, 'docs')
const markdown = fs.readFileSync(path.join(docsDir, 'REPORT.md'), 'utf8')
const body = marked
  .parse(markdown)
  .replace(/<table>(?:(?!<\/table>)[\s\S])*?<img[\s\S]*?<\/table>/, '')
  .replace(/<p><img src="screenshots\/comparison-chart\.png"[^>]*><\/p>/, '')
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  @page { size: A4; margin: 13mm 14mm 14mm 14mm; }
  body { font-family: Inter, -apple-system, 'Segoe UI', Roboto, sans-serif; font-size: 9.3pt; line-height: 1.33; color: #111827; }
  h1 { font-size: 18pt; margin: 0 0 6pt; line-height: 1.2; }
  h2 { font-size: 12.5pt; margin: 12pt 0 5pt; border-bottom: 1px solid #e5e7eb; padding-bottom: 3pt; break-after: avoid; }
  h3 { font-size: 10.6pt; margin: 9pt 0 3pt; break-after: avoid; }
  p, li { margin: 0 0 4pt; } ul, ol { margin: 0 0 5pt; padding-left: 16pt; }
  table { border-collapse: collapse; width: 100%; margin: 4pt 0 8pt; font-size: 8.3pt; break-inside: avoid; }
  th, td { border: 1px solid #e5e7eb; padding: 2pt 5pt; text-align: left; vertical-align: top; }
  th { background: #f3f4f6; }
  td:nth-child(n+3) { font-variant-numeric: tabular-nums; }
  code { font-family: 'SF Mono', Menlo, monospace; font-size: 8.8pt; background: #f3f4f6; padding: 0 2pt; border-radius: 3px; }
  pre { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 6px; padding: 5pt 7pt; font-size: 7.9pt; line-height: 1.3; break-inside: avoid; white-space: pre-wrap; }
  pre code { background: none; padding: 0; }
  img { max-width: 100%; display: block; margin: 8pt auto; break-inside: avoid; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4pt 10pt; }
  .figure img { margin: 4pt auto; }
  .figure img[src*="react-profiler"] { width: 100%; aspect-ratio: 1440 / 740; object-fit: cover; object-position: top; }
  .figure { break-inside: avoid; margin-bottom: 10pt; }
  .figure p { font-size: 9pt; color: #6b7280; text-align: center; margin: 2pt 0 0; }
</style></head><body>${body}
<section class="figures">
  <h2>Appendix C. Figures</h2>
  <div class="grid">
  ${[
    ['react-profiler-initial.png', 'Figure 1. React Profiler, initial: a clock tick re-renders the whole tree'],
    ['react-profiler-optimized.png', 'Figure 2. React Profiler, optimized: only LiveClock renders'],
    ['performance-initial.png', 'Figure 3. Performance panel, initial: sort by salary'],
    ['performance-optimized.png', 'Figure 4. Performance panel, optimized: sort by salary'],
    ['initial-bundle-treemap.png', 'Figure 5. Initial bundle: one chunk, Recharts included'],
    ['optimized-bundle-treemap.png', 'Figure 6. Optimized bundle: Recharts in the Analytics chunk'],
  ]
    .map(([file, caption]) => `<div class="figure"><img src="screenshots/${file}"><p>${caption}</p></div>`)
    .join('\n')}
  </div>
</section></body></html>`

const htmlFile = path.join(docsDir, '.report.html')
fs.writeFileSync(htmlFile, html)
const browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: true })
const page = await browser.newPage()
await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load' })
await page.pdf({
  path: path.join(docsDir, 'StaffPulse_Report.pdf'),
  format: 'A4',
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: '<div style="font-size:8px;color:#9ca3af;width:100%;text-align:center">StaffPulse · Assignment 2 · <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  margin: { top: '14mm', bottom: '14mm', left: '15mm', right: '15mm' },
})
await browser.close()
fs.rmSync(htmlFile)
console.log('docs/StaffPulse_Report.pdf written')
