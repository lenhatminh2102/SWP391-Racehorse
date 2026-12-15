import { test } from 'node:test'
import assert from 'node:assert/strict'
import { passwordErrors } from '../src/pages/account/passwordRules.js'

const valid = { currentPassword: 'current-password', newPassword: 'mật khẩu mới', confirmPassword: 'mật khẩu mới' }

test('validates the three password fields without trimming user input', () => {
  assert.deepEqual(passwordErrors(valid), {})
  assert.ok(passwordErrors({ ...valid, currentPassword: '' }).currentPassword)
  assert.ok(passwordErrors({ ...valid, newPassword: '1234567' }).newPassword)
  assert.ok(passwordErrors({ ...valid, confirmPassword: valid.newPassword + ' ' }).confirmPassword)
  assert.ok(passwordErrors({ ...valid, currentPassword: valid.newPassword }).newPassword)
})

test('accepts exactly 72 UTF-8 bytes and rejects longer Vietnamese passwords', () => {
  const check = word => passwordErrors({ ...valid, newPassword: word, confirmPassword: word })
  assert.deepEqual(check('ệ'.repeat(24)), {})
  assert.ok(check('ệ'.repeat(24) + 'x').newPassword)
})
