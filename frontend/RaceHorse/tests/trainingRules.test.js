import test from 'node:test'
import assert from 'node:assert/strict'
import * as rules from '../src/features/training/trainingRules.js'
import { getLoginDestination, getMedicalNotificationPath, getTrainingRole } from '../src/routes/workspaceRoutes.js'

test('restoring a closed plan requires the current trainer, a new interval and at least seven days', () => {
  const old = { horseId: 5, trainerId: 4, status: 'CLOSED', startDate: '2027-01-01', endDate: '2027-01-09' }
  assert.equal(rules.canRestoreTrainingPlan(old, 'HEAD_TRAINER', 4, []), false)
  assert.equal(rules.canRestoreTrainingPlan(old, 'HEAD_TRAINER', 6, [{ id: '5' }]), true)
  assert.equal(rules.canRestoreTrainingPlan(old, 'CLUB_MANAGER', 4), false)
  assert.equal(rules.canRestoreTrainingPlan({ ...old, status: 'ACTIVE' }, 'HEAD_TRAINER', 4), false)
  const validate = (start, end) => rules.trainingPlanDateError(start, end, '2027-01-01', old)
  assert.match(validate('', ''), /hợp lệ/)
  assert.match(validate('2027-01-01', '2027-02-30'), /hợp lệ/)
  assert.match(validate('2026-12-31', '2027-01-31'), /hôm nay/)
  assert.match(validate('2027-01-01', '2027-01-06'), /7 ngày/)
  assert.match(validate(old.startDate, old.endDate), /thay đổi/)
  assert.equal(validate('2027-01-01', '2027-01-07'), '')
})

test('a training plan covers at least seven calendar days including both dates', () => {
  assert.equal(rules.getEarliestTrainingPlanEndDate('2026-12-10'), '2026-12-16')
  assert.equal(rules.getEarliestTrainingPlanEndDate('2026-12-29'), '2027-01-04')
  assert.equal(rules.getEarliestTrainingPlanEndDate('2028-02-25'), '2028-03-02')
  assert.equal(rules.getEarliestTrainingPlanEndDate(''), '')
  assert.equal(rules.getEarliestTrainingPlanEndDate('2026-02-30'), '')
})

test('session form uses shifts and allows a future shift on the same Sunday without sending Groom', () => {
  const now = Date.parse('2026-12-20T10:00:00+07:00')
  const form = new FormData()
  for (const [name, value] of Object.entries({ sessionDate: '2026-12-20', distanceM: '600', volume: ' Hai lượt ', surface: 'TURF', intensity: 'LIGHT', groomId: '99' })) form.set(name, value)
  assert.throws(() => rules.buildTrainingSessionRequest(form, null, now), /chọn ca/)
  form.set('shift', 'MORNING')
  assert.throws(() => rules.buildTrainingSessionRequest(form, null, now), /đã bắt đầu/)
  form.set('shift', 'AFTERNOON')
  form.set('exercise', 'TRIAL')
  assert.deepEqual(rules.buildTrainingSessionRequest(form, null, now), {
    sessionDate: '2026-12-20', shift: 'AFTERNOON', distanceM: 600, workoutType: 'TRIAL', volume: 'Hai lượt', surface: 'TURF', intensity: 'LIGHT',
  })
  form.delete('exercise')
  assert.equal(rules.buildTrainingSessionRequest(form, { volume: '[TRIAL 08:45] Hai lượt' }, now).workoutType, 'TRIAL')
  assert.deepEqual(rules.readSessionVolume({ volume: 'Hai lượt' }), { exercise: '', load: 'Hai lượt' })
})

test('earliest bookable date includes today until the afternoon shift starts at 13:00 Vietnam time', () => {
  const today = '2026-12-20'
  const beforeShift = Date.parse(today + 'T12:59:59+07:00')
  const plan = { status: 'ACTIVE', startDate: '2026-12-13', endDate: today, trainerId: 4 }
  assert.equal(rules.firstTrainingDate(plan, today, beforeShift), today)
  assert.equal(rules.firstTrainingDate(plan, today, beforeShift + 1000), '2026-12-21')
  assert.equal(rules.canScheduleTrainingSession(plan, 'HEAD_TRAINER', 4, today, beforeShift), true)
  assert.equal(rules.canScheduleTrainingSession(plan, 'HEAD_TRAINER', 4, today, beforeShift + 1000), false)
  assert.equal(rules.canScheduleTrainingSession(plan, 'HEAD_TRAINER', 5, today, beforeShift), false)
})

test('only the assigned trainer can edit an active plan or schedule its sessions', () => {
  const today = '2026-12-20'
  const now = Date.parse(today + 'T09:00:00+07:00')
  const plan = { status: 'ACTIVE', startDate: today, endDate: '2027-01-20', trainerId: 4 }
  for (const [role, userId, allowed] of [
    ['CLUB_MANAGER', 12, false],
    ['CLUB_MANAGER', 4, false],
    ['HEAD_TRAINER', 5, false],
    ['HEAD_TRAINER', '4', true],
  ]) {
    assert.equal(rules.canScheduleTrainingSession(plan, role, userId, today, now), allowed)
    assert.equal(rules.canManageTrainingPlan(plan, role, userId), allowed)
  }
  assert.equal(rules.canManageTrainingPlan({ ...plan, status: 'CLOSED' }, 'HEAD_TRAINER', 4), false)
})

test('manager and assigned trainer can close an active plan', () => {
  const plan = { status: 'ACTIVE', trainerId: 4 }
  assert.equal(rules.canCloseTrainingPlan(plan, 'CLUB_MANAGER', 12), true)
  assert.equal(rules.canCloseTrainingPlan(plan, 'HEAD_TRAINER', 4), true)
  assert.equal(rules.canCloseTrainingPlan(plan, 'HEAD_TRAINER', 5), false)
  for (const role of ['GROOM', 'HORSE_OWNER', 'VETERINARIAN']) {
    assert.equal(rules.canCloseTrainingPlan(plan, role, 4), false)
  }
  assert.equal(rules.canCloseTrainingPlan({ ...plan, status: 'CLOSED' }, 'CLUB_MANAGER', 12), false)
})

test('older sessions lock at their stored start time, with an 08:00 fallback', () => {
  const session = { sessionDate: '2026-12-20', startTime: '11:50:00', shift: null }
  const now = Date.parse('2026-12-20T10:00:00+07:00')
  assert.equal(rules.hasTrainingShiftStarted(session, now), false)
  assert.equal(rules.hasTrainingShiftStarted({ ...session, startTime: null }, now), true)
  assert.equal(rules.hasTrainingShiftStarted(session, Date.parse('2026-12-20T11:50:00+07:00')), true)
})

test('Groom can request cancellation only for a planned or blocked session before the shift', () => {
  const session = { sessionDate: '2026-12-20', shift: 'AFTERNOON' }
  const now = Date.parse('2026-12-20T12:00:00+07:00')
  for (const status of ['PLANNED', 'BLOCKED']) {
    assert.equal(rules.canRequestTrainingCancellation({ ...session, status }, now), true)
    assert.equal(rules.canRequestTrainingCancellation({ ...session, status }, now + 3600000), false)
  }
  for (const status of ['IN_PROGRESS', 'CANCELED', 'DONE', 'MISSED']) {
    assert.equal(rules.canRequestTrainingCancellation({ ...session, status }, now), false)
  }
})

test('shows backend times and handles legacy sessions', () => {
  assert.equal(rules.sessionShift({ startTime: '12:59' }), 'MORNING')
  assert.equal(rules.sessionShift({ startTime: '13:00' }), 'AFTERNOON')
  assert.equal(rules.sessionTimeRange({ startTime: '08:00:00', endTime: '09:15:00' }), '08:00 – 09:15')
  assert.equal(rules.sessionTimeRange({ shift: 'AFTERNOON', startTime: '14:00:00', endTime: '14:30:00' }), 'Ca chiều · 14:00 – 14:30')
  assert.equal(rules.sessionTimeRange({ shift: 'AFTERNOON' }), 'Ca chiều · 13:00 – 17:00')
  assert.equal(rules.sessionTimeRange({ startTime: '08:00', endTime: null, volume: '[TRIAL 08:45]' }), '08:00')
  assert.equal(rules.sessionTimeRange({}), '')
})

test('owner evaluation links survive login and reject invalid ids and roles', () => {
  const link = '/owner/training-sessions/23'
  assert.equal(getLoginDestination('HORSE_OWNER', link), link)
  assert.equal(rules.trainingNotificationPath(link, 'HORSE_OWNER'), link)
  assert.equal(rules.trainingNotificationPath(link, 'CLUB_MANAGER'), null)
  assert.equal(getTrainingRole(link + '/edit'), null)
  assert.equal(getTrainingRole('/owner/training-sessions/0'), null)
})

test('vet notifications resolve only for veterinarians and valid session IDs', () => {
  const path = '/vet/training-sessions/23'
  assert.equal(rules.trainingNotificationPath(path, 'VETERINARIAN'), '/medical/training?sessionId=23')
  assert.equal(rules.trainingNotificationPath(path, 'HORSE_OWNER'), null)
  assert.equal(rules.trainingNotificationPath(path + '/edit', 'VETERINARIAN'), null)
})

test('health locks and injury or quarantine block training independently', () => {
  for (const health of [{ healthStatus: 'INJURED' }, { healthStatus: 'QUARANTINE' }]) {
    assert.ok(rules.trainingRestriction(health, 'LIGHT'))
  }
  assert.ok(rules.trainingRestriction({ trainingLocked: true }))
  assert.ok(rules.trainingRestriction({ trainingLocked: true }, 'MEDIUM'))
  assert.ok(rules.trainingRestriction({ trainingLocked: true }, 'LIGHT'))
  assert.ok(rules.trainingRestriction({ healthStatus: 'MONITORING' }, 'MEDIUM'))
  assert.equal(rules.trainingRestriction({ healthStatus: 'MONITORING' }, 'LIGHT'), '')
})

test('monitoring permits completion but never overrides a lock or injury', () => {
  const monitoring = { healthStatus: 'MONITORING' }
  for (const intensity of ['MEDIUM', 'HEAVY']) {
    assert.ok(rules.trainingRestriction(monitoring, intensity))
    assert.equal(rules.trainingRestriction(monitoring, intensity, 'complete'), '')
    assert.ok(rules.trainingRestriction({ ...monitoring, trainingLocked: true }, intensity, 'complete'))
  }
  assert.ok(rules.trainingRestriction({ trainingLocked: true }, 'LIGHT', 'complete'))
  for (const healthStatus of ['INJURED', 'QUARANTINE']) {
    assert.ok(rules.trainingRestriction({ healthStatus }, 'LIGHT', 'complete'))
  }
})

test('video validation follows MIME type, suffix and server limits', () => {
  const mp4 = { name: 'race.MP4', type: 'video/mp4', size: 50 }
  const mov = { name: 'gait.mov', type: 'video/quicktime', size: 40 }
  const webm = { name: 'view.webm', type: 'video/webm', size: 45 }
  const limits = { maxFileBytes: -1, maxVideoFileBytes: 50, maxVideoFiles: 2, maxRequestBytes: 95 }
  assert.equal(rules.videoError([mp4, mov], limits), '')
  assert.equal(rules.videoError([webm, mov], limits), '')
  assert.ok(rules.videoError([mp4, webm], limits))
  assert.ok(rules.videoError([mp4, mov, webm], limits))
  assert.ok(rules.videoError(Array(11).fill(mp4)))
  assert.ok(rules.videoError([mp4], { videoTypes: ['video/webm'] }))
  assert.ok(rules.videoError([mp4], { maxVideoFileBytes: 49 }))
  assert.ok(rules.videoError([mp4], { maxVideoFileBytes: -1, maxFileBytes: 49 }))
  assert.equal(rules.videoError([{ ...mp4, size: 200_000_000 }], { maxVideoFileBytes: -1 }), '')
  for (const type of ['', 'application/octet-stream', 'video/avi', 'video/webm']) {
    assert.ok(rules.videoError([{ ...mp4, type }], limits))
  }
  assert.ok(rules.videoError([{ ...mp4, size: 0 }], limits))
})

test('only completed, unevaluated sessions in the 48-hour window appear as actionable', () => {
  const session = { status: 'DONE', completedAt: '2026-12-09T08:00:00' }
  const deadline = Date.parse('2026-12-11T08:00:00+07:00')
  assert.equal(rules.canEvaluateTrainingSession(session, deadline), true)
  assert.equal(rules.canEvaluateTrainingSession(session, deadline + 1), false)
  assert.equal(rules.canEvaluateTrainingSession({ ...session, evaluatedAt: session.completedAt }, deadline), false)
  assert.equal(rules.canEvaluateTrainingSession({ ...session, status: 'MISSED' }, deadline), false)
})

test('the responsible trainer or assigned groom can complete a session on or after its date', () => {
  const session = { status: 'IN_PROGRESS', groomId: 7, sessionDate: '2026-12-10' }
  const today = '2026-12-10'
  assert.equal(rules.canCompleteTrainingSession(session, 'GROOM', '7', undefined, today), true)
  assert.equal(rules.canCompleteTrainingSession({ ...session, status: 'PLANNED' }, 'GROOM', 7, undefined, today), false)
  assert.equal(rules.canCompleteTrainingSession({ ...session, status: 'BLOCKED' }, 'GROOM', 7, undefined, today), false)
  assert.equal(rules.canCompleteTrainingSession({ ...session, groomId: null }, 'GROOM', 7, undefined, today), false)
  assert.equal(rules.canCompleteTrainingSession({ ...session, sessionDate: '2026-12-11' }, 'GROOM', 7, undefined, today), false)
  assert.equal(rules.canCompleteTrainingSession(session, 'GROOM', 8, undefined, today), false)
  assert.equal(rules.canCompleteTrainingSession(session, 'CLUB_MANAGER', 3, 3, today), false)
  assert.equal(rules.canCompleteTrainingSession(session, 'HEAD_TRAINER', 8, 3, today), false)
  assert.equal(rules.canCompleteTrainingSession(session, 'HEAD_TRAINER', 3, 3, today), true)
  assert.equal(rules.canCompleteTrainingSession({ ...session, status: 'PLANNED' }, 'HEAD_TRAINER', 3, 3, today), false)
  assert.equal(rules.canCompleteTrainingSession({ ...session, status: 'BLOCKED' }, 'HEAD_TRAINER', 3, 3, today), false)
  assert.equal(rules.canCompleteTrainingSession({ ...session, status: 'DONE' }, 'HEAD_TRAINER', 3, 3, today), false)
  assert.equal(rules.canCompleteTrainingSession({ ...session, sessionDate: '2026-12-09' }, 'HEAD_TRAINER', 3, 3, today), true)
  assert.equal(rules.canCompleteTrainingSession({ ...session, sessionDate: '2026-12-11' }, 'HEAD_TRAINER', 3, 3, today), false)
})

test('training notification destinations open the correct role workspace', () => {
  assert.equal(rules.trainingNotificationPath('/horses/42', 'HEAD_TRAINER'), '/training?view=fitness&horse=42')
  assert.equal(rules.trainingNotificationPath('/training/horses/42', 'HEAD_TRAINER'), '/training?view=fitness&horse=42')
  assert.equal(rules.trainingNotificationPath('/training/horses/42', 'VETERINARIAN'), null)
  assert.equal(rules.trainingNotificationPath('/horses/42?edit=1', 'HEAD_TRAINER'), null)
  assert.equal(rules.trainingNotificationPath('/horses/42', 'GROOM'), null)
  assert.equal(rules.trainingNotificationPath('/training/schedule', 'GROOM'), '/groom/training')
  assert.equal(rules.trainingNotificationPath('/training/schedule', 'VETERINARIAN'), '/medical/training?view=schedule')
  assert.equal(rules.trainingNotificationPath('/training/cancel-requests', 'HEAD_TRAINER'), '/training?view=cancel-requests')
  assert.equal(rules.trainingNotificationPath('/training/cancel-requests', 'CLUB_MANAGER'), '/manager/training?view=cancel-requests')
  assert.equal(rules.trainingNotificationPath('/training/cancel-requests', 'HORSE_OWNER'), null)
  const resultLink = '/owner/training?view=fitness&horse=42'
  assert.equal(rules.trainingNotificationPath(resultLink, 'HORSE_OWNER'), resultLink)
  assert.equal(rules.trainingNotificationPath(resultLink, 'HEAD_TRAINER'), null)
  assert.equal(rules.trainingNotificationPath('/training/pending-vitals', 'VETERINARIAN'), '/medical/training?view=pending')
  assert.equal(rules.trainingNotificationPath('/training/alerts', 'HEAD_TRAINER'), '/training?view=alerts')
  assert.equal(rules.trainingNotificationPath('/training/alerts', 'HORSE_OWNER'), null)
  assert.deepEqual(['HEAD_TRAINER', 'CLUB_MANAGER', 'GROOM'].map((role) => rules.trainingNotificationPath('/training/plans', role)), [
    '/training?view=plans', '/manager/training', null,
  ])
})

test('legacy medical reminders open only internal veterinarian pages', () => {
  const routine = '/horse-workflow.html?routineDate=2026-12-14&areaId=2'
  assert.equal(getMedicalNotificationPath(routine, 'VETERINARIAN'), '/medical/health?routineDate=2026-12-14&areaId=2')
  assert.equal(getMedicalNotificationPath(routine, 'HORSE_OWNER'), null)
  assert.equal(getMedicalNotificationPath('/vet/preventive-care/12', 'VETERINARIAN'), '/medical/care?careId=12')
  assert.equal(getMedicalNotificationPath('/vet/preventive-care/0', 'VETERINARIAN'), null)
  assert.equal(getMedicalNotificationPath('https://example.test/vet/preventive-care/12', 'VETERINARIAN'), null)
})

test('training routes and login redirects respect the workspace role', () => {
  assert.equal(getTrainingRole('/manager/training'), 'CLUB_MANAGER')
  assert.equal(getTrainingRole('/training'), 'HEAD_TRAINER')
  assert.equal(getTrainingRole('/owner/training'), 'HORSE_OWNER')
  assert.equal(getTrainingRole('/groom/training'), 'GROOM')
  assert.equal(getLoginDestination('GROOM', '/groom/training'), '/groom/training')
  assert.equal(getLoginDestination('HORSE_OWNER', '/groom/training'), '/owner/dashboard')
  assert.equal(getTrainingRole('/medical/training'), null)
})

test('volume allows 100 characters separately from workoutType and reads both legacy formats', () => {
  const form = new FormData()
  form.set('sessionDate', '2026-12-20')
  form.set('shift', 'AFTERNOON')
  form.set('distanceM', '600')
  const now = Date.parse('2026-12-19T08:00:00+07:00')
  for (const exercise of ['ENDURANCE', 'SPEED', 'TRIAL']) {
    form.set('exercise', exercise)
    const load = '[SPEED] '.padEnd(100, 'x')
    form.set('volume', load)
    const saved = rules.buildTrainingSessionRequest(form, null, now)
    assert.equal(saved.workoutType, exercise)
    assert.equal(saved.volume, load)
    assert.deepEqual(rules.readSessionVolume(saved), { exercise, load })
    form.set('volume', load + 'x')
    assert.throws(() => rules.buildTrainingSessionRequest(form, null, now), /thêm 1 ký tự/)
  }
  assert.deepEqual(rules.readSessionVolume({ volume: 'SPEED | 3 lượt' }), { exercise: 'SPEED', load: '3 lượt' })
  form.set('volume', '')
  assert.equal(rules.buildTrainingSessionRequest(form, null, now).volume, null)
  const config = { ...rules.defaultRules, distanceM: { min: 700, max: 3000 } }
  assert.throws(() => rules.buildTrainingSessionRequest(form, null, now, config), /700/)
})

test('only assigned groom starts inside configured Vietnam shift window, including both endpoints', () => {
  const config = { ...rules.defaultRules, startEarlyMinutes: 15 }
  const session = { status: 'PLANNED', sessionDate: '2026-12-20', startTime: '08:00:00' }
  const opens = Date.parse('2026-12-20T07:45:00+07:00')
  const closes = Date.parse('2026-12-20T12:00:00+07:00')
  assert.match(rules.startWindowMessage(session, 'GROOM', config, opens - 1), /07:45/)
  assert.equal(rules.startWindowMessage(session, 'GROOM', config, opens), '')
  assert.equal(rules.startWindowMessage(session, 'GROOM', config, closes), '')
  assert.match(rules.startWindowMessage(session, 'GROOM', config, closes + 1), /12:00/)
  assert.equal(rules.startWindowMessage(session, 'HEAD_TRAINER', config, closes + 1), '')
  assert.equal(rules.startWindowMessage({ ...session, status: 'IN_PROGRESS' }, 'GROOM', config, closes + 1), '')
})

test('manual and completed runs allow empty notes, partial runs require a reason and the saved pair', () => {
  const session = { distanceM: 900 }
  const progress = { runId: 'run', savedDistanceM: 899 }
  assert.equal(rules.buildCompletionBody(session, null, ''), undefined)
  assert.throws(() => rules.buildCompletionBody(session, progress, '  '), /lý do/)
  assert.deepEqual(rules.buildCompletionBody(session, progress, ' nghỉ '), { ...progress, completionNote: 'nghỉ' })
  const full = { ...progress, savedDistanceM: 900 }
  assert.deepEqual(rules.buildCompletionBody(session, full, ''), full)
})

test('trainer opens a confirmed incident from the notification bell', () => {
  assert.equal(getMedicalNotificationPath('/training/incidents/42', 'HEAD_TRAINER'), '/training/incidents?incidentId=42')
  assert.equal(getMedicalNotificationPath('/training/incidents/42', 'GROOM'), null)
})
