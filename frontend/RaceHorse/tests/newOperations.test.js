import test from 'node:test'
import assert from 'node:assert/strict'
import { departureRequest } from '../api/operationFields.js'

const horse = { lifeStatus: 'ACTIVE', admittedAt: '2026-11-01' }
const today = '2026-12-15'

test('departures require confirmation, a supported reason and an active stay', () => {
  const f = new URLSearchParams({ type: 'SOLD', departureDate: today, note: '  abc  ' })
  assert.throws(() => departureRequest(horse, f, today))
  f.set('confirmed', 'on')
  assert.deepEqual(departureRequest(horse, f, today), { type: 'SOLD', departureDate: today, note: 'abc' })
  assert.throws(() => departureRequest({ ...horse, lifeStatus: 'SOLD' }, f, today))
  for (const date of ['2026-12-16', '2026-10-31', '']) {
    f.set('departureDate', date)
    assert.throws(() => departureRequest(horse, f, today))
  }
  f.set('departureDate', today)
  f.set('type', 'ACTIVE')
  assert.throws(() => departureRequest(horse, f, today))
})
