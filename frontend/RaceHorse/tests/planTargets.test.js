import test from 'node:test'
import assert from 'node:assert/strict'
import { canApplyTemplate, canCreatePlanForHorse, checkHeavyPlanAge, horsePackageLabel, readTargets, readTemplate, trainingLimits } from '../src/features/training/planTargets.js'

const catalog = { packages: [{ code: 'BASIC', maxSessionsPerWeek: 2 }, { code: 'ADVANCED', maxSessionsPerWeek: null }] }
const targets = {
  name: 'Tập nhẹ', minAgeYears: 1, sessionsPerWeek: 2, minDistanceM: 200, maxDistanceM: 5000,
  lightPct: 70, mediumPct: 30, heavyPct: 0,
}

function fields(values) {
  const form = new FormData()
  for (const [key, value] of Object.entries({ ...targets, ...values })) form.set(key, String(value))
  return form
}

test('template package is required and recovery is explicit, independent of the old phase', () => {
  assert.throws(() => readTemplate(fields({ phase: 'RECOVERY' }), catalog), /chọn gói/)
  assert.throws(() => readTemplate(fields({ servicePackage: 'PREMIUM' }), catalog), /chọn gói/)
  const form = fields({ servicePackage: 'BASIC', phase: 'RECOVERY' })
  assert.deepEqual(readTemplate(form, catalog), { ...targets, servicePackage: 'BASIC', recovery: false })
  form.set('recovery', 'on')
  assert.equal(readTemplate(form, catalog).recovery, true)
})

test('new plans require confirmed initial payment, a supported package and clearance to train', () => {
  for (const servicePackage of ['BASIC', 'ADVANCED']) {
    const paid = { servicePackage, initialPackagePaid: true }
    assert.equal(canCreatePlanForHorse(paid), true)
    for (const initialPackagePaid of [false, undefined, null, 'true', 1]) {
      assert.equal(canCreatePlanForHorse({ servicePackage, initialPackagePaid }), false)
    }
    assert.equal(canCreatePlanForHorse({ ...paid, trainingLocked: true }), false)
    for (const healthStatus of ['INJURED', 'QUARANTINE']) {
      assert.equal(canCreatePlanForHorse({ ...paid, healthStatus }), false)
    }
  }
  for (const servicePackage of [undefined, null, 'PREMIUM']) {
    assert.equal(canCreatePlanForHorse({ servicePackage, initialPackagePaid: true }), false)
  }
})

test('unclassified templates are never applied, unknown horses keep both choices without a fabricated label', () => {
  const basic = { servicePackage: 'BASIC', recovery: false, phase: 'RECOVERY' }
  const advanced = { servicePackage: 'ADVANCED', recovery: true }
  assert.equal(horsePackageLabel(null), 'Chưa rõ gói')
  for (const horsePackage of ['BASIC', 'ADVANCED', null]) {
    assert.equal(canApplyTemplate({ servicePackage: null }, horsePackage), false)
    assert.equal(canApplyTemplate(basic, horsePackage), true)
    assert.equal(canApplyTemplate(basic, horsePackage, true), false)
    assert.equal(canApplyTemplate(advanced, horsePackage, true), horsePackage !== 'BASIC')
    assert.equal(canApplyTemplate({ ...basic, recovery: true }, horsePackage, true), true)
  }
})

test('package limits apply to templates, horse-specific overrides and plan edits', () => {
  const basic = trainingLimits('BASIC', catalog)
  const advanced = trainingLimits('ADVANCED', catalog)
  const heavy = fields({ servicePackage: 'BASIC', lightPct: 60, heavyPct: 10 })
  assert.throws(() => readTemplate(heavy, catalog), /Nhẹ hoặc Vừa/)
  assert.throws(() => readTargets(heavy, { ...basic, includeAge: false }), /Nhẹ hoặc Vừa/)
  assert.equal(readTargets(heavy, advanced).heavyPct, 10)
  const form = fields({ servicePackage: 'BASIC', sessionsPerWeek: 3 })
  assert.throws(() => readTemplate(form, catalog), /1 đến 2/)
  assert.throws(() => readTargets(form, basic), /1 đến 2/)
  form.set('sessionsPerWeek', '14')
  const edited = readTargets(form, { ...advanced, includeAge: false })
  assert.equal(edited.sessionsPerWeek, 14)
  assert.equal('minAgeYears' in edited, false)
  assert.equal('servicePackage' in edited, false)
  assert.equal(readTargets(form, trainingLimits(null, catalog)).sessionsPerWeek, 14)
  form.set('sessionsPerWeek', '15')
  assert.throws(() => readTargets(form, advanced), /1 đến 14/)
})

test('distance boundaries, order and total intensity remain required for both packages', () => {
  for (const code of ['BASIC', 'ADVANCED']) {
    const limits = trainingLimits(code, catalog)
    assert.deepEqual(readTargets(fields(), limits), targets)
    assert.throws(() => readTargets(fields({ minDistanceM: 199 }), limits), /200/)
    assert.throws(() => readTargets(fields({ maxDistanceM: 5001 }), limits), /5000/)
    assert.throws(() => readTargets(fields({ minDistanceM: 500, maxDistanceM: 400 }), limits), /lớn hơn/)
    assert.throws(() => readTargets(fields({ mediumPct: 40 }), limits), /100%/)
  }
})
test('template age is optional and configured distance bounds apply to custom targets', () => {
  const template = fields({ servicePackage: 'BASIC', minAgeYears: '' })
  assert.equal(readTemplate(template, catalog).minAgeYears, null)
  template.set('minAgeYears', '0')
  assert.equal(readTemplate(template, catalog).minAgeYears, 0)
  assert.throws(() => readTemplate(template, catalog, { min: 300, max: 5000 }), /300/)
})
test('heavy training uses the configured minimum age on the plan start date', () => {
  assert.throws(() => checkHeavyPlanAge('2025-06-10', '2027-06-09', 10, 2), /chưa đủ 2 tuổi/)
  assert.doesNotThrow(() => checkHeavyPlanAge('2025-06-10', '2027-06-10', 10, 2))
  assert.doesNotThrow(() => checkHeavyPlanAge('2025-06-10', '2027-06-09', 0, 2))
})
