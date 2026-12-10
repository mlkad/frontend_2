import { Profiler, Suspense, useEffect, useState } from 'react'
import { Routes, Route } from 'react-router-dom'
import { generateEmployees } from './data/generateEmployees.js'
import Header from './components/Header.jsx'
import { Dashboard, Analytics, Settings } from './routes.js'
import { onRender } from './perf.js'

export default function App() {
  const [employees] = useState(() => generateEmployees(10000))
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('All')
  const [status, setStatus] = useState('All')
  const [sort, setSort] = useState({ key: 'id', dir: 'asc' })
  const [selectedId, setSelectedId] = useState(null)
  const [theme, setTheme] = useState('light')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  return (
    <Profiler id="App" onRender={onRender}>
      <div className="app">
        <Header />
        <main className="content">
          <Suspense fallback={<div className="page-loader">Loading…</div>}>
            <Routes>
              <Route
                path="/"
                element={
                  <Dashboard
                    employees={employees}
                    search={search}
                    setSearch={setSearch}
                    department={department}
                    setDepartment={setDepartment}
                    status={status}
                    setStatus={setStatus}
                    sort={sort}
                    setSort={setSort}
                    selectedId={selectedId}
                    setSelectedId={setSelectedId}
                  />
                }
              />
              <Route path="/analytics" element={<Analytics employees={employees} />} />
              <Route path="/settings" element={<Settings theme={theme} setTheme={setTheme} />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </Profiler>
  )
}
