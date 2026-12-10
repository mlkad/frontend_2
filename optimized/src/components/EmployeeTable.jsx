import { memo, useMemo } from 'react'
import { FixedSizeList } from 'react-window'
import EmployeeRow from './EmployeeRow.jsx'
import TableHeader from './TableHeader.jsx'
import { countRender } from '../perf.js'

const ROW_HEIGHT = 44
const VIEWPORT_HEIGHT = 560

function VirtualRow({ index, style, data }) {
  const employee = data.employees[index]
  return (
    <EmployeeRow
      employee={employee}
      isSelected={employee.id === data.selectedId}
      onSelect={data.onSelect}
      style={style}
    />
  )
}

function EmployeeTable({ employees, selectedId, onSelect, sortKey, sortDir, onSort }) {
  countRender('EmployeeTable')
  const itemData = useMemo(() => ({ employees, selectedId, onSelect }), [employees, selectedId, onSelect])

  return (
    <div role="table" className="table" aria-rowcount={employees.length}>
      <TableHeader sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
      <FixedSizeList
        className="table-body"
        height={VIEWPORT_HEIGHT}
        width="100%"
        itemCount={employees.length}
        itemSize={ROW_HEIGHT}
        itemData={itemData}
        itemKey={(index, data) => data.employees[index].id}
        overscanCount={8}
      >
        {VirtualRow}
      </FixedSizeList>
    </div>
  )
}

export default memo(EmployeeTable)
