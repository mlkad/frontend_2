import EmployeeRow from './EmployeeRow.jsx'
import TableHeader from './TableHeader.jsx'
import { countRender } from '../perf.js'

export default function EmployeeTable({ employees, selectedId, onSelect, sortKey, sortDir, onSort }) {
  countRender('EmployeeTable')
  return (
    <div role="table" className="table" aria-rowcount={employees.length}>
      <TableHeader sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
      <div className="table-body" data-testid="table-body">
        {employees.map((e) => (
          <EmployeeRow
            key={e.id}
            employee={e}
            isSelected={e.id === selectedId}
            onSelect={() => onSelect(e.id)}
          />
        ))}
      </div>
    </div>
  )
}
