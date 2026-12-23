import test from 'node:test'
import assert from 'node:assert/strict'
import {
  catalogPackages, changePackageRequest, firstMonthSummary, chargeMonthPath, dueNotice, feeState, feeSummary, packageCode, paymentReturn, previousMonth,
  firstMonthCheckout, settingsRequest,
} from '../client-api/packageFields.js'
import { horseToForm, toDossierRequest } from '../client-api/horseForm.js'
import { getMedicalNotificationPath, getLoginDestination } from '../src/routes/workspaceRoutes.js'

test('first month uses the issued PayOS amount only when keeping the pending order’s package', () => {
  const payment = { status: 'PENDING', amount: 12000, checkoutUrl: 'https://pay.payos.vn/example' }
  const item = { servicePackage: 'BASIC', amount: 12000, payment }
  assert.deepEqual(firstMonthCheckout(item, 'BASIC', 10000), { checkoutUrl: payment.checkoutUrl, amount: 12000 })
  assert.deepEqual(firstMonthCheckout(item, 'ADVANCED', 20000), { checkoutUrl: null, amount: 20000 })
  assert.deepEqual(firstMonthCheckout({ ...item, payment: null }, 'BASIC', 10000), { checkoutUrl: null, amount: 10000 })
})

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

test('catalog prices override the defaults', () => {
  const merged = catalogPackages({ packages: [{ code: 'BASIC', label: 'Gói cơ bản', monthlyFee: 12000, features: ['a'] }] })
  assert.equal(merged.BASIC.price, 12000)
  assert.deepEqual(merged.BASIC.features, ['a'])
  assert.equal(merged.ADVANCED.features.length, 1)
})

test('payment deadline notice', () => {
  assert.equal(dueNotice({ daysLeft: 3 }).text, 'Còn 3 ngày')
  assert.equal(dueNotice({ daysLeft: 0 }).tone, 'danger')
  assert.match(dueNotice({ daysLeft: -1 }).text, /hủy/)
})

test('manager package settings are validated', () => {
  const form = (o) => new Map(Object.entries(o))
  const ok = { basicMonthlyFee: '12000', advancedMonthlyFee: '20000', basicMaxSessionsPerWeek: '3', paymentDueDays: '3',
    basicMaxRacesPerMonth: '', basicRoutineExamGapDays: '28' }
  assert.deepEqual(settingsRequest(form(ok)), { basicMonthlyFee: 12000, advancedMonthlyFee: 20000, basicMaxSessionsPerWeek: 3,
    paymentDueDays: 3, basicMaxRacesPerMonth: null, basicRoutineExamGapDays: 28 })
  assert.throws(() => settingsRequest(form({ ...ok, advancedMonthlyFee: '12000' })), /cao hơn/)
  assert.throws(() => settingsRequest(form({ ...ok, basicMonthlyFee: '1000' })), /2\.000/)
})

test('first-month package revenue counts only fees of newly admitted horses', () => {
  const fees = [
    { description: 'Gói nâng cao tháng đầu (nhận ngựa 16/12/2026)', amount: 20000, paid: true },
    { description: 'Gói cơ bản tháng đầu (nhận ngựa 15/12/2026)', amount: 12000, paid: false },
    { description: 'Phí Gói cơ bản tháng 11/2026', amount: 12000, paid: true },
  ]
  assert.deepEqual(firstMonthSummary(fees), { count: 2, paidCount: 1, paid: 20000 })
  assert.deepEqual(firstMonthSummary(), { count: 0, paidCount: 0, paid: 0 })
})
