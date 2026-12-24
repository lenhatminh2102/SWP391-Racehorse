import test from 'node:test'
import assert from 'node:assert/strict'
import { careConfirmation, dietRequest, raceResult } from '../client-api/operationFields.js'

test('meal lines are numeric, with no duplicate supply in one meal', () => {
  const form = new FormData()
  form.set('horseId', '21')
  for (const meal of ['MORNING', 'EVENING']) {
    form.append('meal', meal)
    form.append('supplyId', '3')
    form.append('quantity', '2.5')
  }
  assert.deepEqual(dietRequest(form), { horseId: 21, items: [
    { meal: 'MORNING', supplyId: 3, quantity: 2.5 },
    { meal: 'EVENING', supplyId: 3, quantity: 2.5 },
  ] })
  form.set('meal', 'NOON')
  form.append('meal', 'NOON')
  assert.throws(() => dietRequest(form), /một lần/)
})

test('a care incident keeps a zero actual amount and trims its explanation', () => {
  const fields = new FormData()
  fields.set('abnormal', 'on')
  fields.set('quantity-3', '0')
  fields.set('varianceReason', ' Bỏ ăn ')
  fields.set('note', 'Cần kiểm tra')
  assert.deepEqual(careConfirmation({ items: [{ supplyId: 3 }] }, fields), {
    abnormal: true, note: 'Cần kiểm tra', varianceReason: 'Bỏ ăn',
    items: [{ supplyId: 3, actualQuantity: 0 }],
  })
})

test('a non-finisher has no rank or finish time, including when correcting a result', () => {
  const fields = new FormData()
  fields.set('finishPosition', '2')
  fields.set('finishTime', '1:23.45')
  fields.set('prizeAmount', '10000')
  assert.deepEqual(raceResult(fields), { notFinished: false, finishPosition: 2, finishTime: '1:23.45', prizeAmount: 10000 })
  fields.set('notFinished', 'on')
  assert.deepEqual(raceResult(fields), { notFinished: true, finishPosition: null, finishTime: null, prizeAmount: 10000 })
})
