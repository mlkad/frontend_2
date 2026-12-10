import { memo } from 'react'
import { countRender } from '../perf.js'

export const COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Employee' },
  { key: 'department', label: 'Department' },
  { key: 'position', label: 'Position' },
  { key: 'city', label: 'City' },
  { key: 'salary', label: 'Salary' },
  { key: 'performance', label: 'Score' },
  { key: 'hireDate', label: 'Hired' },
  { key: 'status', label: 'Status' },
]

function TableHeader({ sortKey, sortDir, onSort }) {
  countRender('TableHeader')
  return (
    <div role="row" className="row head">
      {COLUMNS.map((c) => (
        <button
          key={c.key}
          role="columnheader"
          className="th"
          data-sort={c.key}
          aria-sort={sortKey === c.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
          onClick={() => onSort(c.key)}
        >
          {c.label} {sortKey === c.key ? (sortDir === 'asc' ? '▲' : '▼') : ''}
        </button>
      ))}
    </div>
  )
}

export default memo(TableHeader)
