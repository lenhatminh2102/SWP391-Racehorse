import test from 'node:test'
import assert from 'node:assert/strict'
import { departureRequest, sharedUseRequest, allocationPath } from '../api/operationFields.js'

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

test('shared use is linked to an in-stock tool and its own area', () => {
  const stock = { category: 'TOOL', areaId: 4, supplyId: 7, quantity: 2 }
  const f = new URLSearchParams({ quantity: '1.5', note: '  Khu A ', areaId: '8' })
  assert.deepEqual(sharedUseRequest(stock, f), { quantity: 1.5, note: 'Khu A', areaId: 4, supplyId: 7 })
  assert.throws(() => sharedUseRequest({ ...stock, category: 'FEED' }, f))
  for (const quantity of ['0', '-1', '3', 'NaN', '0.001']) {
    f.set('quantity', quantity)
    assert.throws(() => sharedUseRequest(stock, f))
  }
})

test('allocation sends the selected month and rejects invalid or future months', () => {
  assert.equal(allocationPath('2026-12', today), 'supplies/shared-usage/allocate?month=2026-12')
  for (const m of ['', '2026-13', '2027-01', '2020-04&month=2020-02']) assert.throws(() => allocationPath(m, today))
})
