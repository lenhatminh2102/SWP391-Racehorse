import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canAmendOwnerHorse } from '../client-api/horseForm.js'
import { getLoginDestination, getMedicalNotificationPath, operationRole } from '../src/routes/workspaceRoutes.js'
import { injuryFields, readInjuries } from '../src/features/medical/injuryLocations.js'
import { admissionProgressLabel, canAdmit, canCheckOriginals, rosterReviewStep, submittedReviewActions } from '../src/pages/club-manager/stallRules.js'

test('only the manager can return to the commitment editor after login', () => {
  const path = '/manager/commitment'
  assert.equal(getLoginDestination('CLUB_MANAGER', path), path)
  for (const role of ['HORSE_OWNER', 'GROOM', 'HEAD_TRAINER', 'VETERINARIAN']) {
    assert.notEqual(getLoginDestination(role, path), path)
  }
})

test('operation links take only the appropriate role to an actionable page', () => {
  assert.equal(getMedicalNotificationPath('/diet-plans/11', 'VETERINARIAN'), '/medical/daily?diet=11')
  assert.equal(getMedicalNotificationPath('/diet-plans/11', 'GROOM'), null)
  assert.equal(getMedicalNotificationPath('/training/diet-plans', 'HEAD_TRAINER'), '/training/diet-plans')
  assert.equal(getMedicalNotificationPath('/training/diet-plans', 'VETERINARIAN'), null)
  assert.equal(getMedicalNotificationPath('/supply-requests', 'GROOM'), '/groom/inventory?tab=requests')
  assert.equal(getMedicalNotificationPath('/manager/care-tasks?overdue=true', 'CLUB_MANAGER'), '/manager/daily?overdue=true')
  assert.equal(getMedicalNotificationPath('/groom/care-tasks', 'CLUB_MANAGER'), null)
  assert.equal(getMedicalNotificationPath('/races/2', 'HORSE_OWNER'), '/owner/races?race=2')
  assert.equal(getMedicalNotificationPath('/races/2?next=anything', 'HORSE_OWNER'), null)
})

test('daily care is restricted to groom, vet and manager, including login and notification links', () => {
  for (const [role, prefix] of [['GROOM','groom'], ['VETERINARIAN','medical'], ['CLUB_MANAGER','manager']]) {
    const path = '/' + prefix + '/daily'
    assert.equal(operationRole(path), role)
    assert.equal(getLoginDestination(role, path), path)
  }
  for (const [role, prefix] of [['HORSE_OWNER','owner'], ['HEAD_TRAINER','training']]) {
    const path = '/' + prefix + '/daily'
    assert.equal(operationRole(path), null)
    assert.notEqual(getLoginDestination(role, path + '?diet=5'), path + '?diet=5')
    assert.equal(getMedicalNotificationPath('/diet-plans/5', role)?.includes('/daily') ?? false, false)
  }
  assert.equal(getMedicalNotificationPath('/horses/18/diet', 'GROOM'), '/groom/daily?dietHorse=18')
  assert.equal(getMedicalNotificationPath('/horses/18/diet', 'CLUB_MANAGER'), null)
  assert.equal(getMedicalNotificationPath('/horses/18', 'VETERINARIAN'), '/medical/daily?horse=18')
  assert.equal(getMedicalNotificationPath('/training/care?horse=18', 'HEAD_TRAINER'), '/training/care?horse=18')
  assert.equal(getMedicalNotificationPath('/training/care?horse=18', 'GROOM'), null)
  assert.equal(getMedicalNotificationPath('/training/care?horse=x', 'HEAD_TRAINER'), null)
})

test('trainers and owners follow care on their own page', () => {
  for (const [role, path] of [['HEAD_TRAINER', '/training/care'], ['HORSE_OWNER', '/owner/care']]) {
    assert.equal(operationRole(path), role)
    assert.equal(getLoginDestination(role, path), path)
    assert.notEqual(getLoginDestination('GROOM', path), path)
  }
  assert.equal(operationRole('/medical/care'), null)
  assert.equal(operationRole('/manager/care'), null)
})

test('trainer diet proposals have a dedicated page and cannot be opened as daily care', () => {
  const url = '/training/diet-plans?diet=18'
  assert.equal(operationRole('/training/diet-plans'), 'HEAD_TRAINER')
  assert.equal(getLoginDestination('HEAD_TRAINER', url), url)
  assert.equal(getMedicalNotificationPath('/diet-plans/18', 'HEAD_TRAINER'), url)
  assert.equal(getMedicalNotificationPath('/diet-plans/18', 'CLUB_MANAGER'), '/manager/daily?diet=18')
  for (const role of ['CLUB_MANAGER', 'HORSE_OWNER', 'GROOM', 'VETERINARIAN']) {
    assert.notEqual(getLoginDestination(role, url), url)
  }
})

test('cancelled admissions allow a fresh submission only by the owner', () => {
  const horse = { ownerId: 4, registrationStatus: 'REJECTED' }
  for (const id of [4, 5]) assert.equal(canAmendOwnerHorse(horse, { id, role: 'HORSE_OWNER' }, { status: 'CANCELLED' }), id === 4)
})

test('manager must approve a submitted dossier before scheduling or queueing', () => {
  const fresh = { status: 'SUBMITTED', dossierApproved: false }
  assert.equal(admissionProgressLabel(fresh), 'Chờ duyệt hồ sơ')
  assert.deepEqual(submittedReviewActions(fresh), ['approve-dossier', 'return', 'reject'])
  assert.deepEqual(submittedReviewActions({ status: 'SUBMITTED' }), submittedReviewActions(fresh))
  const approved = { ...fresh, dossierApproved: true }
  assert.equal(admissionProgressLabel(approved), 'Đã duyệt hồ sơ · Chờ hẹn khám')
  assert.deepEqual(submittedReviewActions(approved), ['schedule', 'wait', 'return', 'reject'])
  assert.equal(canCheckOriginals(approved, '2026-12-16'), false)
  assert.deepEqual(submittedReviewActions({ status: 'RETURNED' }), [])
})

test('manager roster opens the current admission step and protects the original document check', () => {
  const submitted = { status: 'SUBMITTED', dossierApproved: false }
  const today = '2026-12-16'
  const step = dossier => rosterReviewStep(dossier, today)
  assert.equal(step(submitted).button, 'Duyệt hồ sơ')
  assert.equal(step(submitted).action, 'approve-dossier')
  assert.equal(step({ ...submitted, dossierApproved: true }).action, 'schedule')
  const scheduled = { status: 'SCHEDULED', arrivalDate: today, shiftType: 'MORNING', assignedVetId: 8 }
  assert.equal(step({ ...scheduled, arrivalDate: '2026-12-17' }).action, undefined)
  assert.equal(step(scheduled).action, 'papers-check')
  assert.equal(step({ ...scheduled, papersChecked: true }).action, undefined)
  assert.equal(step({ ...scheduled, assignedVetId: null }).action, undefined)
  assert.equal(step({ ...scheduled, rescheduleRequest: { status: 'PENDING' } }).action, undefined)
  assert.equal(step({ status: 'WAITING_STALL' }).action, undefined)
  assert.equal(step(null).action, undefined)
})

test('originals are checked once, from the appointment day, for the scheduled vet', () => {
  const scheduled = { status: 'SCHEDULED', assignedVetId: 6, shiftType: 'MORNING', arrivalDate: '2026-12-16' }
  assert.equal(canCheckOriginals(scheduled, '2026-12-15'), false)
  assert.equal(canCheckOriginals(scheduled, '2026-12-16'), true)
  assert.equal(canCheckOriginals(scheduled, '2026-12-17'), true)
  assert.equal(canCheckOriginals({ ...scheduled, arrivalDate: null }, '2026-12-17'), false)
  assert.equal(canCheckOriginals({ ...scheduled, assignedVetId: null }, '2026-12-17'), false)
  assert.equal(canCheckOriginals({ ...scheduled, papersChecked: true }, '2026-12-16'), false)
})

test('scheduled admissions display examination progress and only admit after approval', () => {
  const dossier = {
    status: 'SCHEDULED', statusLabel: 'Đã hẹn ngày đến', assignedVetId: 6,
    arrivalDate: '2026-12-16', papersChecked: false, horse: { lifeStatus: 'PENDING_ADMISSION' },
  }
  const today = '2026-12-16'
  assert.equal(admissionProgressLabel(dossier), 'Đã hẹn khám · Chờ đối chiếu giấy tờ gốc')
  assert.equal(canAdmit(dossier, today), false)
  const checked = { ...dossier, papersChecked: true }
  assert.equal(admissionProgressLabel(checked), 'Chờ bác sĩ khám')
  const examining = { ...checked, exam: { approvedForAdmission: null } }
  assert.equal(admissionProgressLabel(examining), 'Chờ bác sĩ kết luận')
  assert.equal(canAdmit(examining, today), false)
  const approved = { ...checked, exam: { approvedForAdmission: true } }
  assert.equal(admissionProgressLabel(approved), 'Đủ điều kiện nhập chuồng')
  assert.equal(canAdmit(approved, today), true)
  const rejected = { ...checked, status: 'REJECTED', statusLabel: 'Bị từ chối', exam: { approvedForAdmission: false } }
  assert.equal(admissionProgressLabel(rejected), 'Bị từ chối')
  assert.equal(canAdmit(rejected, today), false)
  const waiting = { ...dossier, status: 'WAITING_STALL', statusLabel: 'Chờ ô chuồng' }
  assert.equal(admissionProgressLabel(waiting), 'Chờ ô chuồng')
  assert.equal(canAdmit(waiting, today), false)
})

test('structured injury arrays survive a round trip without changing the symptoms', () => {
  const injuryLocations = ['Đầu', 'Khác']
  const body = injuryFields(injuryLocations, 'Sưng')
  assert.deepEqual(body, { injuryLocations, symptoms: 'Sưng' })
  assert.deepEqual(readInjuries(body).selected, injuryLocations)
  assert.deepEqual(readInjuries({ injuryLocation: 'Đầu', symptoms: 'Sưng\nVị trí chấn thương bổ sung: Khác' }).selected, injuryLocations)
})

test('only matching roles may return to an operations route after login', () => {
  for (const [role,path] of [['HEAD_TRAINER','/training/races'],['HORSE_OWNER','/owner/races'],['GROOM','/groom/daily'],['CLUB_MANAGER','/manager/routine'],['VETERINARIAN','/medical/inventory']]) {
    assert.equal(getLoginDestination(role,path),path)
    assert.notEqual(getLoginDestination(role === 'GROOM' ? 'HORSE_OWNER' : 'GROOM',path),path)
  }
})
