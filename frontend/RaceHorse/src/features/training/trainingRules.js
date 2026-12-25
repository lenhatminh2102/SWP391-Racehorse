import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { groomTrainingPath, ownerTrainingSessionId, readMedicalId } from '../../routes/workspaceRoutes.js'

export const MIN_TRAINING_PLAN_DAYS = 7
const MAX_SESSION_VOLUME_LENGTH = 100

function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function getEarliestTrainingPlanEndDate(startDate) {
  if (!isCalendarDate(startDate)) return ''
  const date = new Date(startDate + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + MIN_TRAINING_PLAN_DAYS - 1)
  return date.toISOString().slice(0, 10)
}

export const exerciseLabels = {
  ENDURANCE: 'Tập sức bền',
  SPEED: 'Tập tốc độ',
  TRIAL: 'Chạy thử',
}

export function formatTime(value) {
  if (typeof value === 'string') return value.slice(0, 5)
  const hour = Array.isArray(value) ? value[0] : value?.hour
  const minute = Array.isArray(value) ? value[1] : value?.minute
  return hour == null ? '' : [hour, minute ?? 0].map((part) => String(part).padStart(2, '0')).join(':')
}

export const defaultRules = {
  distanceM: { min: 200, max: 5000 },
  shifts: [
    { code: 'MORNING', start: '08:00', end: '12:00' },
    { code: 'AFTERNOON', start: '13:00', end: '17:00' },
  ],
  workoutTypes: Object.keys(exerciseLabels),
  startEarlyMinutes: 30,
}

export function shiftLabel(shift) {
  if (!shift) return ''
  const name = shift.code === 'MORNING' ? 'Ca sáng' : 'Ca chiều'
  return name + ' · ' + formatTime(shift.start) + ' – ' + formatTime(shift.end)
}

function shiftFor(code, rules) {
  return rules.shifts.find(shift => shift.code === code)
}

export function hasTrainingShiftStarted(session, now = Date.now(), rules = defaultRules) {
  const shift = shiftFor(session?.shift, rules) || rules.shifts[0]
  const start = formatTime(session?.startTime) || formatTime(shift.start)
  return now >= Date.parse(session?.sessionDate + 'T' + start + ':00+07:00')
}

export function sessionShift(session, rules = defaultRules) {
  if (session?.shift) return session.shift
  const start = formatTime(session?.startTime)
  if (!start) return ''
  return start < formatTime(shiftFor('AFTERNOON', rules).start) ? 'MORNING' : 'AFTERNOON'
}

export function startWindowMessage(session, role, rules, now = Date.now()) {
  if (role !== 'GROOM' || session?.status !== 'PLANNED' || !session.sessionDate) return ''
  const shift = shiftFor(sessionShift(session, rules), rules)
  if (!shift) return ''
  const day = session.sessionDate + 'T'
  const opens = Date.parse(day + formatTime(shift.start) + ':00+07:00') - rules.startEarlyMinutes * 60000
  const closes = Date.parse(day + formatTime(shift.end) + ':00+07:00')
  if (now >= opens && now <= closes) return ''
  const time = new Date(opens + 7 * 3600000).toISOString().slice(11, 16)
  return 'Có thể bắt đầu từ ' + time + ' đến ' + formatTime(shift.end) + ' (giờ Việt Nam).'
}

export function firstTrainingDate(plan, today, now = Date.now(), rules = defaultRules) {
  if (plan?.startDate > today) return plan.startDate
  if (!hasTrainingShiftStarted({ sessionDate: today, shift: 'AFTERNOON' }, now, rules)) return today
  return new Date(Date.parse(today) + 86400000).toISOString().slice(0, 10)
}

export function sessionTimeRange(session, rules = defaultRules) {
  const shift = shiftFor(session.shift, rules)
  const start = formatTime(session.startTime)
  const end = formatTime(session.endTime)
  if (!start) return shiftLabel(shift)
  if (shift && end) return shiftLabel({ ...shift, start, end })
  if (shift) return (shift.code === 'MORNING' ? 'Ca sáng' : 'Ca chiều') + ' · ' + start
  return end ? start + ' – ' + end : start
}

export function remainingTrainingVolumeChars(load) {
  return MAX_SESSION_VOLUME_LENGTH - load.trim().length
}

export function buildTrainingSessionRequest(form, session, now = Date.now(), rules = defaultRules) {
  const sessionDate = form.get('sessionDate')
  const shift = form.get('shift')
  if (!sessionDate) throw new Error('Vui lòng chọn ngày tập.')
  if (!shiftFor(shift, rules)) throw new Error('Vui lòng chọn ca tập.')
  if (hasTrainingShiftStarted({ sessionDate, shift }, now, rules)) throw new Error('Ca tập này đã bắt đầu hoặc đã qua. Hãy chọn ca khác.')
  const volume = (form.get('volume') ?? '').trim()
  const workoutType = form.get('exercise') ?? readSessionVolume(session).exercise
  if (!rules.workoutTypes.includes(workoutType) || !Object.hasOwn(exerciseLabels, workoutType)) throw new Error('Vui lòng chọn loại bài tập.')
  const remaining = remainingTrainingVolumeChars(volume)
  if (remaining < 0) throw new Error(`Vui lòng rút ngắn mô tả khối lượng thêm ${-remaining} ký tự.`)
  const distanceM = Number(form.get('distanceM'))
  const { min, max } = rules.distanceM
  if (!Number.isInteger(distanceM) || distanceM < min || distanceM > max) {
    throw new Error('Cự ly phải từ ' + min + ' đến ' + max + ' m.')
  }
  return {
    sessionDate,
    shift,
    distanceM,
    workoutType,
    volume: volume || null,
    surface: form.get('surface'),
    intensity: form.get('intensity'),
  }
}

export function readSessionVolume(session) {
  const volume = session?.volume || ''
  if (session?.workoutType) return { exercise: session.workoutType, load: volume }
  // Older FE versions stored a bracketed code, sometimes with the start time.
  const match = /^\[(ENDURANCE|SPEED|TRIAL)(?: \d{2}:\d{2})?\](?: (.*))?$/s.exec(volume)
    || /^\s*(ENDURANCE|SPEED|TRIAL)\s*\|\s*(.*)$/is.exec(volume)
  return match
    ? { exercise: match[1].toUpperCase(), load: match[2] || '' }
    : { exercise: '', load: volume }
}

export function buildCompletionBody(session, progress, note) {
  const completionNote = note?.trim()
  if (completionNote?.length > 1000) throw new Error('Ghi chú tối đa 1.000 ký tự.')
  if (progress && progress.savedDistanceM < session.distanceM && !completionNote) {
    throw new Error('Vui lòng nhập lý do kết thúc sớm.')
  }
  if (completionNote) return { ...progress, completionNote }
  return progress || undefined
}

export function sameTrainingId(first, second) {
  return first != null && second != null && String(first) === String(second)
}

export function canManageTrainingPlan(plan, role, userId) {
  return role === 'HEAD_TRAINER' && plan?.status === 'ACTIVE' && sameTrainingId(plan.trainerId, userId)
}

export function canRestoreTrainingPlan(plan, role, userId, assignedHorses) {
  if (role !== 'HEAD_TRAINER' || plan?.status !== 'CLOSED') return false
  return assignedHorses ? assignedHorses.some(horse => sameTrainingId(horse.id, plan.horseId))
    : sameTrainingId(plan.trainerId, userId)
}

export function trainingPlanDateError(startDate, endDate, today, previous) {
  const earliest = getEarliestTrainingPlanEndDate(startDate)
  if (!earliest || !isCalendarDate(endDate)) return 'Chọn ngày bắt đầu và ngày kết thúc hợp lệ.'
  if (startDate < today) return 'Ngày bắt đầu giáo án phải từ hôm nay trở đi.'
  if (endDate < earliest) return `Giáo án cần ít nhất ${MIN_TRAINING_PLAN_DAYS} ngày, tính cả ngày bắt đầu và ngày kết thúc.`
  if (startDate === previous?.startDate && endDate === previous.endDate) return 'Vui lòng thay đổi thời gian áp dụng khi khôi phục giáo án.'
  return ''
}

export function canCloseTrainingPlan(plan, role, userId) {
  return role === 'CLUB_MANAGER' ? plan?.status === 'ACTIVE' : canManageTrainingPlan(plan, role, userId)
}

export function canScheduleTrainingSession(plan, role, userId, today = getOwnerToday(), now = Date.now(), rules = defaultRules) {
  return canManageTrainingPlan(plan, role, userId) && Boolean(plan.endDate)
    && plan.endDate >= firstTrainingDate(plan, today, now, rules)
}

export function canRequestTrainingCancellation(session, now = Date.now(), rules = defaultRules) {
  return Boolean(session?.sessionDate) && ['PLANNED', 'BLOCKED'].includes(session.status) && !hasTrainingShiftStarted(session, now, rules)
}

export const trainingConflictMessages = {
  SESSION_NOT_STARTED: 'Buổi tập chưa bắt đầu. Hãy bắt đầu trước khi ghi mô phỏng hoặc hoàn thành.',
  SESSION_NOT_IN_PROGRESS: 'Buổi tập không còn ở trạng thái đang thực hiện.',
  SESSION_ALREADY_COMPLETED: 'Buổi tập đã được xác nhận hoàn thành.',
  SIMULATION_SESSION_CLOSED: 'Buổi tập đã đóng. Hãy tải lại để xem kết quả.',
  CANCEL_REQUEST_EXISTS: 'Buổi tập này đã có yêu cầu hủy đang chờ HLV xử lý.',
  CANCEL_REQUEST_CLOSED: 'Yêu cầu đã được xử lý hoặc hết hiệu lực.',
  SESSION_STARTED: 'Ca tập đã bắt đầu, không thể hủy theo yêu cầu.',
  SESSION_NOT_CANCELABLE: 'Buổi tập không còn ở trạng thái cho phép yêu cầu hủy.',
  TRAINING_DAY_LOCKED: 'Ca tập đã bắt đầu. Không thể sửa, dời hoặc hủy buổi tập này.',
}

export function vaccinationRestriction(health, date = getOwnerToday()) {
  const until = health.restUntil ?? health.vaccinationRestUntil ?? health.postVaccinationRestUntil
  const from = health.vaccinationRestFrom ?? health.lastVaccinationDate
  if (until) {
    if (date > until.slice(0, 10) || (from && date < from.slice(0, 10))) return ''
    return 'Ngựa nghỉ tập sau tiêm đến hết ngày ' + until.slice(0, 10).split('-').reverse().join('/') + '.'
  }
  return health.vaccinationRestActive || health.postVaccinationRestActive ? 'Ngựa đang nghỉ tập sau tiêm.' : ''
}

export function trainingRestriction(health, intensity, action, date) {
  if (health.trainingLocked) return 'Ngựa đang bị khóa huấn luyện. Tạm dừng mọi buổi tập đến khi bác sĩ gỡ khóa.'
  const rest = action !== 'chooseDate' && (intensity || action) && vaccinationRestriction(health, date)
  if (rest) return rest
  if (health.healthStatus === 'INJURED') return 'Ngựa đang chấn thương.'
  if (health.healthStatus === 'QUARANTINE') return 'Ngựa đang cách ly.'

  if (action !== 'complete' && health.healthStatus === 'MONITORING' && intensity && intensity !== 'LIGHT') {
    return 'Ngựa đang được theo dõi, chỉ được tập Nhẹ.'
  }
  return ''
}

export function isWithinSessionHours(session, hours, now = Date.now()) {
  const hour = 60 * 60 * 1000
  const completed = session.completedAt
  const time = completed
    ? Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(completed) ? completed : completed + '+07:00')
    : Date.parse(session.sessionDate + 'T00:00:00+07:00') + 24 * hour
  return Number.isFinite(time) && now <= time + hours * hour
}

export function canEvaluateTrainingSession(session, now) {
  return session?.status === 'DONE' && !session.evaluatedAt && isWithinSessionHours(session, 48, now)
}

export function canCompleteTrainingSession(session, role, userId, trainerId, today) {
  if (session?.status !== 'IN_PROGRESS' || !(session.sessionDate <= today)) return false
  if (role === 'GROOM') return sameTrainingId(session.groomId, userId)
  return role === 'HEAD_TRAINER' && sameTrainingId(trainerId, userId)
}

export function trainingNotificationPath(path, role) {
  const vetSession = readMedicalId(/^\/vet\/training-sessions\/(\d+)$/.exec(path)?.[1])
  if (role === 'VETERINARIAN' && vetSession) return '/medical/training?sessionId=' + vetSession
  if (role === 'HORSE_OWNER' && ownerTrainingSessionId(path)) return path
  const assignedHorse = /^\/(?:training\/)?horses\/([1-9]\d*)$/.exec(path)?.[1]
  if (role === 'HEAD_TRAINER' && assignedHorse) return '/training?view=fitness&horse=' + assignedHorse
  if (role === 'HORSE_OWNER' && /^\/owner\/training\?view=fitness&horse=[1-9]\d*$/.test(path)) return path
  if (path === '/training/pending-vitals' && role === 'VETERINARIAN') return '/medical/training?view=pending'
  if (path === '/training/plans') {
    if (role === 'HEAD_TRAINER') return '/training?view=plans'
    if (role === 'CLUB_MANAGER') return '/manager/training'
  }
  if (path === '/training/alerts') {
    if (role === 'HEAD_TRAINER') return '/training?view=alerts'
    if (role === 'VETERINARIAN') return '/medical/training?view=alerts'
  }
  if (path === '/training/cancel-requests') {
    if (role === 'HEAD_TRAINER') return '/training?view=cancel-requests'
    if (role === 'CLUB_MANAGER') return '/manager/training?view=cancel-requests'
  }
  if (path === '/training/schedule') {
    if (role === 'HEAD_TRAINER') return '/training?view=schedule'
    if (role === 'CLUB_MANAGER') return '/manager/training?view=schedule'
    if (role === 'GROOM') return groomTrainingPath
    if (role === 'VETERINARIAN') return '/medical/training?view=schedule'
  }
  return null
}

const videoTypes = ['video/mp4', 'video/webm', 'video/quicktime']

export function videoLimits(limits = {}) {
  const fileLimits = [limits.maxVideoFileBytes ?? 100 * 1048576, limits.maxFileBytes].filter(bytes => bytes > 0)
  return {
    count: limits.maxVideoFiles > 0 ? Math.min(10, limits.maxVideoFiles) : 10,
    types: videoTypes.filter(type => !limits.videoTypes || limits.videoTypes.includes(type)),
    fileBytes: Math.min(...fileLimits),
    requestBytes: limits.maxRequestBytes,
  }
}

export function videoError(files, limits) {
  if (!files.length) return ''
  const { count, types, fileBytes, requestBytes } = videoLimits(limits)
  if (files.length > count) return `Chỉ đính kèm tối đa ${count} video.`
  for (const file of files) {
    if (!file.size) return `Tệp ${file.name} trống.`
    const validExtension = file.type === 'video/webm' ? /\.webm$/i : /\.(mp4|mov)$/i
    if (!types.includes(file.type) || !validExtension.test(file.name)) {
      return `Không nhận diện được ${file.name}. Hãy chọn video MP4, WebM hoặc MOV đúng định dạng.`
    }
    if (file.size > fileBytes) return `${file.name} vượt giới hạn dung lượng mỗi tệp.`
  }
  if (requestBytes > 0 && files.reduce((sum, f) => sum + f.size, 0) >= requestBytes) {
    return 'Tổng dung lượng video quá lớn. Vui lòng gỡ bớt tệp.'
  }
  return ''
}
