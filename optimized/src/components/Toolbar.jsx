import { memo } from 'react'
import { DEPARTMENTS, STATUSES } from '../data/generateEmployees.js'
import { countRender } from '../perf.js'

function Toolbar({ search, onSearch, department, onDepartment, status, onStatus, resultCount }) {
  countRender('Toolbar')
  return (
    <div className="toolbar">
      <input
        className="search"
        type="search"
        placeholder="Search by name, email or city…"
        aria-label="Search employees"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
      />
      <select aria-label="Department" value={department} onChange={(e) => onDepartment(e.target.value)}>
        <option value="All">All departments</option>
        {DEPARTMENTS.map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
      <select aria-label="Status" value={status} onChange={(e) => onStatus(e.target.value)}>
        <option value="All">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
      <span className="result-count" data-testid="result-count">{resultCount} records</span>
    </div>
  )
}

export default memo(Toolbar)
