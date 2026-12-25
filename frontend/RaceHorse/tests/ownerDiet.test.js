import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { dietPeriod, dietReport, mealState } from '../src/features/operations/workflowRules.js'

test('diet periods use calendar days, Monday weeks and whole months across year boundaries', () => {
  assert.deepEqual(dietPeriod('day', '2027-01-01'), { from: '2027-01-01', to: '2027-01-01', previous: '2026-12-31', next: '2027-01-02' })
  // 20/12/2026 is a Sunday: it closes the week that started on Monday 14/12.
  assert.deepEqual(dietPeriod('week', '2026-12-20'), { from: '2026-12-14', to: '2026-12-20', previous: '2026-12-07', next: '2026-12-21' })
  assert.deepEqual(dietPeriod('week', '2026-12-21').from, '2026-12-21')
  assert.deepEqual(dietPeriod('month', '2026-12-20'), { from: '2026-12-01', to: '2026-12-31', previous: '2026-11-01', next: '2027-01-01' })
  assert.deepEqual(dietPeriod('month', '2028-02-29'), { from: '2028-02-01', to: '2028-02-29', previous: '2028-01-01', next: '2028-03-01' })
})

const oats = (plannedQuantity, actualQuantity = null) => [{ supplyId: 1, supplyName: 'Yến mạch', unit: 'kg', plannedQuantity, actualQuantity }]
const log = [
  { id: 1, taskType: 'FEEDING', taskDate: '2026-12-19', meal: 'MORNING', status: 'DONE', items: oats(0.1, 0.1) },
  { id: 2, taskType: 'FEEDING', taskDate: '2026-12-19', meal: 'NOON', status: 'DONE', items: oats(0.2, 0.1) },
  { id: 3, taskType: 'FEEDING', taskDate: '2026-12-19', meal: 'EVENING', status: 'MISSED', items: oats(2) },
  { id: 4, taskType: 'FEEDING', taskDate: '2026-12-20', meal: 'MORNING', status: 'PENDING', overdue: true, items: oats(1) },
  { id: 5, taskType: 'FEEDING', taskDate: '2026-12-20', meal: 'EVENING', status: 'PENDING', overdue: false, items: oats(5) },
  { id: 6, taskType: 'CLEANING', taskDate: '2026-12-20', status: 'DONE', items: [] },
]

test('owner diet report compares only meals already due and flags missed, late and changed meals', () => {
  const report = dietReport(log)
  assert.deepEqual(report.foods, [{ id: 1, name: 'Yến mạch', unit: 'kg', planned: 3.3, actual: 0.2 }])
  assert.deepEqual([report.done, report.missed, report.feedings.length], [2, 1, 5])
  assert.deepEqual(report.attention.map(t => t.id), [2, 3, 4])
  assert.deepEqual(report.days.map(d => d.date), ['2026-12-20', '2026-12-19'])
  assert.equal(report.days[1].meals.NOON.id, 2)
  assert.deepEqual(report.others.map(t => t.id), [6])
  assert.deepEqual(mealState(log[4]), { tone: 'pending', label: 'Chưa cho ăn' })
})

test('feeding colors distinguish progress and exceptions even without timetable quantities', () => {
  assert.deepEqual(log.slice(0, 5).map(task => mealState(task).tone), ['done', 'variance', 'missed', 'late', 'pending'])
  assert.deepEqual(mealState({ status: 'DONE' }), { tone: 'done', label: 'Đã cho ăn' })
  assert.equal(mealState({ status: 'PROJECTED' }).tone, 'neutral')
  assert.equal(mealState({ status: 'PENDING', overdue: true }).attention, true)
})

test('care log loads every page of a long month', async () => {
  // Vite supplies import.meta.env to the API client.
  const server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('../', import.meta.url)),
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('http://care.example.test') },
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null, ws: false },
  })
  const { readCareLog } = await server.ssrLoadModule('/client-api/operationsService.js')
  const original = globalThis.fetch
  const urls = []
  globalThis.fetch = async url => {
    urls.push(String(url))
    const page = Number(new URL(url, 'http://localhost').searchParams.get('page'))
    return new Response(JSON.stringify({ items: [{ id: page }], totalPages: 2 }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }
  try {
    const items = await readCareLog({ id: 'horses/5/care-log?from=2026-12-01&to=2026-12-31', token: 't' })
    assert.deepEqual(items.map(i => i.id), [0, 1])
    assert.match(urls[1], /horses\/5\/care-log\?from=2026-12-01&to=2026-12-31&size=100&page=1$/)
  } finally {
    globalThis.fetch = original
    await server.close()
  }
})
