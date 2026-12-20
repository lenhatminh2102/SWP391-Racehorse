import test from 'node:test'
import assert from 'node:assert/strict'
import { isAssignedLockedHorse, isAssignedVet, isSickHorse } from '../src/features/medical/medicalRules.js'

test('training locks require both current assignment and an active lock', () => {
  const locked = { vetId: '8', trainingLocked: true, healthStatus: 'ELIGIBLE' }
  assert.equal(isAssignedLockedHorse(locked, 8), true)
  assert.equal(isAssignedLockedHorse(locked, 9), false)
  assert.equal(isAssignedLockedHorse({ ...locked, vetId: null }, 8), false)
  assert.equal(isAssignedLockedHorse({ ...locked, trainingLocked: false }, 8), false)
  assert.equal(isAssignedLockedHorse({ vetId: 8, healthStatus: 'INJURED' }, 8), false)
})

test('missing assignments and substitute shifts never grant primary access', () => {
  assert.equal(isAssignedVet(undefined, 8), false)
  assert.equal(isAssignedVet({ vetId: null }, null), false)
  assert.equal(isAssignedVet({ vetId: '' }, ''), false)
  assert.equal(isAssignedVet({ vetId: 9, dutyVetId: 8 }, 8), false)
  assert.equal(isAssignedVet({ vetId: '8' }, 8), true)
})

test('history includes assigned healthy horses while treatment only lists sick patients', () => {
  const horses = [
    { id: 1, vetId: 8, healthStatus: 'INJURED' },
    { id: 2, vetId: '8', healthStatus: 'MONITORING' },
    { id: 3, vetId: 8, healthStatus: 'QUARANTINE' },
    { id: 4, vetId: 8, healthStatus: 'ELIGIBLE' },
    { id: 5, vetId: null, healthStatus: 'INJURED' },
    { id: 6, vetId: 9, dutyVetId: 8, healthStatus: 'INJURED' },
  ]
  const assigned = horses.filter(horse => isAssignedVet(horse, 8))
  assert.deepEqual(assigned.map(horse => horse.id), [1, 2, 3, 4])
  assert.deepEqual(assigned.filter(isSickHorse).map(horse => horse.id), [1, 2, 3])
})
