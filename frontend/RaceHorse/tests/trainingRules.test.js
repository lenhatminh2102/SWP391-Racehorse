import test from 'node:test'
import assert from 'node:assert/strict'
import * as rules from '../src/features/training/trainingRules.js'

test('session details round-trip through volume while preserving legacy free text', () => {
  const details = { exercise: 'TRIAL', endTime: '08:45', load: '3 lượt chạy' }
  assert.deepEqual(rules.readSessionVolume(rules.writeSessionVolume(details)), details)
  assert.deepEqual(rules.readSessionVolume('Hai lượt'), { exercise: '', endTime: '', load: 'Hai lượt' })
  assert.throws(() => rules.writeSessionVolume({ ...details, load: 'x'.repeat(100) }), /100 ký tự/)
})

test('schedule intervals require an end after the start', () => {
  assert.throws(() => rules.checkSchedule([], { startTime: '08:00', endTime: '07:30' }), /sau giờ bắt đầu/)
})

test('schedule checks horse and groom overlaps, including old rows with start time only', () => {
  const existing = { id: 1, horseId: 11, groomId: 7, startTime: '08:00:00', status: 'PLANNED' }
  const candidate = { horseId: 11, groomId: 8, startTime: '07:30', endTime: '08:30' }
  assert.throws(() => rules.checkSchedule([existing], candidate), /Ngựa/)
  assert.throws(() => rules.checkSchedule([existing], { ...candidate, horseId: 12, groomId: 7 }), /Nhân viên/)
  assert.doesNotThrow(() => rules.checkSchedule([existing], { ...candidate, id: 1 }))
  assert.doesNotThrow(() => rules.checkSchedule([existing], { ...candidate, endTime: '08:00' }))
  assert.doesNotThrow(() => rules.checkSchedule([{ ...existing, status: 'CANCELED' }], candidate))
})

test('health locks and injury or quarantine block training independently', () => {
  for (const health of [{ trainingLocked: true }, { healthStatus: 'INJURED' }, { healthStatus: 'QUARANTINE' }]) {
    assert.ok(rules.trainingRestriction(health, 'LIGHT'))
  }
  assert.ok(rules.trainingRestriction({ healthStatus: 'MONITORING' }, 'MEDIUM'))
  assert.equal(rules.trainingRestriction({ healthStatus: 'MONITORING' }, 'LIGHT'), '')
})

test('only the assigned groom or responsible trainer can run a scheduled session', () => {
  const session = { status: 'PLANNED', groomId: 7, sessionDate: '2026-12-10' }
  const today = '2026-12-10'
  assert.equal(rules.canRunSession(session, 'GROOM', 7, 3, today), true)
  assert.equal(rules.canRunSession(session, 'GROOM', 8, 3, today), false)
  assert.equal(rules.canRunSession(session, 'HEAD_TRAINER', 3, 3, today), true)
  assert.equal(rules.canRunSession(session, 'CLUB_MANAGER', 3, 3, today), false)
  assert.equal(rules.canRunSession({ ...session, status: 'DONE' }, 'GROOM', 7, 3, today), false)
  assert.equal(rules.canRunSession({ ...session, sessionDate: '2026-12-11' }, 'GROOM', 7, 3, today), false)
})

test('today’s session requires an active demo before it can be marked complete', () => {
  const session = { status: 'PLANNED', groomId: 7, sessionDate: '2026-12-10' }
  const trainer = { role: 'HEAD_TRAINER', userId: 3, trainerId: 3, today: '2026-12-10' }
  const groom = { ...trainer, role: 'GROOM', userId: 7 }

  assert.deepEqual(rules.getSessionExecutionActions(session, trainer), { start: true, complete: false })
  assert.deepEqual(rules.getSessionExecutionActions(session, groom), { start: false, complete: false })
  assert.deepEqual(rules.getSessionExecutionActions(session, { ...groom, accepted: true }), { start: true, complete: false })
  assert.deepEqual(rules.getSessionExecutionActions(session, { ...groom, accepted: true, running: true }), { start: false, complete: true })
  assert.deepEqual(rules.getSessionExecutionActions(session, { ...trainer, running: true }), { start: false, complete: true })
  assert.deepEqual(rules.getSessionExecutionActions(session, { ...groom, userId: 8, running: true }), { start: false, complete: false })
  assert.deepEqual(rules.getSessionExecutionActions({ ...session, status: 'DONE' }, { ...trainer, running: true }), { start: false, complete: false })
})

test('past sessions can be recorded as backfill and future sessions cannot be started or completed', () => {
  const trainer = { role: 'HEAD_TRAINER', userId: 3, trainerId: 3, today: '2026-12-10' }
  const session = { status: 'PLANNED' }

  assert.deepEqual(rules.getSessionExecutionActions({ ...session, sessionDate: '2026-12-09' }, trainer), { start: false, complete: true })
  assert.deepEqual(rules.getSessionExecutionActions({ ...session, sessionDate: '2026-12-11' }, trainer), { start: false, complete: false })
})

test('training notification destinations open the correct role workspace', () => {
  assert.equal(rules.trainingNotificationPath('/training/schedule', 'GROOM'), '/groom/training')
  assert.equal(rules.trainingNotificationPath('/training/pending-vitals', 'VETERINARIAN'), '/medical/training?view=pending')
  assert.equal(rules.trainingNotificationPath('/training/alerts', 'HEAD_TRAINER'), '/training?view=alerts')
  assert.equal(rules.trainingNotificationPath('/training/alerts', 'HORSE_OWNER'), null)
  assert.deepEqual(['HEAD_TRAINER', 'CLUB_MANAGER', 'GROOM'].map((role) => rules.trainingNotificationPath('/training/plans', role)), [
    '/training?view=plans', '/manager/training?view=plans', null,
  ])
})
