import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mode === 'analyze' &&
      visualizer({ filename: 'stats.html', gzipSize: true, brotliSize: true, template: 'treemap' }),
  ].filter(Boolean),
  resolve: {
    alias:
      mode === 'profile'
        ? [
            { find: /^react-dom$/, replacement: 'react-dom/profiling' },
            { find: /^scheduler\/tracing$/, replacement: 'scheduler/tracing-profiling' },
          ]
        : [],
  },
  build: {
    sourcemap: mode === 'analyze',
    outDir: mode === 'profile' ? 'dist-profile' : 'dist',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id)) return 'vendor-react'
          if (id.includes('react-window') || id.includes('memoize-one')) return 'vendor-window'
          return undefined
        },
      },
    },
  },
}))
