import test from 'node:test'
import assert from 'node:assert/strict'
import { assignedCare, careAreas } from '../src/pages/veterinarian/PreventiveCare/careRules.js'

test('preventive care scopes schedules and both boards to the assigned vet', () => {
  const mine = { id: 1, vetId: 8, stallCode: 'A1' }
  const roster = [mine, { id: 2, vetId: 9 }, { id: 3, vetId: null }]
  const rows = ['1', 2, 3, 4].map(horseId => ({ horseId, status: 'SCHEDULED', dueDate: '2026-12-16' }))
  const areas = [{ horses: rows, horseCount: 4 }, { horses: rows.slice(1) }]
  const result = assignedCare('8', roster, rows, areas)
  assert.deepEqual(result.horses, [mine])
  assert.deepEqual(result.schedules, [rows[0]])
  assert.deepEqual(result.areas, [{ horses: [rows[0]], horseCount: 1 }])
  assert.equal(careAreas(result.horses, result.schedules, '2026-12-17')[0].horses[0].overdueCount, 1)
  for (const id of [null, undefined, 99]) {
    assert.deepEqual(assignedCare(id, roster, rows, areas), { horses: [], schedules: [], areas: [] })
  }
})
