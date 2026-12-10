import { memo } from 'react'
import { NavLink } from 'react-router-dom'
import LiveClock from './LiveClock.jsx'
import { preload } from '../routes.js'
import { countRender } from '../perf.js'

function Header() {
  countRender('Header')
  return (
    <header className="header">
      <div className="brand">
        <span className="logo">◆</span> StaffPulse
      </div>
      <nav className="nav">
        <NavLink to="/" end onMouseEnter={() => preload('dashboard')}>Employees</NavLink>
        <NavLink to="/analytics" onMouseEnter={() => preload('analytics')}>Analytics</NavLink>
        <NavLink to="/settings" onMouseEnter={() => preload('settings')}>Settings</NavLink>
      </nav>
      <LiveClock />
    </header>
  )
}

export default memo(Header)
