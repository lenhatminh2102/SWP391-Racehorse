import test from 'node:test'
import assert from 'node:assert/strict'
import { departureRequest, sharedUseRequest, stockCountRequest, allocationPath, careConfirmation } from '../client-api/operationFields.js'
import { readMedicines } from '../src/features/medical/medicalRules.js'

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

const catalog = [{ id: 1, name: 'Demo', quantity: 15 }, { id: 2, name: 'Demo 2', quantity: 12 }]
const line = { supplyId: '1', quantity: '12', durationDays: '2', dosage: 'Demo', instructions: '', dosesPerDay: '3', doseQuantity: '2' }

test('each prescription line keeps its own dose count and optional quantity', () => {
  const f = new URLSearchParams(line)
  for (const [k, v] of Object.entries({ ...line, supplyId: '2', dosesPerDay: '1', doseQuantity: '' })) f.append(k, v)
  const [a, b] = readMedicines(f, catalog)
  assert.equal(a.dosesPerDay, 3)
  assert.equal(a.doseQuantity, 2)
  assert.equal(b.dosesPerDay, 1)
  assert.equal(b.doseQuantity, null)
})

test('invalid doses and rounded totals exceeding dispensed quantity are blocked', () => {
  for (const change of [{ dosesPerDay: '5' }, { dosesPerDay: '1.5' }, { doseQuantity: '2.01' },
    { doseQuantity: '0' }, { doseQuantity: '0.001' }, { doseQuantity: '', quantity: '1' },
    { doseQuantity: '', quantity: '0.01' }]) {
    assert.throws(() => readMedicines(new URLSearchParams({ ...line, ...change }), catalog))
  }
  const decimal = new URLSearchParams({ ...line, quantity: '0.6', doseQuantity: '0.1' })
  assert.equal(readMedicines(decimal, catalog)[0].doseQuantity, 0.1)
})

test('groom records the amount for one dose without sending a new prescription', () => {
  const task = { taskType: 'MEDICATION', items: [{ supplyId: 1, plannedQuantity: 2 }] }
  const f = new URLSearchParams({ 'quantity-1': '1.5', varianceReason: 'Ghi nhận chênh lệch' })
  assert.deepEqual(careConfirmation(task, f).items, [{ supplyId: 1, actualQuantity: 1.5 }])
})

test('a stock count sends every counted supply once', () => {
  const f = new FormData()
  f.set('areaId', '4')
  f.set('note', ' Cuối tháng ')
  for (const [id, quantity, reason] of [['7', '0', ' Hư hỏng '], ['8', '12.5', '']]) {
    f.append('supplyId', id)
    f.append('quantity', quantity)
    f.append('reason', reason)
  }
  assert.deepEqual(stockCountRequest(f), { areaId: 4, note: 'Cuối tháng', items: [
    { supplyId: 7, countedQuantity: 0, reason: 'Hư hỏng' }, { supplyId: 8, countedQuantity: 12.5, reason: null },
  ] })
  f.append('supplyId', '7')
  f.append('quantity', '1')
  f.append('reason', '')
  assert.throws(() => stockCountRequest(f), /một lần/)
})
