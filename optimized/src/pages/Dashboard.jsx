import { memo, useCallback, useDeferredValue, useMemo } from 'react'
import Toolbar from '../components/Toolbar.jsx'
import StatsCards from '../components/StatsCards.jsx'
import EmployeeTable from '../components/EmployeeTable.jsx'
import DetailsPanel from '../components/DetailsPanel.jsx'
import { buildSearchIndex, filterEmployees, sortEmployees, computeStats } from '../utils/employees.js'
import { countRender } from '../perf.js'

function Dashboard({
  employees, search, setSearch, department, setDepartment, status, setStatus,
  sort, setSort, selectedId, setSelectedId,
}) {
  countRender('Dashboard')
  const deferredSearch = useDeferredValue(search)

  const searchIndex = useMemo(() => buildSearchIndex(employees), [employees])
  const byId = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees])

  const filtered = useMemo(
    () => filterEmployees(searchIndex, { search: deferredSearch, department, status }),
    [searchIndex, deferredSearch, department, status]
  )
  const sorted = useMemo(() => sortEmployees(filtered, sort.key, sort.dir), [filtered, sort])
  const stats = useMemo(() => computeStats(filtered), [filtered])
  const selected = selectedId == null ? undefined : byId.get(selectedId)

  const handleSort = useCallback(
    (key) =>
      setSort((prev) =>
        prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }
      ),
    [setSort]
  )
  const handleClose = useCallback(() => setSelectedId(null), [setSelectedId])

  return (
    <div className="dashboard">
      <Toolbar
        search={search}
        onSearch={setSearch}
        department={department}
        onDepartment={setDepartment}
        status={status}
        onStatus={setStatus}
        resultCount={sorted.length}
      />
      <StatsCards stats={stats} />
      <div className="layout">
        <EmployeeTable
          employees={sorted}
          selectedId={selectedId}
          onSelect={setSelectedId}
          sortKey={sort.key}
          sortDir={sort.dir}
          onSort={handleSort}
        />
        <DetailsPanel employee={selected} stats={stats} onClose={handleClose} />
      </div>
    </div>
  )
}

export default memo(Dashboard)
