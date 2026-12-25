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
  const statuses = ['SUBMITTED', 'WAITING_STALL', 'SCHEDULED', 'RETURNED']
  const queue = '/api/admissions?' + new URLSearchParams({ status: statuses.join(','), size: 50 })
  const responses = new Map([
    ['/api/horses?status=ACTIVE&size=1', { totalItems: 123, items: [{}] }],
    ['/api/staff-accounts?size=1', { totalItems: 456, items: [{}] }],
    ['/api/stalls', [{ id: 1, active: true, area: {}, status: 'AVAILABLE' }]],
    ['/api/stalls/available', [{ id: 1 }]],
    [queue, { totalItems: 5, items: [
      ...Array.from({ length: 4 }, (_, id) => ({ id, status: 'SUBMITTED', horse: { name: 'Horse' + id } })),
      { id: 5, status: 'SCHEDULED', horse: { name: 'Thunder' }, owner: { fullName: 'Minh' } },
    ] }],
  ])
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.get('Authorization'), 'Bearer manager')
    const path = url.replace('https://api.example.test', '')
    const body = responses.get(path)
    assert.ok(responses.delete(path), path)
    return Response.json(body)
  })
  assert.equal(renderToStaticMarkup(createElement(Dashboard)), '')
  assert.equal(queries.size, 0)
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
  for (const value of ['123', '456', 'Thunder', 'Minh', 'Hồ sơ chưa hẹn khám, 4 hồ sơ']) assert.ok(html.includes(value), value)
  assert.ok(!html.includes('Horse3'))

  // A quick return must not send any more requests.
  for (const [request, query] of queries) {
    assert.deepEqual(await request({ token: query.token }), query.data)
  }
  const { clearReads } = await server.ssrLoadModule('/client-api/sharedClient.js')
  clearReads()
  responses.set(queue, { totalItems: 789, items: [{ status: 'SUBMITTED' }] })
  for (const status of statuses) {
    responses.set(`/api/admissions?status=${status}&size=3`, {
      totalItems: status === 'SUBMITTED' ? 789 : 0, items: [],
    })
  }
  const [load, query] = [...queries].find(([, section]) => section.data[0]?.status === 'SUBMITTED')
  query.data = await load({ token: query.token })
  assert.ok(render().includes('789'))
  assert.equal(responses.size, 0)
})
