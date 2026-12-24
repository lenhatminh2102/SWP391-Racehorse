import test from 'node:test'
import assert from 'node:assert/strict'
import { dailyHealthBody } from '../src/features/medical/dailyHealthRules.js'
import { appointmentTiming } from '../src/features/medical/monitoring.js'

test('appointments open at the start of the assigned Vietnamese shift', () => {
  const day = '2026-12-22'
  const timing = (shift, time) => appointmentTiming(day, shift, day, new Date(day + 'T' + time + ':00+07:00'))
  assert.equal(timing('MORNING', '07:59'), 'future')
  assert.equal(timing('MORNING', '08:00'), 'current')
  assert.equal(timing('AFTERNOON', '12:59'), 'future')
  assert.equal(timing('AFTERNOON', '13:00'), 'current')
  assert.equal(timing(null, '07:59'), 'current')
})

const sheet = { checkDate: '2026-12-22', recordId: 42,
  labels: ['Ăn uống', 'Hành vi', 'Vùng tổn thương', 'Dấu hiệu đau', 'Vận động'] }
const normal = sheet.labels.map(() => 'NORMAL')

test('preserves server labels, date and record without reporting normal checks', () => {
  const form = new FormData()
  form.set('incidentType', 'FEVER')
  const body = dailyHealthBody(sheet, normal, form)
  assert.deepEqual(body, { checkDate: sheet.checkDate, recordId: 42,
    items: sheet.labels.map(label => ({ label, finding: 'NORMAL', note: null })) })
})

test('abnormal checks share one incident type and unchecked items need a reason', () => {
  const form = new FormData()
  const values = [...normal]
  values[1] = 'NOT_ASSESSED'
  values[3] = values[4] = 'ABNORMAL'
  form.set('note1', '  ')
  assert.throws(() => dailyHealthBody(sheet, values, form), /Hành vi/)
  form.set('note1', ' Chưa quan sát được ')
  form.set('incidentType', 'LAMENESS')
  const body = dailyHealthBody(sheet, values, form)
  assert.equal(body.incidentType, 'LAMENESS')
  assert.equal(body.items[1].note, 'Chưa quan sát được')
})
