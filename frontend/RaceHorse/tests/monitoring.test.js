import test from 'node:test'
import assert from 'node:assert/strict'
import { checkBody, checkDay, checkLabels, checkTemplateForSlot, clearanceRecorded, core, currentShift, missedChecks, readMonitoring, slotTiming } from '../src/features/medical/monitoring.js'
import { vetWeek } from '../src/features/schedule/schedule.js'

const today = '2030-02-11'
const template = { id: 3, shift: 'MORNING', stage: 'Giai đoạn 1', labels: ['Mục A'] }
const day = { date: today, horseId: 2, shifts: [{ template, status: 'DUE' }] }
const plan = data => readMonitoring(new Map(Object.entries(data)), false, false, today)

test('future appointments and later shifts cannot be completed', () => {
  assert.equal(slotTiming('2030-02-12', 'MORNING', today, 'AFTERNOON'), 'future')
  assert.equal(slotTiming(today, 'AFTERNOON', today, 'MORNING'), 'future')
  assert.equal(slotTiming(today, 'MORNING', today, 'MORNING'), 'current')
  assert.equal(slotTiming(today, 'MORNING', today, 'AFTERNOON'), 'past')
  assert.equal(slotTiming('2030-02-10', null, today, 'MORNING'), 'past')
})

test('only missing checks from past slots are offered for supplementation', () => {
  const earlier = { ...day, shifts: [{ template, status: 'MISSED' },
    { template: { ...template, id: 9, shift: 'AFTERNOON' }, status: 'UPCOMING' }] }
  assert.deepEqual(missedChecks(earlier, today, 'AFTERNOON'), [{ shift: 'MORNING', template }])
  assert.deepEqual(missedChecks(earlier, today, 'MORNING'), [])
  const past = { date: '2030-02-09', status: 'MISSED', shift: 'MORNING' }
  assert.deepEqual(missedChecks(past, today), [{ shift: 'MORNING' }])
  assert.deepEqual(missedChecks({ ...past, status: 'DONE' }, today), [])
  assert.deepEqual(missedChecks({ ...past, date: '2030-02-12' }, today), [])
  assert.deepEqual(missedChecks(undefined, today), [])
})

test('late entries belong to their scheduled day and cannot authorize clearance today', () => {
  const late = { lockId: 2, checkedAt: today + 'T15:00:00', checkDate: '2030-02-09',
    supplemental: true, answers: { decision: 'READY_FOR_CLEARANCE' } }
  assert.equal(checkDay(late), '2030-02-09')
  assert.equal(checkDay({ checkedAt: late.checkedAt }), today)
  assert.ok(!clearanceRecorded({ history: [{ ...late, checkDate: today }] }, [{ id: 2 }], today, 'AFTERNOON'))
})

test('recurring plan is bounded, requires a shift and excludes stale appointment fields', () => {
  const input = { mode: 'INTERVAL', intervalDays: '2', startDate: today, endDate: '2030-02-15', shiftType: 'MORNING', followUpDate: today }
  const result = plan(input)
  assert.equal(result.followUpDate, null)
  assert.equal(result.monitoring.intervalDays, 2)
  assert.equal(plan({ ...input, mode: 'DAILY' }).monitoring.intervalDays, undefined)
  for (const patch of [{ intervalDays: '1' }, { intervalDays: '2.5' }, { startDate: '2030-02-17' }, { endDate: '2030-02-10' }, { shiftType: '' }]) {
    assert.throws(() => plan({ ...input, ...patch }))
  }
})

test('appointment date stays at the top level and recovery removes the plan', () => {
  assert.equal(plan({ mode: 'APPOINTMENT', followUpDate: today }).followUpDate, today)
  assert.throws(() => plan({ mode: 'APPOINTMENT', followUpDate: '2030-02-17' }))
  assert.throws(() => plan({ mode: 'NONE' }))
  assert.deepEqual(readMonitoring(new Map(), true, false), { monitoring: { mode: 'NONE' }, followUpDate: null })
})

test('timetable respects template shifts, unplaced work and attention without adding extra checks', () => {
  const task = { type: 'PRIMARY_CARE', horseId: 2, needsMonitoring: true }
  const data = {
    slots: [{ date: today, shift: 'MORNING', tasks: [task] }], needsRescheduling: [task],
    dailyChecks: [{ ...day, shifts: [...day.shifts, { template: { ...template, id: 4, shift: 'AFTERNOON' }, status: 'UPCOMING' }] }],
    attention: [{ type: 'REVIEW_REQUIRED' }],
  }
  const result = vetWeek(data, today)
  assert.deepEqual(result.checks.map(c => c.shift), ['MORNING', 'AFTERNOON'])
  assert.equal(result.pending.length, 1)
  const empty = vetWeek({ ...data, dailyChecks: [] }, today)
  assert.equal(empty.checks.length, 0)
  assert.equal(empty.attention.length, 1)
})

test('checklist labels are unique and clearance requires all findings to be normal', () => {
  assert.throws(() => checkLabels(['Mục A', ' mục  a ']))
  assert.throws(() => checkLabels(Array.from({ length: 31 }, (_, i) => String(i))))
  const form = new FormData()
  for (const key of Object.keys(core)) form.set(key, 'NORMAL')
  form.set('decision', 'READY_FOR_CLEARANCE')
  form.set('note', 'Đã kiểm tra')
  form.set('label', 'Mục A')
  form.set('finding', 'NOT_ASSESSED')
  assert.throws(() => checkBody(form))
  form.set('finding', 'NORMAL')
  assert.equal(checkBody(form).items[0].finding, 'NORMAL')
})

test('only latest check for the active lock, day and applicable template can support manual release', () => {
  assert.equal(currentShift(new Date('2030-02-11T05:59Z')), 'MORNING')
  assert.equal(currentShift(new Date('2030-02-11T06:00Z')), 'AFTERNOON')
  const entry = { template, checkedAt: today + 'T09:00:00', lockId: 7, answers: { decision: 'READY_FOR_CLEARANCE' } }
  const ready = history => clearanceRecorded({ days: [day], history }, [{ id: 7 }], today, 'MORNING')
  assert.ok(ready([entry]))
  assert.equal(ready([{ ...entry, answers: { decision: 'REQUEST_REVIEW' } }, entry]), false)
  assert.equal(ready([{ ...entry, template: { id: 1 } }]), false)
  assert.equal(ready([{ ...entry, lockId: 1 }]), false)
  assert.equal(ready([{ ...entry, checkedAt: '2030-02-10T09:00:00' }]), false)
})

test('the current template applies when today has no scheduled check', () => {
  const data = { days: [], history: [], currentTemplate: template }
  assert.equal(checkTemplateForSlot(data, today, 'MORNING'), template)
  assert.equal(checkTemplateForSlot(data, today, 'AFTERNOON'), undefined)
  const other = { ...template, id: 9 }
  assert.equal(checkTemplateForSlot({ days: [day], currentTemplate: other }, today, 'MORNING'), template)
  const entry = { template: { id: 1 }, checkedAt: today + 'T09:00:00', lockId: 7, answers: { decision: 'READY_FOR_CLEARANCE' } }
  assert.equal(clearanceRecorded({ ...data, history: [entry] }, [{ id: 7 }], today, 'MORNING'), false)
})
