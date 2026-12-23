import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('manager dashboard uses paged main APIs and displays sections independently', async (t) => {
  // Capture hook requests so we can resolve them separately without a browser.
  const server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('../', import.meta.url)),
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('https://api.example.test') },
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null, ws: false },
    plugins: [{
      name: 'capture-dashboard-queries',
      load(id) {
        if (id.endsWith('/hooks/useApiQuery.js')) return `
          export const queries = new Map()
          export function useApiQuery(request, token, options) {
            if (!queries.has(request)) queries.set(request, { token, options, loading: true })
            return queries.get(request)
          }
        `
      },
    }],
  })
  t.after(() => server.close())
  const { default: Dashboard } = await server.ssrLoadModule('/src/pages/club-manager/ManagerDashboard.jsx')
  const { queries } = await server.ssrLoadModule('/src/hooks/useApiQuery.js')
  const render = () => renderToStaticMarkup(createElement(Dashboard, { token: 'manager' }))
  const responses = new Map([
    ['/api/horses?status=ACTIVE&size=1', { totalItems: 123, items: [{}] }],
    ['/api/staff-accounts?size=1', { totalItems: 456, items: [{}] }],
    ['/api/stalls', [{ id: 1, active: true, area: {}, status: 'AVAILABLE' }]],
    ['/api/stalls/available', [{ id: 1 }]],
    ...['SUBMITTED', 'WAITING_STALL', 'SCHEDULED', 'RETURNED'].map(status => [
      `/api/admissions?status=${status}&size=3`,
      status === 'SUBMITTED'
        ? { totalItems: 789, items: [{ id: 1, horse: { name: 'Thunder' }, owner: { fullName: 'Minh' } }] }
        : { totalItems: 0, items: [] },
    ]),
  ])
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.get('Authorization'), 'Bearer manager')
    const path = url.replace('https://api.example.test', '')
    const body = responses.get(path)
    assert.ok(responses.delete(path), path)
    return Response.json(body)
  })
  render()
  assert.equal(queries.size, 4)
  for (const [request, query] of queries) {
    assert.equal(query.options.showPageLoading, false)
    query.data = await request({ token: query.token, ...query.options })
    query.loading = false
    if (query.data.totalItems) assert.ok(render().includes(String(query.data.totalItems)))
  }
  assert.equal(responses.size, 0)
  const html = render()
  for (const value of ['123', '456', '789', 'Thunder', 'Minh']) assert.ok(html.includes(value), value)
})
