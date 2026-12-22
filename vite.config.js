import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Relative paths let the build run on GitHub Pages as well as Vercel or Netlify.
  base: './',
})
