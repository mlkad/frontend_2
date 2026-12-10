import { formatCurrency, formatNumber } from '../utils/format.js'
import { countRender } from '../perf.js'

export default function StatsCards({ stats }) {
  countRender('StatsCards')
  return (
    <section className="stats">
      <div className="card"><span className="label">Employees</span><strong>{formatNumber(stats.total)}</strong></div>
      <div className="card"><span className="label">Active</span><strong>{formatNumber(stats.active)}</strong></div>
      <div className="card"><span className="label">Median salary</span><strong>{formatCurrency(stats.median)}</strong></div>
      <div className="card"><span className="label">Avg. performance</span><strong>{formatNumber(stats.avgPerformance, 2)}</strong></div>
      <div className="card"><span className="label">At risk</span><strong>{formatNumber(stats.atRisk)}</strong></div>
    </section>
  )
}
