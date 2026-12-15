import test from 'node:test'
import assert from 'node:assert/strict'
import { trainingWeek } from '../src/features/training/trainingWeek.js'

test('a Sunday belongs to the preceding Monday, including across New Year', () => {
  assert.deepEqual(trainingWeek('2027-01-03'), [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
  ])
  assert.equal(trainingWeek('2027-01-04')[0], '2027-01-04')
  assert.equal(trainingWeek('2028-03-01')[1], '2028-02-29')
})
