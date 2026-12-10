import Toolbar from '../components/Toolbar.jsx'
import StatsCards from '../components/StatsCards.jsx'
import EmployeeTable from '../components/EmployeeTable.jsx'
import DetailsPanel from '../components/DetailsPanel.jsx'
import { filterEmployees, sortEmployees, computeStats } from '../utils/employees.js'
import { countRender } from '../perf.js'

export default function Dashboard(props) {
  countRender('Dashboard')
  const {
    employees, search, setSearch, department, setDepartment, status, setStatus,
    sortKey, setSortKey, sortDir, setSortDir, selectedId, setSelectedId,
  } = props

  const filtered = filterEmployees(employees, { search, department, status })
  const sorted = sortEmployees(filtered, sortKey, sortDir)
  const stats = computeStats(filtered)
  const selected = employees.find((e) => e.id === selectedId)

  const handleSort = (key) => {
    if (key === sortKey) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  return (
    <div className="dashboard">
      <Toolbar
        search={search}
        onSearch={(v) => setSearch(v)}
        department={department}
        onDepartment={(v) => setDepartment(v)}
        status={status}
        onStatus={(v) => setStatus(v)}
        resultCount={sorted.length}
      />
      <StatsCards stats={stats} />
      <div className="layout">
        <EmployeeTable
          employees={sorted}
          selectedId={selectedId}
          onSelect={(id) => setSelectedId(id)}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
        />
        <DetailsPanel employee={selected} stats={stats} onClose={() => setSelectedId(null)} />
      </div>
    </div>
  )
}
