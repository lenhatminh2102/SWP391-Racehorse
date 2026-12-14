import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canAmendOwnerHorse } from '../api/horseForm.js'
import { getLoginDestination, getMedicalNotificationPath } from '../src/routes/workspaceRoutes.js'
import { injuryFields, readInjuries } from '../src/features/medical/injuryLocations.js'

test('operation links take only the appropriate role to an actionable page', () => {
  assert.equal(getMedicalNotificationPath('/diet-plans/11', 'VETERINARIAN'), '/medical/daily?diet=11')
  assert.equal(getMedicalNotificationPath('/diet-plans/11', 'GROOM'), null)
  assert.equal(getMedicalNotificationPath('/supply-requests', 'GROOM'), '/groom/inventory?tab=requests')
  assert.equal(getMedicalNotificationPath('/manager/care-tasks?overdue=true', 'CLUB_MANAGER'), '/manager/daily?overdue=true')
  assert.equal(getMedicalNotificationPath('/groom/care-tasks', 'CLUB_MANAGER'), null)
  assert.equal(getMedicalNotificationPath('/races/2', 'HORSE_OWNER'), '/owner/races?race=2')
  assert.equal(getMedicalNotificationPath('/races/2?next=anything', 'HORSE_OWNER'), null)
})

test('cancelled admissions allow a fresh submission only by the owner', () => {
  const horse = { ownerId: 4, registrationStatus: 'REJECTED' }
  for (const id of [4, 5]) assert.equal(canAmendOwnerHorse(horse, { id, role: 'HORSE_OWNER' }, { status: 'CANCELLED' }), id === 4)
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
