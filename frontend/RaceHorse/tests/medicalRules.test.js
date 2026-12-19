import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readMedicines } from '../src/features/medical/medicalRules.js'
import { getLoginDestination, getMedicalNotificationPath } from '../src/routes/workspaceRoutes.js'

test('prescriptions retain quantities and reject duplicates and insufficient stock', () => {
  const form = new FormData()
  const catalog = [{ id: 5, quantity: 1.5, name: 'Thuốc thử' }]
  form.append('supplyId', '5')
  form.append('quantity', '1.25')
  form.append('dosage', '  Theo phiếu  ')
  form.append('durationDays', '2')
  form.append('instructions', '')
  // HALF_UP rounds 1.25 / 2 to 0.63, so the two doses would require 1.26.
  assert.throws(() => readMedicines(form, catalog), /không đủ cho 2 liều/)
  form.set('quantity', '1.24')
  assert.deepEqual(readMedicines(form, catalog), [
    { supplyId: 5, quantity: 1.24, dosage: 'Theo phiếu', durationDays: 2, dosesPerDay: 1, doseQuantity: null, instructions: null },
  ])
  form.set('quantity', '1.51')
  assert.throws(() => readMedicines(form, catalog), /Tồn kho không đủ/)
  form.append('supplyId', '5')
  assert.throws(() => readMedicines(form, catalog), /mỗi thuốc một lần/)
})

test('incident and race notifications open routes for the appropriate roles', () => {
  assert.equal(getMedicalNotificationPath('/vet/incidents/52', 'VETERINARIAN'), '/medical/incidents?incidentId=52')
  assert.equal(getMedicalNotificationPath('/vet/incidents/52', 'GROOM'), null)
  assert.equal(getMedicalNotificationPath('/groom/incidents/52', 'GROOM'), '/groom/incidents?incidentId=52')
  assert.equal(getMedicalNotificationPath('/manager/incidents/52', 'CLUB_MANAGER', 13), '/manager/incidents?incidentId=52&notificationId=13')
  assert.equal(getMedicalNotificationPath('/manager/incidents/52', 'VETERINARIAN'), null)
  assert.equal(getMedicalNotificationPath('/horses/8', 'HORSE_OWNER'), '/owner/health?horseId=8')
  assert.equal(getMedicalNotificationPath('/race-entries/17', 'HEAD_TRAINER'), '/race-entries/17')
  assert.equal(getMedicalNotificationPath('/race-entries/17', 'GROOM'), null)
  assert.equal(getLoginDestination('HEAD_TRAINER', '/training/health?horseId=7'), '/training/health?horseId=7')
  assert.equal(getLoginDestination('HORSE_OWNER', '/manager/incidents'), '/owner/dashboard')
})
