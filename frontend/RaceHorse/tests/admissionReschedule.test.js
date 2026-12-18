import test from 'node:test'
import assert from 'node:assert/strict'
import { canRequestReschedule, rescheduleProposal } from '../src/features/horses/admissionReschedule.js'

const user = { id: 8, role: 'HORSE_OWNER' }
const horse = { id: 12, ownerId: 8 }
const dossier = {
  id: 23, horse, owner: { id: 8 }, status: 'SCHEDULED', arrivalDate: '2026-12-16',
  shiftType: 'AFTERNOON', papersChecked: false,
}

test('only the owner of a scheduled admission can request a date change', () => {
  assert.ok(canRequestReschedule(dossier, user, horse))
  assert.ok(canRequestReschedule({ ...dossier, owner: undefined }, user, horse))
  assert.equal(canRequestReschedule(dossier, { ...user, id: 7 }, horse), false)
  assert.equal(canRequestReschedule(dossier, { ...user, role: 'CLUB_MANAGER' }, horse), false)
  assert.equal(canRequestReschedule({ ...dossier, owner: { id: 7 } }, user, horse), false)
})

test('checked papers still allow a request until the vet records the exam', () => {
  const checked = { ...dossier, papersChecked: true, arrivalDate: '2026-12-15', shiftType: 'MORNING' }
  assert.ok(canRequestReschedule(checked, user, horse))
  assert.equal(canRequestReschedule({ ...checked, rescheduleRequest: { status: 'PENDING' } }, user, horse), false)
  assert.equal(canRequestReschedule({ ...checked, exam: { approvedForAdmission: false } }, user, horse), false)
})

test('requests need an appointment without an exam or a pending request', () => {
  for (const change of [
    { status: 'SUBMITTED' }, { status: 'ADMITTED' }, { status: 'CANCELLED' },
    { arrivalDate: null }, { exam: { id: 1 } },
    { rescheduleRequest: { status: 'PENDING' } },
  ]) assert.equal(canRequestReschedule({ ...dossier, ...change }, user, horse), false)
  for (const status of ['DECLINED', 'APPROVED']) {
    assert.ok(canRequestReschedule({ ...dossier, rescheduleRequest: { status } }, user, horse))
  }
})

test('a reason is required even with a preferred date and must fit the API limit', () => {
  const proposal = (text, date = '') => rescheduleProposal(text, date, dossier.arrivalDate, '2026-12-15')
  assert.equal(proposal('  ', '2026-12-17').valid, false)
  assert.equal(proposal('  Xe đến trễ.  ').message, 'Xe đến trễ.')
  assert.equal(proposal('a'.repeat(500)).valid, true)
  assert.equal(proposal('a'.repeat(501)).valid, false)
  assert.equal(proposal('a'.repeat(500), '2026-12-17').valid, false)
  assert.match(proposal('Xe đến trễ.', '2026-12-17').message, /17\/12\/2026.*\nXe đến trễ\./)
})

test('optional dates exclude past, unchanged, invalid and Sunday dates', () => {
  const valid = (date) => rescheduleProposal('Xe đến trễ.', date, dossier.arrivalDate, '2026-12-15').valid
  for (const date of ['2026-12-14', '2026-12-16', '2026-12-20', '2027-02-29', 'invalid']) {
    assert.equal(valid(date), false)
  }
  assert.ok(valid('2026-12-15'))
  assert.ok(valid('2026-12-17'))
})
