import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dailyCare } from '../src/features/operations/trainerCare.js'

const roster = [{ id: 1, trainerId: 8 }, { id: 2, trainerId: 7 }]
const meal = { horseId: 1, horseName: 'Mây', groomId: 4, taskType: 'FEEDING', meal: 'MORNING', status: 'DONE', dueTime: '06:00' }
const tasks = [
  { ...meal, id: 1, dueTime: '07:00' }, { ...meal, id: 2 },
  { ...meal, id: 3, taskType: 'CLEANING', meal: null, status: 'PENDING', overdue: true, groomId: null },
  { ...meal, id: 4, horseId: 2, horseName: 'Sao', status: 'MISSED' },
]

test('daily care keeps all records per meal and separates non-feeding tasks', () => {
  const board = dailyCare(tasks, roster, '8', {})
  assert.equal(board.rows.length, 1)
  assert.deepEqual(board.rows[0].slots.MORNING.map(t => t.id), [1, 2])
  assert.deepEqual(board.rows[0].tasks.map(t => t.id), [2, 3, 1])
  assert.equal(board.rows[0].slots.other[0].taskType, 'CLEANING')
  assert.deepEqual(board.feeding, { done: 1, total: 1, repeated: 1 })
  assert.equal(board.other.total, 1)
  assert.equal(board.counts.total, 3)
  assert.equal(board.counts.overdue, 1)
})

test('a second pending record keeps the meal unconfirmed while both entries remain visible', () => {
  const mixed = [tasks[0], { ...tasks[1], status: 'PENDING' }]
  const board = dailyCare(mixed, roster, 8, {})
  assert.deepEqual(board.feeding, { done: 0, total: 1, repeated: 1 })
  assert.equal(board.rows[0].tasks.length, 2)
})

test('club and employee filters keep correct totals and do not mix trainers', () => {
  const board = dailyCare(tasks, roster, 8, { club: true, status: 'MISSED' })
  assert.equal(board.feeding.total, 2)
  assert.equal(board.rows[0].id, '2')
  assert.equal(dailyCare(tasks, roster, 8, { horse: '2' }).rows.length, 0)
  const vacant = dailyCare(tasks, roster, 8, { employee: 'unassigned', status: 'OVERDUE' })
  assert.equal(vacant.feeding.total, 0)
  assert.equal(vacant.rows[0].tasks[0].id, 3)
  assert.equal(dailyCare(tasks, [], 8, {}).rows.length, 0)
})

test('care rows use the matching horse profile photo even when tasks and roster order differ', () => {
  const horses = [{ ...roster[1], photoUrl: '/uploads/sao.jpg' }, { ...roster[0], photoUrl: 'https://example.org/may.jpg' }]
  const { rows } = dailyCare(tasks, horses, 8, { club: true })
  assert.deepEqual(rows.map(row => [row.id, row.photoUrl]), [['1', 'https://example.org/may.jpg'], ['2', '/uploads/sao.jpg']])
  assert.equal(dailyCare(tasks, [], 8, { club: true }).rows[0].photoUrl, undefined)
})
