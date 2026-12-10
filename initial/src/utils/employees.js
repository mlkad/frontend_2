import { DEPARTMENTS } from '../data/generateEmployees.js'

export function filterEmployees(employees, { search, department, status }) {
  return employees.filter((e) => {
    const matchesSearch =
      search === '' ||
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.email.toLowerCase().includes(search.toLowerCase()) ||
      e.city.toLowerCase().includes(search.toLowerCase())
    const matchesDepartment = department === 'All' || e.department === department
    const matchesStatus = status === 'All' || e.status === status
    return matchesSearch && matchesDepartment && matchesStatus
  })
}

export function sortEmployees(employees, sortKey, sortDir) {
  const dir = sortDir === 'asc' ? 1 : -1
  return [...employees].sort((a, b) => {
    const x = a[sortKey]
    const y = b[sortKey]
    if (typeof x === 'number') return (x - y) * dir
    return String(x).localeCompare(String(y)) * dir
  })
}

export function computeStats(employees) {
  const active = employees.filter((e) => e.status === 'Active')
  const salaries = employees.map((e) => e.salary).sort((a, b) => a - b)
  const median = salaries.length ? salaries[Math.floor(salaries.length / 2)] : 0
  const avgPerformance = employees.length
    ? employees.reduce((sum, e) => sum + e.performance, 0) / employees.length
    : 0
  const byDepartment = DEPARTMENTS.map((d) => {
    const members = employees.filter((e) => e.department === d)
    return {
      department: d,
      headcount: members.length,
      avgSalary: members.length ? members.reduce((s, e) => s + e.salary, 0) / members.length : 0,
      avgPerformance: members.length ? members.reduce((s, e) => s + e.performance, 0) / members.length : 0,
    }
  })
  const topPerformers = [...employees].sort((a, b) => b.performance - a.performance).slice(0, 5)
  const atRisk = employees.filter((e) => e.performance < 2 && e.status !== 'Terminated').length
  return { total: employees.length, active: active.length, median, avgPerformance, byDepartment, topPerformers, atRisk }
}

export function hiresByYear(employees) {
  const years = {}
  employees.forEach((e) => {
    const y = e.hireDate.slice(0, 4)
    years[y] = (years[y] || 0) + 1
  })
  return Object.keys(years)
    .sort()
    .map((year) => ({ year, hires: years[year] }))
}

export function statusBreakdown(employees, statuses) {
  return statuses.map((s) => ({ name: s, value: employees.filter((e) => e.status === s).length }))
}

export function performanceHistogram(employees) {
  const buckets = [1, 2, 3, 4, 5].map((b) => ({ bucket: `${b}–${b + 1}`, count: 0 }))
  employees.forEach((e) => {
    const index = Math.min(4, Math.floor(e.performance) - 1)
    buckets[index].count += 1
  })
  return buckets
}
