import { DEPARTMENTS } from '../data/generateEmployees.js'

export function buildSearchIndex(employees) {
  return employees.map((e) => ({ employee: e, haystack: `${e.name}\n${e.email}\n${e.city}`.toLowerCase() }))
}

export function filterEmployees(index, { search, department, status }) {
  const query = search.trim().toLowerCase()
  const result = []
  for (let i = 0; i < index.length; i++) {
    const { employee, haystack } = index[i]
    if (department !== 'All' && employee.department !== department) continue
    if (status !== 'All' && employee.status !== status) continue
    if (query !== '' && !haystack.includes(query)) continue
    result.push(employee)
  }
  return result
}

const collator = new Intl.Collator('en')

export function sortEmployees(employees, sortKey, sortDir) {
  const dir = sortDir === 'asc' ? 1 : -1
  const numeric = employees.length > 0 && typeof employees[0][sortKey] === 'number'
  return [...employees].sort((a, b) =>
    numeric ? (a[sortKey] - b[sortKey]) * dir : collator.compare(a[sortKey], b[sortKey]) * dir
  )
}

export function computeStats(employees) {
  const departments = new Map(DEPARTMENTS.map((d) => [d, { department: d, headcount: 0, salarySum: 0, performanceSum: 0 }]))
  const salaries = new Float64Array(employees.length)
  const top = []
  let active = 0
  let performanceSum = 0
  let atRisk = 0

  for (let i = 0; i < employees.length; i++) {
    const e = employees[i]
    salaries[i] = e.salary
    performanceSum += e.performance
    if (e.status === 'Active') active++
    if (e.performance < 2 && e.status !== 'Terminated') atRisk++
    const d = departments.get(e.department)
    d.headcount++
    d.salarySum += e.salary
    d.performanceSum += e.performance
    if (top.length < 5 || e.performance > top[top.length - 1].performance) {
      top.push(e)
      top.sort((a, b) => b.performance - a.performance)
      if (top.length > 5) top.pop()
    }
  }

  salaries.sort()
  return {
    total: employees.length,
    active,
    median: salaries.length ? salaries[Math.floor(salaries.length / 2)] : 0,
    avgPerformance: employees.length ? performanceSum / employees.length : 0,
    byDepartment: [...departments.values()].map((d) => ({
      department: d.department,
      headcount: d.headcount,
      avgSalary: d.headcount ? d.salarySum / d.headcount : 0,
      avgPerformance: d.headcount ? d.performanceSum / d.headcount : 0,
    })),
    topPerformers: top,
    atRisk,
  }
}

export function hiresByYear(employees) {
  const years = {}
  for (const e of employees) {
    const y = e.hireDate.slice(0, 4)
    years[y] = (years[y] || 0) + 1
  }
  return Object.keys(years)
    .sort()
    .map((year) => ({ year, hires: years[year] }))
}

export function statusBreakdown(employees, statuses) {
  const counts = Object.fromEntries(statuses.map((s) => [s, 0]))
  for (const e of employees) counts[e.status]++
  return statuses.map((s) => ({ name: s, value: counts[s] }))
}

export function performanceHistogram(employees) {
  const buckets = [1, 2, 3, 4, 5].map((b) => ({ bucket: `${b}–${b + 1}`, count: 0 }))
  for (const e of employees) buckets[Math.min(4, Math.floor(e.performance) - 1)].count += 1
  return buckets
}
