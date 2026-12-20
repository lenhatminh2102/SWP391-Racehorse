import test from 'node:test'
import assert from 'node:assert/strict'
import { dailyFollowUp, wouldDuplicateRecovery } from '../src/features/medical/medicalRules.js'

const today = '2026-12-19'
const exam = { id: 15, examDate: today + 'T00:01:00', recovered: false }

test('one follow-up per horse across shifts, reset on the next Vietnamese date', () => {
  assert.equal(dailyFollowUp([], today), null)
  assert.equal(dailyFollowUp([exam], today), exam)
  assert.equal(dailyFollowUp([exam], '2026-12-20'), null)
  assert.throws(() => dailyFollowUp([{}], today))
})

test('an incident never counts as the daily follow-up, even when it is more recent', () => {
  const incident = { ...exam, examType: 'INCIDENT' }
  const followUp = { ...exam, examType: 'FOLLOW_UP' }
  assert.equal(dailyFollowUp([incident], today), null)
  assert.equal(dailyFollowUp([incident, followUp], today), followUp)
})

test('lifting a lock may reuse a valid recovery but must not create another follow-up today', () => {
  const horse = { healthStatus: 'ELIGIBLE' }
  const locks = [{ medicalRecordId: 11, placedAt: '2026-12-18T16:30:00' }]
  const recovered = { ...exam, recovered: true }
  assert.equal(wouldDuplicateRecovery(null, horse, locks), false)
  assert.equal(wouldDuplicateRecovery(exam, horse, locks), true)
  assert.equal(wouldDuplicateRecovery(recovered, horse, locks), false)
  assert.equal(wouldDuplicateRecovery(recovered, { healthStatus: 'INJURED' }, locks), true)
  assert.equal(wouldDuplicateRecovery(recovered, horse, [...locks, { medicalRecordId: 16 }]), true)
})
