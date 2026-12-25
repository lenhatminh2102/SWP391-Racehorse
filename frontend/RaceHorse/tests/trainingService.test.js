import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const baseUrl = 'http://training.example.test'
let server
let training
let horseService
let trainingLockService

before(async () => {
  // Load the same API client as the browser, with Vite supplying import.meta.env.
  server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('../', import.meta.url)),
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(baseUrl) },
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null, ws: false },
  })
  training = await server.ssrLoadModule('/client-api/trainingService.js')
  horseService = await server.ssrLoadModule('/client-api/horseService.js')
  trainingLockService = await server.ssrLoadModule('/client-api/trainingLockService.js')
})

after(async () => {
  await server?.close()
})

const planBody = {
  horseId: 11, templateId: 2, startDate: '2026-12-07', endDate: '2026-12-21', goal: 'Tăng sức bền',
}
const templateBody = {
  name: 'Hồi phục', servicePackage: 'BASIC', recovery: true, minAgeYears: 1,
  sessionsPerWeek: 2, minDistanceM: 200, maxDistanceM: 1000, lightPct: 90, mediumPct: 10, heavyPct: 0,
}
const sessionBody = {
  sessionDate: '2026-12-07', shift: 'MORNING', distanceM: 600,
  intensity: 'LIGHT', surface: 'TURF', workoutType: 'TRIAL', volume: 'Hai lượt',
}
const evaluation = { rating: 4, comment: 'Đạt mục tiêu', videoUrls: ['https://example.test/review'] }
const cancellation = { reason: 'Sân chưa sẵn sàng' }
const vitals = { heartRateBpm: 80, temperatureC: 38.5, respiratoryRate: 24, speedKmh: 25, weightKg: 480 }

const completion = { runId: 'bc780263-60a3-4428-aef8-35ece1919abc', savedDistanceM: 301, completionNote: 'Nghỉ' }
const cases = [
  ['deleteTrainingTemplate', 'DELETE', '/api/training-templates/1', { id: 1 }],
  ['deleteTrainingPlan', 'DELETE', '/api/training-plans/2', { id: 2 }],
  ['deleteTrainingSession', 'DELETE', '/api/training-sessions/3', { id: 3 }],
  ['deleteDietPlan', 'DELETE', '/api/diet-plans/4', { id: 4 }],
  ['listTrainerVitals', 'GET', '/api/training-sessions/vital-signs?alertsOnly=false&page=0&size=15', { page: 0, size: 15 }],
  ['listTrainerVitals', 'GET', '/api/training-sessions/vital-signs?horseId=6&alertsOnly=true&page=1&size=15',
    { id: 6, search: 'alerts', page: 1, size: 15 }],
  ['getTrainingRules', 'GET', '/api/training/rules', {}],
  ['previewTrainingAssignee', 'GET', '/api/training-sessions/assignee-preview?horseId=11&date=2026-12-20', { id: 11, search: '2026-12-20' }],
  ['completeTrainingSession', 'POST', '/api/training-sessions/15/complete', { id: 15, body: completion }, completion],
  ['listTrainingPlans', 'GET', '/api/training-plans?horseId=11&trainerId=3&phase=BASE&status=ACTIVE&page=0&size=20',
    { horseId: 11, trainerId: 3, phase: 'BASE', status: 'ACTIVE', page: 0, size: 20 }],
  ['listTrainingPlans', 'GET', '/api/training-plans', { horseId: null, status: '' }],
  ['getTrainingPlan', 'GET', '/api/training-plans/12', { id: 12 }],
  ['createTrainingPlan', 'POST', '/api/training-plans', { body: planBody }, planBody],
  ['restoreTrainingPlan', 'PUT', '/api/training-plans/12/restore',
    { id: 12, body: { startDate: '2027-01-01', endDate: '2027-01-07', version: 2 } },
    { startDate: '2027-01-01', endDate: '2027-01-07', version: 2 }],
  ['closeTrainingPlan', 'PUT', '/api/training-plans/12/close', { id: 12 }],
  ['listTrainingTemplates', 'GET', '/api/training-templates', {}],
  ['listTrainingTemplates', 'GET', '/api/training-templates?servicePackage=BASIC', { servicePackage: 'BASIC' }],
  ['listTrainingTemplates', 'GET', '/api/training-templates?servicePackage=ADVANCED', { servicePackage: 'ADVANCED' }],
  ['createTrainingTemplate', 'POST', '/api/training-templates', { body: templateBody }, templateBody],
  ['updateTrainingTemplate', 'PUT', '/api/training-templates/2', { id: 2, body: { ...templateBody, version: 0 } }, { ...templateBody, version: 0 }],
  ['listUncoveredHorses', 'GET', '/api/training-plans/uncovered-horses', {}],
  ['listTrainingSessions', 'GET', '/api/training-sessions?date=2026-12-07', { date: '2026-12-07' }],
  ['listOwnerTrainingSessions', 'GET', '/api/owner/horses/11/training-sessions?page=0&size=20', { id: 11 }],
  ['listPendingTrainingVitals', 'GET', '/api/training-sessions/pending-vitals', {}],
  ['listClubTrainingHorses', 'GET', '/api/horses?status=ACTIVE&registrationStatus=APPROVED&search=Moon&page=0&size=12',
    { search: 'Moon', page: 0, size: 12 }],
  ['getTrainingSession', 'GET', '/api/training-sessions/15', { id: 15 }],
  ['getTrainingSimulation', 'GET', '/api/training-sessions/15/simulation', { id: 15 }],
  ['getTrainingSimulation', 'GET', '/api/training-sessions/15/simulation?runId=bc780263-60a3-4428-aef8-35ece1919abc',
    { id: 15, runId: 'bc780263-60a3-4428-aef8-35ece1919abc' }],
  ['createTrainingSession', 'POST', '/api/training-plans/12/sessions', { planId: 12, body: sessionBody }, sessionBody],
  ['updateTrainingSession', 'PUT', '/api/training-sessions/15', { id: 15, body: sessionBody }, sessionBody],
  ['requestTrainingCancellation', 'POST', '/api/training-sessions/15/cancel-requests', { id: 15, body: cancellation }, cancellation],
  ['listTrainingCancelRequests', 'GET', '/api/training-session-cancel-requests?status=PENDING', { search: 'PENDING' }],
  ['listTrainingCancelRequests', 'GET', '/api/training-session-cancel-requests', { search: '' }],
  ['approveTrainingCancellation', 'POST', '/api/training-session-cancel-requests/3/approve', { id: 3, body: { note: null } }, { note: null }],
  ['rejectTrainingCancellation', 'POST', '/api/training-session-cancel-requests/3/reject', { id: 3, body: cancellation }, cancellation],
  ['startTrainingSession', 'POST', '/api/training-sessions/15/start', { id: 15 }],
  ['completeTrainingSession', 'POST', '/api/training-sessions/15/complete', { id: 15 }],
  ['evaluateTrainingSession', 'POST', '/api/training-sessions/15/evaluate', { id: 15, body: evaluation }, evaluation],
  ['cancelTrainingSession', 'POST', '/api/training-sessions/15/cancel', { id: 15, body: cancellation }, cancellation],
  ['recordTrainingVitals', 'POST', '/api/training-sessions/15/vital-signs', { sessionId: 15, body: vitals }, vitals],
  ['listThresholdAlerts', 'GET', '/api/threshold-alerts?horseId=11&handled=false&page=0&size=20',
    { horseId: 11, handled: false, page: 0, size: 20 }],
  ['handleThresholdAlert', 'PUT', '/api/threshold-alerts/16/handle', { id: 16 }],
  ['getTrainingDashboard', 'GET', '/api/training/dashboard', {}],
  ['getHorseFitness', 'GET', '/api/horses/11/fitness', { id: 11 }],
]

for (const [name, method, path, options, body] of cases) {
  test(`${name} sends ${method} ${path}`, async (t) => {
    const result = { warnings: ['Đã điều chỉnh tải tập.'] }
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(result))
    const signal = new AbortController().signal

    assert.deepEqual(await training[name]({ ...options, token: 'test-token', signal }), result)
    assert.equal(fetch.mock.callCount(), 1)
    const [url, request] = fetch.mock.calls[0].arguments
    assert.equal(url, baseUrl + path)
    assert.equal(request.method ?? 'GET', method)
    if (method === 'GET') {
      // Shared reads own a transport signal. The caller must still be able to cancel its subscription.
      assert.equal(request.signal.aborted, false)
      const cancelled = new AbortController()
      cancelled.abort()
      await assert.rejects(training[name]({ ...options, token: 'test-token', signal: cancelled.signal }), { name: 'AbortError' })
      assert.equal(fetch.mock.callCount(), 1)
    } else {
      assert.equal(request.signal, signal)
    }
    assert.equal(request.headers.get('authorization'), 'Bearer test-token')
    assert.equal(request.headers.get('content-type'), body === undefined ? null : 'application/json')
    assert.equal(request.body, body === undefined ? undefined : JSON.stringify(body))
  })
}

test('video reviews preserve the file order and let the browser supply the multipart boundary', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 15 }))
  const body = new FormData()
  body.set('rating', '5')
  body.append('videos', new File(['one'], 'a.mp4', { type: 'video/mp4' }))
  body.append('videos', new File(['two'], 'b.webm', { type: 'video/webm' }))
  await training.evaluateTrainingSession({ id: 15, body, token: 'trainer' })
  const [url, request] = fetch.mock.calls[0].arguments
  assert.equal(url, baseUrl + '/api/training-sessions/15/evaluate')
  assert.equal(request.headers.get('content-type'), null)
  assert.deepEqual(request.body.getAll('videos').map(file => file.name), ['a.mp4', 'b.webm'])
})

test('place and lift send the reason to the matching training lock endpoint', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ horseId: 11 }))
  await trainingLockService.updateTrainingLock({ id: 11, locked: true, reason: 'Cần theo dõi', token: 'vet-token' })
  await trainingLockService.updateTrainingLock({ id: 11, locked: false, reason: 'Đã đánh giá lại', token: 'vet-token' })
  assert.deepEqual(fetch.mock.calls.map(({ arguments: [url, request] }) => [
    url, request.method, request.headers.get('authorization'), JSON.parse(request.body),
  ]), [
    [baseUrl + '/api/horses/11/training-lock', 'POST', 'Bearer vet-token', { reason: 'Cần theo dõi' }],
    [baseUrl + '/api/horses/11/training-lock/lift', 'POST', 'Bearer vet-token', { reason: 'Đã đánh giá lại' }],
  ])
})

test('a rejected write preserves the backend message and status without retrying', async (t) => {
  const message = 'Ngựa đang khóa huấn luyện.'
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ message }, { status: 409 }))

  await assert.rejects(training.createTrainingPlan({ token: 'test-token', body: planBody }), {
    status: 409,
    message,
  })
  assert.equal(fetch.mock.callCount(), 1)
})

test('the club roster includes approved active horses from later pages', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => {
    const query = new URL(url).searchParams
    assert.equal(query.get('status'), 'ACTIVE')
    assert.equal(query.get('registrationStatus'), 'APPROVED')
    const page = Number(query.get('page'))
    return Response.json({ items: [{ id: page + 11 }], totalPages: 2 })
  })
  assert.deepEqual(await training.listAllClubTrainingHorses({ token: 'test-token' }), [{ id: 11 }, { id: 12 }])
  assert.equal(fetch.mock.callCount(), 2)
})

test('staff assignment confirms the saved horse after a 500 without sending another PUT', async (t) => {
  const persisted = { id: 7, trainerId: 3, vetId: 5 }
  const fetch = t.mock.method(globalThis, 'fetch', async (_, request) => request.method === 'PUT'
    ? Response.json({ message: 'Lỗi hệ thống' }, { status: 500 })
    : Response.json(persisted))

  assert.deepEqual(await horseService.assignHorseStaff({ id: 7, token: 'test-token', body: { trainerId: 3, vetId: null } }), persisted)
  assert.deepEqual(fetch.mock.calls.map(({ arguments: [url, request] }) => [url, request.method ?? 'GET']), [
    [baseUrl + '/api/horses/7/responsible-staff', 'PUT'],
    [baseUrl + '/api/horses/7', 'GET'],
  ])
  assert.equal(fetch.mock.calls[1].arguments[1].cache, 'no-store')
})

test('staff assignment preserves errors when the requested staff cannot be confirmed', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (_, request) => request.method === 'PUT'
    ? Response.json({ message: 'Lỗi hệ thống' }, { status: 500 })
    : Response.json({ id: 7, trainerId: 3, vetId: 1 }))

  await assert.rejects(horseService.assignHorseStaff({ id: 7, token: 'test-token', body: { trainerId: 3, vetId: 5 } }), {
    status: 500, message: 'Lỗi hệ thống',
  })
  assert.equal(fetch.mock.callCount(), 2)
})

test('staff assignment returns permission errors without reading the horse', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'Không có quyền' }, { status: 403 }))

  await assert.rejects(horseService.assignHorseStaff({ id: 7, token: 'test-token', body: { trainerId: 3 } }), { status: 403 })
  assert.equal(fetch.mock.callCount(), 1)
})
