import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' lets the build work on GitHub Pages sub-paths (e.g. /abishek-portfolio-files/)
export default defineConfig({
  plugins: [react()],
  base: './',
})
