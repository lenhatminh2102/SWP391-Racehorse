import assert from 'node:assert/strict'
import test from 'node:test'
import { canEditOwnerHorse, isAdmittedOwnerHorse, latestOwnerAdmissions } from '../client-api/horseForm.js'
import { hasRegistrationDocument } from '../client-api/ownerRegistrationDocuments.js'

const owner = { id: 7, role: 'HORSE_OWNER' }
const draft = { ownerId: owner.id, registrationStatus: 'DRAFT' }

test('the owner can edit their draft horse profile', () => {
  assert.equal(canEditOwnerHorse(draft, owner), true)
  assert.equal(canEditOwnerHorse(draft, owner, { status: 'DRAFT' }), true)
})

test('edit access requires a matching owner and a status the API allows editing', () => {
  assert.equal(canEditOwnerHorse({ ...draft, ownerId: 8 }, owner), false)
  assert.equal(canEditOwnerHorse({ ...draft, ownerId: null }, owner), false)
  assert.equal(canEditOwnerHorse(draft, { ...owner, role: 'CLUB_MANAGER' }), false)
  for (const status of ['SUBMITTED', 'RETURNED', 'SCHEDULED', 'CANCELLED', 'REJECTED', 'ADMITTED']) {
    assert.equal(canEditOwnerHorse(draft, owner, { status }), false)
  }
  assert.equal(canEditOwnerHorse({ ...draft, lifeStatus: 'ACTIVE' }, owner), false)
  for (const registrationStatus of ['SUBMITTED', 'APPROVED', 'REJECTED', null]) {
    assert.equal(canEditOwnerHorse({ ...draft, registrationStatus }, owner), false)
  }
})

test('submission requires a document on the current dossier or horse, never a previous admission', () => {
  const oldPaper = { docType: 'REGISTRATION_PAPER', source: 'ADMISSION', admissionId: 8 }
  const optional = ['OWNERSHIP_PROOF', 'VACCINATION_BOOK', 'OTHER'].map((docType) => ({ docType, source: 'HORSE' }))

  assert.equal(hasRegistrationDocument([], 9), false)
  assert.equal(hasRegistrationDocument([...optional, oldPaper], 9), true)
  assert.equal(hasRegistrationDocument([oldPaper], 9), false)
  assert.equal(hasRegistrationDocument([oldPaper], undefined), false)
  assert.equal(hasRegistrationDocument([oldPaper], 8), true)
  assert.equal(hasRegistrationDocument([{ docType: 'REGISTRATION_PAPER', source: 'HORSE' }], 9), true)
})

test('club views use the latest admission and support older active horses without a dossier', () => {
  const latest = latestOwnerAdmissions([
    { horse: { id: 1 }, status: 'WAITING_STALL' },
    { horse: { id: 1 }, status: 'ADMITTED' },
    { horse: { id: 2 }, status: 'ADMITTED' },
  ])
  const active = { registrationStatus: 'APPROVED', lifeStatus: 'ACTIVE' }
  const pending = { ...active, lifeStatus: 'PENDING_ADMISSION' }

  assert.equal(isAdmittedOwnerHorse(active, latest.get(1)), false)
  assert.equal(isAdmittedOwnerHorse(active, latest.get(2)), true)
  assert.equal(isAdmittedOwnerHorse(active, latest.get(3)), true)
  assert.equal(isAdmittedOwnerHorse(pending, latest.get(3)), false)
})
