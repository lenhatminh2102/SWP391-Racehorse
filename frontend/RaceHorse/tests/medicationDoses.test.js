import test from 'node:test'
import assert from 'node:assert/strict'
import { courseSummary, doseCounts, dosesByDay, doseState } from '../src/features/medical/medicationDoses.js'

test('summarises dose times, doses per day and the course dates', () => {
  assert.equal(courseSummary({ doseTimes: ['08:00:00', '20:00:00'], dosesPerDay: 2, startDate: '2026-12-18', endDate: '2026-12-21' }),
    'Giờ uống 08:00, 20:00 · 2 liều/ngày · 18/12 → 21/12')
  assert.equal(courseSummary({}), '')
})

test('says who gave a dose, or that nobody has yet', () => {
  assert.deepEqual(doseState({ status: 'DONE', groomName: 'Groom 1', doneAt: '2026-12-18T08:12:00' }), { label: 'Đã cho · Groom 1 lúc 08:12', tone: 'done' })
  assert.equal(doseState({ status: 'PENDING', overdue: true, groomName: 'Groom 1' }).label, 'Quá giờ, chưa cho · Groom 1')
  assert.equal(doseState({ status: 'PENDING', overdue: false, groomName: null }).label, 'Chưa tới giờ · Chưa có Groom nhận')
  assert.equal(doseState({ status: 'MISSED' }).tone, 'danger')
})

test('counts given doses and groups doses by day', () => {
  const doses = [
    { taskId: 1, date: '2026-12-18', status: 'DONE' },
    { taskId: 2, date: '2026-12-18', status: 'PENDING', overdue: true },
    { taskId: 3, date: '2026-12-19', status: 'PENDING' },
  ]
  assert.deepEqual(doseCounts(doses), { done: 1, missed: 1, total: 3 })
  assert.deepEqual(dosesByDay(doses).map((day) => [day.label, day.items.length]), [['18/12', 2], ['19/12', 1]])
})
