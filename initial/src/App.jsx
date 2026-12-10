import { Profiler, useEffect, useState } from 'react'
import { Routes, Route } from 'react-router-dom'
import { generateEmployees } from './data/generateEmployees.js'
import Header from './components/Header.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Analytics from './pages/Analytics.jsx'
import Settings from './pages/Settings.jsx'
import { onRender } from './perf.js'

export default function App() {
  const [employees] = useState(generateEmployees(10000))
  const [now, setNow] = useState(new Date())
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('All')
  const [status, setStatus] = useState('All')
  const [sortKey, setSortKey] = useState('id')
  const [sortDir, setSortDir] = useState('asc')
  const [selectedId, setSelectedId] = useState(null)
  const [theme, setTheme] = useState('light')

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  return (
    <Profiler id="App" onRender={onRender}>
      <div className="app">
        <Header now={now} theme={theme} />
        <main className="content">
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
                  sortKey={sortKey}
                  setSortKey={setSortKey}
                  sortDir={sortDir}
                  setSortDir={setSortDir}
                  selectedId={selectedId}
                  setSelectedId={setSelectedId}
                />
              }
            />
            <Route path="/analytics" element={<Analytics employees={employees} />} />
            <Route path="/settings" element={<Settings theme={theme} setTheme={setTheme} />} />
          </Routes>
        </main>
      </div>
    </Profiler>
  )
}
