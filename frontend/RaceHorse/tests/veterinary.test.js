import assert from 'node:assert/strict'
import test from 'node:test'
import { canLiftTrainingLock, examRestrictions, mayEditRecord, readMedicines, recordChanges, recordLocations } from '../src/features/medical/medicalRules.js'
import { daysLabel, doseLabel, schedulePayload, templatePayload } from '../src/pages/veterinarian/PreventiveCare/careRules.js'
import { getLoginDestination, getMedicalNotificationPath, groomIncidentReportPath } from '../src/routes/workspaceRoutes.js'

test('medical notices respect role and carry the unread notification ID to the matching detail', () => {
  assert.equal(getMedicalNotificationPath('/vet/incidents/41', 'VETERINARIAN', 19), '/medical/incidents?incidentId=41&notificationId=19')
  assert.equal(getMedicalNotificationPath('/groom/incidents/41', 'GROOM', 2), '/groom/incidents?incidentId=41&notificationId=2')
  assert.equal(getMedicalNotificationPath('/vet/incidents/41', 'GROOM', 2), null)
  assert.equal(getMedicalNotificationPath('/horse-workflow.html?areaId=4&routineDate=2026-12-14', 'VETERINARIAN', 9),
    '/medical/health?routineDate=2026-12-14&areaId=4&notificationId=9')
})

test('the admission notice opens the groom roster and its report link selects the horse', () => {
  const path = getMedicalNotificationPath('/groom/horses/19', 'GROOM')
  assert.equal(path, '/groom/horses?horseId=19')
  assert.equal(getLoginDestination('GROOM', path), path)
  assert.equal(getLoginDestination('HORSE_OWNER', path), '/owner/dashboard')
  assert.equal(getMedicalNotificationPath('/groom/horses/19', 'CLUB_MANAGER'), null)
  assert.equal(groomIncidentReportPath(19), '/groom/incidents?reportHorse=19')
})

test('an injury needs a location and a severity, and a manual lock needs a nonblank reason', () => {
  const form = { injury: true, locations: ['Vai', 'Cổ'], severity: 'MILD', placeLock: true, reason: ' Nghỉ tập ' }
  assert.deepEqual(examRestrictions(form), { injuryLocations: ['Vai', 'Cổ'], severity: 'MILD', placeLock: true, lockReason: 'Nghỉ tập' })
  assert.throws(() => examRestrictions({ ...form, locations: [] }), /vị trí/)
  assert.throws(() => examRestrictions({ ...form, severity: '' }), /mức độ/)
  assert.throws(() => examRestrictions({ ...form, reason: '  ' }), /lý do/)
  assert.deepEqual(examRestrictions({ ...form, recovered: true, followUpDate: '2030-01-01' }), { injuryLocations: [], placeLock: false })
})

test('lifting requires an active lock and a newer recovery record for an eligible horse', () => {
  const horse = { trainingLocked: true, healthStatus: 'ELIGIBLE' }
  const lock = { medicalRecordId: 79, placedAt: '2026-12-14T10:00:00', liftedAt: null }
  const exam = { id: 80, examDate: '2026-12-14T04:00:00Z', examType: 'FOLLOW_UP', recovered: true }
  assert.ok(canLiftTrainingLock(horse, lock, exam))
  assert.equal(canLiftTrainingLock(horse, null, exam), false)
  assert.equal(canLiftTrainingLock({ ...horse, trainingLocked: false }, lock, exam), false)
  assert.equal(canLiftTrainingLock({ ...horse, healthStatus: 'INJURED' }, lock, exam), false)
  assert.equal(canLiftTrainingLock(horse, { ...lock, liftedAt: exam.examDate }, exam), false)
  assert.equal(canLiftTrainingLock(horse, { ...lock, medicalRecordId: 81 }, exam), false)
  assert.equal(canLiftTrainingLock(horse, { ...lock, placedAt: '2026-12-14T12:00:00' }, exam), false)
  for (const change of [{ recovered: false }, { examType: 'ROUTINE' }, { examDate: null }]) {
    assert.equal(canLiftTrainingLock(horse, lock, { ...exam, ...change }), false)
  }
})

test('a record is editable only by its veterinarian for less than 24 hours in Vietnam time', () => {
  const vet = { id: 2, role: 'VETERINARIAN' }
  const entry = { vetId: 2, examDate: '2026-12-13T11:00:00' }
  const expires = Date.parse('2026-12-14T04:00:00Z')
  assert.ok(mayEditRecord(vet, entry, expires - 1))
  assert.equal(mayEditRecord(vet, entry, expires), false)
  assert.equal(mayEditRecord({ ...vet, id: 3 }, entry, expires - 1), false)
  assert.equal(mayEditRecord({ ...vet, role: 'CLUB_MANAGER' }, entry, expires - 1), false)
})

test('patches preserve legacy and multiple locations, omit unchanged fields, medicine and fees', () => {
  const entry = { diagnosis: 'Ghi nhận', severity: 'MILD', injuryLocation: 'Vai' }
  assert.deepEqual(recordLocations(entry), ['Vai'])
  const form = new FormData()
  form.set('diagnosis', ' Ghi nhận ')
  form.set('examFee', '80000')
  form.set('medicines', '1')
  form.set('treatmentPlan', 'Theo dõi')
  assert.deepEqual(recordChanges(form, entry, ['Vai']), { treatmentPlan: 'Theo dõi' })
  assert.deepEqual(recordChanges(form, entry, ['Vai', 'Cổ']), { treatmentPlan: 'Theo dõi', injuryLocations: ['Vai', 'Cổ'] })
  assert.throws(() => recordChanges(form, entry, []), /vị trí/)
  assert.deepEqual(recordChanges(form, { ...entry, injuryLocations: ['Vai', 'Cổ'] }, ['Vai', 'Cổ']), { treatmentPlan: 'Theo dõi' })
})

test('prescription checks every line including duplicate, out of stock and precision errors', () => {
  const catalog = [{ id: 1, name: 'A', quantity: 2 }, { id: 2, name: 'B', quantity: 1 }]
  function read(second, amount) {
    const form = new FormData()
    for (const [id, quantity] of [[1, 2], [second, amount]]) {
      for (const [key, value] of Object.entries({ supplyId: id, quantity, dosage: 'Mẫu', durationDays: 1, instructions: '' })) form.append(key, value)
    }
    return readMedicines(form, catalog)
  }
  assert.equal(read(2, '0.25')[1].quantity, 0.25)
  assert.throws(() => read(1, '1'), /mỗi thuốc/)
  assert.throws(() => read(2, '2'), /không đủ cho B/)
  assert.throws(() => read(2, '0.001'), /Số lượng/)
  assert.throws(() => read(2, '0'), /Số lượng/)
})

test('template sends enabled vaccines with dose interval only for multiple doses', () => {
  const form = new FormData()
  form.set('dewormingEveryDays', '90')
  assert.deepEqual(templatePayload(form), { dewormingEveryDays: 90, vaccines: [] })
  for (const code of ['TETANUS', 'RABIES']) {
    form.append('vaccine', code)
    form.set(code + '.firstAfterDays', '6')
    form.set(code + '.primaryDoses', code === 'TETANUS' ? '2' : '1')
    form.set(code + '.doseIntervalDays', '28')
    form.set(code + '.boosterEveryDays', '360')
  }
  assert.deepEqual(templatePayload(form).vaccines, [
    { vaccine: 'TETANUS', firstAfterDays: 6, primaryDoses: 2, doseIntervalDays: 28, boosterEveryDays: 360 },
    { vaccine: 'RABIES', firstAfterDays: 6, primaryDoses: 1, boosterEveryDays: 360 },
  ])
})

test('automatic care preserves intervals and daily hoof date', () => {
  const form = new FormData()
  form.set('repeatEveryDays', '40')
  form.set('dueDate', '2030-01-14')
  form.set('note', '')
  assert.deepEqual(schedulePayload(form), { dueDate: '2030-01-14', repeatEveryDays: 40, note: null })
  assert.deepEqual(schedulePayload(form, { templateId: 7 }), { dueDate: '2030-01-14', note: null })
  assert.deepEqual(schedulePayload(form, { dailyHoof: true, dueDate: '2030-01-13' }), { dueDate: '2030-01-13', note: null })
})

test('care countdown distinguishes missing, overdue and due today, boosters count from the end of primary doses', () => {
  assert.deepEqual([null, -2, 0, 5].map(daysLabel), ['Chưa có lịch chờ', 'Quá hạn 2 ngày', 'Hôm nay', 'Còn 5 ngày'])
  assert.equal(doseLabel({ vaccineName: 'A', primaryDoses: 2, doseNumber: 2 }), 'Mũi 2/2')
  assert.equal(doseLabel({ vaccineName: 'A', primaryDoses: 2, doseNumber: 3, booster: true }), 'Nhắc lần 1')
  assert.equal(doseLabel({ type: 'VACCINATION' }), '')
})
