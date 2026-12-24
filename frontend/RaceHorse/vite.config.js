import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import { apiProxy } from './client-api/apiConfig.js'

export default defineConfig(({ mode }) => ({
  devtools: false,
  define: {
    'import.meta.env.VITE_API_BASE_URL': JSON.stringify(
      loadEnv(mode, process.cwd(), 'VITE_').VITE_API_BASE_URL || '/',
    ),
  },
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js$/ }],
        },
      },
    },
  },
  server: {
    port: 3000,
    strictPort: true,
    proxy: apiProxy,
  },
  preview: {
    port: 3000,
    strictPort: true,
    proxy: apiProxy,
  },
}))
