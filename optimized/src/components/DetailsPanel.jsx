import { memo } from 'react'
import { formatCurrency, formatDate } from '../utils/format.js'
import { countRender } from '../perf.js'

function DetailsPanel({ employee, stats, onClose }) {
  countRender('DetailsPanel')
  return (
    <aside className="panel">
      {employee ? (
        <>
          <div className="panel-head">
            <h3>{employee.name}</h3>
            <button className="link" onClick={onClose}>Close</button>
          </div>
          <dl data-testid="details">
            <dt>Email</dt><dd>{employee.email}</dd>
            <dt>Department</dt><dd>{employee.department}</dd>
            <dt>Position</dt><dd>{employee.position}</dd>
            <dt>Salary</dt><dd>{formatCurrency(employee.salary)}</dd>
            <dt>Performance</dt><dd>{employee.performance.toFixed(1)} / 5</dd>
            <dt>Projects</dt><dd>{employee.projects}</dd>
            <dt>Hired</dt><dd>{formatDate(employee.hireDate)}</dd>
          </dl>
        </>
      ) : (
        <p className="muted">Select an employee to see details.</p>
      )}
      <h4>Top performers</h4>
      <ol className="top-list">
        {stats.topPerformers.map((e) => (
          <li key={e.id}>{e.name} <span className="muted">{e.performance.toFixed(1)}</span></li>
        ))}
      </ol>
      <h4>Departments</h4>
      <ul className="dept-list">
        {stats.byDepartment.map((d) => (
          <li key={d.department}>
            <span>{d.department}</span>
            <span className="muted">{d.headcount} · {formatCurrency(d.avgSalary)}</span>
          </li>
        ))}
      </ul>
    </aside>
  )
}

export default memo(DetailsPanel)
