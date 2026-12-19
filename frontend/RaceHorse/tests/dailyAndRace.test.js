import { test } from 'node:test'
import assert from 'node:assert/strict'
import { horseCostPath, orderByMeal, careSummary, filterTasks, careLogPath, reassignChoices, dietChoices, stockView, raceListPath, entryListPath, isUpcoming, canDecide } from '../src/features/operations/workflowRules.js'

test('diet display and edit keep meals in chronological order without changing API data', () => {
  const items = [{ meal: 'EVENING' }, { meal: 'MORNING' }, { meal: 'NOON' }]
  assert.deepEqual(orderByMeal(items), [items[1], items[2], items[0]])
  assert.equal(items[0].meal, 'EVENING')
})

test('only the owner and manager can follow the cost link for the relevant billing month', () => {
  assert.equal(horseCostPath('HORSE_OWNER', 8, '2026-11-30T23:50:00'), '/owner/finance?horse=8&month=2026-11')
  assert.equal(horseCostPath('CLUB_MANAGER', 8), '/manager/finance?horse=8')
  assert.equal(horseCostPath('HEAD_TRAINER', 8), null)
  assert.equal(horseCostPath('HORSE_OWNER', ''), null)
})

const tasks = [
  { horseId: 5, status: 'DONE', groomId: 1 },
  { horseId: 5, status: 'PENDING', groomId: 2, overdue: true },
  { horseId: 7, status: 'PENDING', groomId: 2 },
  { horseId: 7, status: 'MISSED', groomId: null },
]

test('daily progress counts overdue work only once and scopes filters by horse and groom', () => {
  assert.deepEqual(careSummary(tasks), { total: 4, done: 1, pending: 2, overdue: 1, missed: 1 })
  assert.deepEqual(filterTasks(tasks, 'OVERDUE', '', ''), [tasks[1]])
  assert.deepEqual(filterTasks(tasks, 'PENDING', '7', '2'), [tasks[2]])
  assert.deepEqual(filterTasks(tasks, '', '', 'unassigned'), [tasks[3]])
  assert.equal(filterTasks(tasks, '', '5', '').length, 2)
})

test('date and entry filters go to the correct endpoint, including subsequent pages', () => {
  const from = '2026-12-01'
  const to = '2026-12-14'
  assert.equal(careLogPath('', 0, from, to), null)
  assert.equal(careLogPath('5', 2, from, to), 'horses/5/care-log?page=2&from=2026-12-01&to=2026-12-14')
  assert.equal(raceListPath(1, true, from, to), 'races?includePast=true&page=1&from=2026-12-01&to=2026-12-14')
  assert.equal(entryListPath(2, 4, '5', 'WAITING_OWNER'), 'race-entries?page=2&raceId=4&horseId=5&status=WAITING_OWNER')
  assert.equal(entryListPath(0), 'race-entries?page=0')
})

test('owner decisions expire at the Vietnam cutoff even while the cancellation job is pending', () => {
  const now = Date.parse('2026-12-14T02:30:00Z')
  const entry = { status: 'WAITING_OWNER', approveBy: '2026-12-14T09:30:00', raceDate: '2026-12-17T10:00:00' }
  assert.equal(canDecide(entry, now - 1), true)
  assert.equal(canDecide(entry, now), false)
  assert.equal(canDecide({ ...entry, status: 'CONFIRMED' }, now - 1), false)
  assert.equal(isUpcoming('2026-12-14T02:30:00.123Z', now), true)
  assert.equal(isUpcoming('2026-12-14T09:30', now), false)
})

test('only unfinished work from today onward can move to another available groom', () => {
  const today = '2026-12-19'
  const task = { status: 'PENDING', taskDate: today, groomId: 1 }
  const grooms = [{ groomId: 1, active: true }, { groomId: 2, active: true }, { groomId: 3, active: false }, { groomId: 4, active: true, onLeave: true }]
  const ids = change => reassignChoices({ ...task, ...change }, grooms, today).map(g => g.groomId)
  assert.deepEqual(ids({}), [2])
  assert.deepEqual(ids({ groomId: null }), [1, 2])
  assert.deepEqual(ids({ taskDate: '2026-12-20' }), [2, 4])
  assert.deepEqual(ids({ taskDate: '2026-12-18' }), [])
  for (const status of ['DONE', 'MISSED']) assert.deepEqual(ids({ status }), [])
})

test('stock opens on one area, flags what runs low and searches every area', () => {
  const stocks = [
    { areaId: 2, areaName: 'Khu B', supplyId: 1, supplyCode: 'FEED-HAY', supplyName: 'Cỏ khô', low: true },
    { areaId: 1, areaName: 'Khu A', supplyId: 1, supplyCode: 'FEED-HAY', supplyName: 'Cỏ khô' },
    { areaId: 1, areaName: 'Khu A', supplyId: 2, supplyCode: 'TOOL-BRUSH', supplyName: 'Bàn chải', mismatch: true },
  ]
  const keys = (...args) => stockView(stocks, ...args).rows.map(s => s.areaId + '-' + s.supplyId)
  const first = stockView(stocks, '')
  assert.deepEqual([first.selected, first.showArea, first.attention], ['1', false, 2])
  assert.deepEqual(first.areas, [{ id: '1', name: 'Khu A', attention: 1 }, { id: '2', name: 'Khu B', attention: 1 }])
  assert.deepEqual(keys(''), ['1-2', '1-1'])
  assert.deepEqual(keys('2'), ['2-1'])
  assert.deepEqual(keys('attention'), ['1-2', '2-1'])
  assert.equal(keys('all').length, 3)
  assert.deepEqual(keys('1', ' cỏ KHÔ '), ['1-1', '2-1'])
  assert.deepEqual(stockView([], '').rows, [])
})

test('a diet offers feed and supplements in separate groups, never medicine or tools', () => {
  const supply = (id, name, unit, category) => ({ id, name, unit, category })
  assert.deepEqual(dietChoices([supply(1, 'Dầu hạt lanh', 'ml', 'SUPPLEMENT'), supply(2, 'Cỏ khô', 'kg', 'FEED'),
    supply(3, 'Penicillin', 'lọ', 'MEDICINE'), supply(4, 'Bàn chải', 'cái', 'TOOL')]),
  [['Thức ăn', [[2, 'Cỏ khô (kg)']]], ['Thực phẩm bổ sung', [[1, 'Dầu hạt lanh (ml)']]]])
  assert.deepEqual(dietChoices([]), [])
})
