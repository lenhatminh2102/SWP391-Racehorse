const localBackend = 'http://localhost:8080'

export const apiProxy = {
  // Preserve Host so same-origin browser requests also pass the backend's CORS check.
  '/api/': { target: localBackend },
  '/uploads': { target: localBackend, changeOrigin: true },
}
