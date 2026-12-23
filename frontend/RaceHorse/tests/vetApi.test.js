import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

let server, records, care
const base = 'http://vet.example.test'

before(async () => {
  server = await createServer({
    configFile: false,
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(base) },
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null, ws: false },
  })
  records = await server.ssrLoadModule('/client-api/medicalRecordsService.js')
  care = await server.ssrLoadModule('/client-api/medicalCareService.js')
})

after(() => server?.close())

test('the complete treatment queue is scoped by the authenticated backend', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url, request) => {
    const { pathname, searchParams } = new URL(url)
    assert.equal(pathname, '/api/treatment/queue')
    assert.equal(request.headers.get('Authorization'), 'Bearer vet')
    return Response.json({ items: [{ id: 41 + Number(searchParams.get('page')) }], totalPages: 2 })
  })
  assert.deepEqual(await records.listTreatmentQueue({ token: 'vet' }), [{ id: 41 }, { id: 42 }])
  assert.equal(fetch.mock.callCount(), 2)
})

test('weekly checks, current shifts, supplements and clearance use their own requests', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}))
  const root = base + '/api/horses/12/injury-checks'
  await records.getCheckWeek({ id: 12, search: '2026-12-14' })
  assert.equal(fetch.mock.calls[0].arguments[0], root + '?weekOf=2026-12-14')
  const slot = { id: 12, checkDate: '2026-12-17', shift: 'AFTERNOON', planId: 3, body: { note: 'OK' } }
  for (const [options, suffix] of [[{}, ''], [{ supplemental: true }, '/supplements'], [{ clearance: true }, '/clearance']]) {
    await records.saveInjuryCheck({ ...slot, ...options })
    const [url, request] = fetch.mock.calls.at(-1).arguments
    assert.equal(url, root + suffix + '?planId=3&checkDate=2026-12-17&shift=AFTERNOON')
    assert.equal(request.method, 'POST')
    assert.deepEqual(JSON.parse(request.body), slot.body)
  }
})

test('a 409 exposes the pending schedule and completion uses the server-provided successor', async t => {
  const details = { id: 5, type: 'DEWORMING', horseId: 4, status: 'SCHEDULED' }
  const code = 'PREVENTIVE_CARE_ALREADY_SCHEDULED'
  const fetch = t.mock.method(globalThis, 'fetch', async url => url.endsWith('/complete')
    ? Response.json({ ...details, status: 'COMPLETED', nextScheduleId: 6 })
    : Response.json({ code, details, message: 'Đã có lịch.' }, { status: 409 }))
  await assert.rejects(care.createPreventiveCare({ body: { horseId: 4, type: details.type } }), { status: 409, code, details })
  const result = await care.completePreventiveCare({ id: details.id })
  assert.equal(result.nextScheduleId, 6)
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), [
    base + '/api/preventive-care', base + '/api/preventive-care/5/complete',
  ])
})
