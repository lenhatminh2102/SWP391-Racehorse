const localBackend = 'http://localhost:8080'

export const apiProxy = {
  // Vite also serves the JavaScript modules in this directory under /api/.
  // Preserve Host so same-origin browser requests also pass the backend's CORS check.
  '^/api/(?![^/?]+\\.js(?:\\?|$))': { target: localBackend },
  '/uploads': { target: localBackend, changeOrigin: true },
}
