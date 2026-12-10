import { lazy } from 'react'

const loaders = {
  dashboard: () => import('./pages/Dashboard.jsx'),
  analytics: () => import('./pages/Analytics.jsx'),
  settings: () => import('./pages/Settings.jsx'),
}

export const Dashboard = lazy(loaders.dashboard)
export const Analytics = lazy(loaders.analytics)
export const Settings = lazy(loaders.settings)

export function preload(name) {
  loaders[name]?.()
}
