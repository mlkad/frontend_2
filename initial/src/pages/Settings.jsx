export default function Settings({ theme, setTheme }) {
  return (
    <div className="settings">
      <h2>Settings</h2>
      <label className="setting">
        <span>Theme</span>
        <select value={theme} onChange={(e) => setTheme(e.target.value)}>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      <p className="muted">Dataset: 10,000 generated employee records (seed 42).</p>
    </div>
  )
}
