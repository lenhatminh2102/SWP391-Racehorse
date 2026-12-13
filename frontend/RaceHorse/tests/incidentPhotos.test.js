import test from 'node:test'
import assert from 'node:assert/strict'
import { validIncidentPhotos } from '../src/features/medical/medicalRules.js'

test('incident reports accept one to five nonempty JPEG or PNG photos up to 5 MiB each', () => {
  const jpeg = { type: 'image/jpeg', size: 5 * 1024 * 1024 }
  const png = { type: 'image/png', size: 1 }
  assert.ok(validIncidentPhotos([jpeg]))
  assert.ok(validIncidentPhotos([jpeg, png, jpeg, png, jpeg]))
  assert.equal(validIncidentPhotos([]), false)
  assert.equal(validIncidentPhotos(Array(6).fill(png)), false)
  assert.equal(validIncidentPhotos([png, { ...jpeg, size: 0 }]), false)
  assert.equal(validIncidentPhotos([{ ...jpeg, size: jpeg.size + 1 }]), false)
  assert.equal(validIncidentPhotos([{ ...jpeg, type: 'application/pdf' }]), false)
})
