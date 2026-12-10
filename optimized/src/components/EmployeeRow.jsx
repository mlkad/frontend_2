import { memo } from 'react'
import { formatCurrency, formatDate } from '../utils/format.js'
import { countRender } from '../perf.js'

function EmployeeRow({ employee, isSelected, onSelect, style }) {
  countRender('EmployeeRow')
  return (
    <div
      role="row"
      className={`row${isSelected ? ' selected' : ''}`}
      style={style}
      onClick={() => onSelect(employee.id)}
      data-testid="employee-row"
    >
      <div role="cell" className="col-id">{employee.id}</div>
      <div role="cell" className="col-name">
        <div className="name">{employee.name}</div>
        <div className="email">{employee.email}</div>
      </div>
      <div role="cell">{employee.department}</div>
      <div role="cell">{employee.position}</div>
      <div role="cell">{employee.city}</div>
      <div role="cell" className="num">{formatCurrency(employee.salary)}</div>
      <div role="cell" className="num">{employee.performance.toFixed(1)}</div>
      <div role="cell">{formatDate(employee.hireDate)}</div>
      <div role="cell"><span className={`badge badge-${employee.status.replace(' ', '-').toLowerCase()}`}>{employee.status}</span></div>
    </div>
  )
}

export default memo(EmployeeRow)
