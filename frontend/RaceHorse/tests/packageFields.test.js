import test from 'node:test'
import assert from 'node:assert/strict'
import {
  changePackageRequest, chargeMonthPath, feeState, feeSummary, packageCode, paymentReturn, previousMonth,
} from '../api/packageFields.js'
import { horseToForm, toDossierRequest } from '../api/horseForm.js'
import { getMedicalNotificationPath, getLoginDestination } from '../src/routes/workspaceRoutes.js'

test('dossier sends the chosen package and falls back to the basic one', () => {
  assert.equal(horseToForm().servicePackage, 'BASIC')
  assert.equal(horseToForm({ servicePackage: 'ADVANCED' }).servicePackage, 'ADVANCED')
  const base = { name: 'Gió', birthDate: '2021-01-01', sex: 'MALE', sireId: null, damId: null }
  assert.equal(toDossierRequest({ ...base, servicePackage: 'ADVANCED' }).servicePackage, 'ADVANCED')
  assert.equal(toDossierRequest({ ...base, servicePackage: 'VIP' }).servicePackage, 'BASIC')
  assert.equal('servicePackage' in toDossierRequest(base), false)
  assert.equal(packageCode(undefined), 'BASIC')
})

test('PayOS return page gives the order to check, or a cancel', () => {
  assert.deepEqual(paymentReturn('?payment=success&code=00&id=abc&cancel=false&status=PAID&orderCode=1765800000123'),
    { result: 'success', orderCode: '1765800000123' })
  assert.deepEqual(paymentReturn('?payment=cancel&cancel=true&status=CANCELLED&orderCode=12'), { result: 'cancel', orderCode: '12' })
  assert.deepEqual(paymentReturn('?payment=success&orderCode=abc'), { result: 'success', orderCode: null })
  assert.equal(paymentReturn('?tab=x'), null)
})

test('fee states and totals', () => {
  const fees = [
    { amount: 60000, paid: true },
    { amount: 100000, paid: false, pendingOrderCode: 5 },
    { amount: '30000', paid: false },
  ]
  assert.deepEqual(fees.map(feeState), ['PAID', 'PENDING', 'UNPAID'])
  assert.deepEqual(feeSummary(fees), { paid: 60000, unpaid: 130000, paidCount: 1, unpaidCount: 2 })
})

test('charging is only for the current or earlier months', () => {
  assert.equal(previousMonth('2026-01-15'), '2025-12')
  assert.equal(previousMonth('2026-12-15'), '2026-11')
  assert.equal(chargeMonthPath('2026-11', '2026-12-15'), 'package-fees/charge?month=2026-11')
  assert.throws(() => chargeMonthPath('2027-01', '2026-12-15'), /tháng/)
  assert.throws(() => chargeMonthPath('2026-13', '2026-12-15'), /tháng/)
})

test('changing a package needs a different, known package', () => {
  const fields = new FormData()
  fields.set('servicePackage', 'ADVANCED')
  assert.deepEqual(changePackageRequest(fields, 'BASIC'), { servicePackage: 'ADVANCED' })
  assert.throws(() => changePackageRequest(fields, 'ADVANCED'), /đang dùng/)
  fields.set('servicePackage', 'GOLD')
  assert.throws(() => changePackageRequest(fields, 'BASIC'), /Chọn gói/)
})

test('package fee pages and their notifications open for the right roles', () => {
  assert.equal(getMedicalNotificationPath('/owner/package-fees', 'HORSE_OWNER'), '/owner/package-fees')
  assert.equal(getMedicalNotificationPath('/manager/package-fees', 'CLUB_MANAGER'), '/manager/package-fees')
  assert.equal(getMedicalNotificationPath('/manager/package-fees', 'HORSE_OWNER'), null)
  assert.equal(getLoginDestination('HORSE_OWNER', '/owner/package-fees?payment=success&orderCode=1'),
    '/owner/package-fees?payment=success&orderCode=1')
})
