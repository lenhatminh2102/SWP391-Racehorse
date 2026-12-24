import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { filterStalls, groomLabel } from '../src/pages/club-manager/stallRules.js'

const baseUrl = 'http://manager.example.test'
const token = 'test-token'
const area = { id: 5, name: 'Khu A' }
const stall = {
  id: 21, code: 'A-01', area, active: true, status: 'OCCUPIED',
  horse: { id: 15, name: 'Gió', code: 'H15' }, groomId: 7, groomName: 'Lê Nam',
}
const vacant = { id: 22, code: 'A-02', area, active: true, status: 'AVAILABLE', groomId: null }
let server
let assignStallGroom

before(async () => {
  server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('../', import.meta.url)),
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(baseUrl) },
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null, ws: false },
  })
  const manager = await server.ssrLoadModule('/client-api/managerService.js')
  assignStallGroom = manager.assignStallGroom
})
after(() => server?.close())

test('stall selector supports both available stalls and detailed admission stalls', async () => {
  const { default: StallSelect } = await server.ssrLoadModule('/src/pages/club-manager/StallSelect.jsx')
  const stalls = [
    { id: 23, code: 'B-01', areaName: 'Khu B', groomName: 'Minh' },
    { ...vacant, area: { ...area, quarantine: true }, status: 'RESERVED' },
    { id: 24, code: 'C-01' },
  ]
  const html = renderToStaticMarkup(createElement(StallSelect, { stalls, value: '23', onChange() {} }))
  assert.ok(html.includes('B-01 · Khu B · Minh'))
  assert.ok(html.includes('A-02 · Khu A · Cách ly · Giữ cho hồ sơ này'))
  assert.ok(html.includes('C-01</option>'))
})

test('stall filters combine groom ID, area, horse, groom name and status', () => {
  const other = { ...stall, id: 23, code: 'B-01', area: { id: 8 }, groomId: 9 }
  const stalls = [stall, vacant, other]
  assert.deepEqual(filterStalls(stalls, { groomId: 'unassigned' }), [vacant])
  assert.deepEqual(filterStalls(stalls, { groomId: 7, search: ' gIÓ ' }), [stall])
  assert.deepEqual(filterStalls(stalls, { search: 'H15', status: 'AVAILABLE' }), [])
  assert.deepEqual(filterStalls(stalls, { areaId: '8', search: 'lê nam' }), [other])
  assert.equal(groomLabel(vacant), 'Chưa phân công')
  assert.equal(groomLabel({ groomId: 7 }), 'Groom #7')
})

for (const item of [vacant, stall]) {
  test(`assign Groom on ${item.status} stall without modifying area, code, horse or status`, async (t) => {
    const result = { ...item, groomId: 11, groomName: 'Minh' }
    const fetch = t.mock.method(globalThis, 'fetch', async (_, request) =>
      Response.json(request.method === 'PUT' ? result : [stall, vacant]))
    assert.deepEqual(await assignStallGroom({ token, stall: item, groomId: 11 }), result)
    const calls = fetch.mock.calls.map(({ arguments: [url, request] }) => [
      url, request.method ?? 'GET', request.headers.get('authorization'), request.body && JSON.parse(request.body),
    ])
    assert.deepEqual(calls, [
      [baseUrl + '/api/stalls?areaId=5', 'GET', 'Bearer test-token', undefined],
      [baseUrl + '/api/stalls/' + item.id, 'PUT', 'Bearer test-token', { code: item.code, areaId: 5, groomId: 11 }],
    ])
  })
}

test('missing, invalid or unchanged groom cannot clear the current assignment', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json([]))
  for (const groomId of [undefined, null, -3, 0, 2.5, stall.groomId]) {
    await assert.rejects(assignStallGroom({ token, stall, groomId }), /chọn Groom mới/)
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('a stale assignment, occupant, code or area stops the PUT and requests a refresh', async (t) => {
  let board
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(board))
  for (const change of [null, { groomId: 8 }, { horse: null }, { code: 'A-03' }, { area: { id: 8 } }]) {
    board = change ? [{ ...stall, ...change }] : []
    await assert.rejects(assignStallGroom({ token, stall, groomId: 11 }), { status: 409 })
  }
  assert.ok(fetch.mock.calls.every(({ arguments: [, request] }) => !request.method))
})

test('server validation is returned if the selected Groom has been deactivated', async (t) => {
  const message = 'Cần chọn nhân viên chăm sóc đang hoạt động.'
  t.mock.method(globalThis, 'fetch', async (_, request) => request.method === 'PUT'
    ? Response.json({ message }, { status: 400 }) : Response.json([stall]))
  await assert.rejects(assignStallGroom({ token, stall, groomId: 11 }), { status: 400, message })
})
