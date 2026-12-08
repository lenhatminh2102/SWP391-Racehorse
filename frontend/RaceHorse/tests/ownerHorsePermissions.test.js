import assert from 'node:assert/strict'
import test from 'node:test'
import { canEditOwnerHorse } from '../api/horseForm.js'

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
