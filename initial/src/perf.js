export const renderLog = []

if (typeof window !== 'undefined') {
  window.__RENDER_LOG__ = renderLog
  window.__RENDER_COUNTS__ = window.__RENDER_COUNTS__ || {}
}

export function onRender(id, phase, actualDuration, baseDuration, startTime, commitTime) {
  renderLog.push({ id, phase, actualDuration, baseDuration, startTime, commitTime })
}

export function countRender(name) {
  if (typeof window === 'undefined') return
  window.__RENDER_COUNTS__[name] = (window.__RENDER_COUNTS__[name] || 0) + 1
}
