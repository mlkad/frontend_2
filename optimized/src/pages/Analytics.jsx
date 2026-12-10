import { useMemo } from 'react'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { STATUSES } from '../data/generateEmployees.js'
import { computeStats, hiresByYear, statusBreakdown, performanceHistogram } from '../utils/employees.js'

const COLORS = ['#2563eb', '#f59e0b', '#10b981', '#ef4444']
const formatThousands = (v) => `${Math.round(v / 1000)}k`

export default function Analytics({ employees }) {
  const stats = useMemo(() => computeStats(employees), [employees])
  const hires = useMemo(() => hiresByYear(employees), [employees])
  const statuses = useMemo(() => statusBreakdown(employees, STATUSES), [employees])
  const histogram = useMemo(() => performanceHistogram(employees), [employees])

  return (
    <div className="analytics">
      <h2>Workforce analytics</h2>
      <div className="charts">
        <section className="chart-card">
          <h3>Average salary by department</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={stats.byDepartment}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="department" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={formatThousands} />
              <Tooltip />
              <Bar dataKey="avgSalary" fill="#2563eb" isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </section>
        <section className="chart-card">
          <h3>Hires per year</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={hires}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="year" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="hires" stroke="#10b981" strokeWidth={2} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </section>
        <section className="chart-card">
          <h3>Status breakdown</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={statuses} dataKey="value" nameKey="name" outerRadius={90} isAnimationActive={false}>
                {statuses.map((s, i) => (
                  <Cell key={s.name} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </section>
        <section className="chart-card">
          <h3>Performance distribution</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={histogram}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="bucket" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#f59e0b" isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </section>
      </div>
    </div>
  )
}
