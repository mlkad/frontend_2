import { NavLink } from 'react-router-dom'
import { countRender } from '../perf.js'

export default function Header({ now }) {
  countRender('Header')
  return (
    <header className="header">
      <div className="brand">
        <span className="logo">◆</span> StaffPulse
      </div>
      <nav className="nav">
        <NavLink to="/" end>Employees</NavLink>
        <NavLink to="/analytics">Analytics</NavLink>
        <NavLink to="/settings">Settings</NavLink>
      </nav>
      <div className="clock" data-testid="clock">
        Last sync: {now.toLocaleTimeString('en-GB')}
      </div>
    </header>
  )
}
