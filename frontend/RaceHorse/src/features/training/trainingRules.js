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

export function writeSessionVolume({ exercise, endTime, load }) {
  // The API round-trips a single 100-character volume field.
  const value = `[${exercise} ${endTime}] ${load.trim()}`.trimEnd()
  if (value.length > 100) throw new Error('Thông tin khối lượng và khung giờ chỉ được lưu tối đa 100 ký tự.')
  return value
}

export function readSessionVolume(volume) {
  const match = /^\[(ENDURANCE|SPEED|TRIAL) (\d{2}:\d{2})\](?: (.*))?$/s.exec(volume || '')
  return match
    ? { exercise: match[1], endTime: match[2], load: match[3] || '' }
    : { exercise: '', endTime: '', load: volume || '' }
}

export function sameTrainingId(first, second) {
  return first != null && second != null && String(first) === String(second)
}

export function checkSchedule(sessions, { id, horseId, groomId, startTime, endTime }) {
  if (!startTime || (endTime && endTime <= startTime)) {
    throw new Error('Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.')
  }
  for (const session of sessions) {
    if (sameTrainingId(id, session.id) || !['PLANNED', 'DONE'].includes(session.status)) continue
    const otherStart = formatTime(session.startTime) || '08:00'
    const otherEnd = readSessionVolume(session.volume).endTime
    const overlaps = startTime === otherStart
      || ((endTime ? otherStart < endTime : otherStart < startTime)
        && (otherEnd ? startTime < otherEnd : startTime < otherStart))
    if (!overlaps) continue
    if (sameTrainingId(horseId, session.horseId)) throw new Error('Ngựa đã có buổi tập trùng giờ.')
    if (sameTrainingId(groomId, session.groomId)) throw new Error('Nhân viên đã được giao buổi tập trùng giờ.')
  }
}

export function trainingRestriction(health, intensity) {
  if (health.trainingLocked) return 'Ngựa đang bị khóa huấn luyện.'
  if (health.healthStatus === 'INJURED') return 'Ngựa đang chấn thương.'
  if (health.healthStatus === 'QUARANTINE') return 'Ngựa đang cách ly.'
  if (health.healthStatus === 'MONITORING' && intensity && intensity !== 'LIGHT') {
    return 'Ngựa đang được theo dõi, chỉ được tập Nhẹ.'
  }
  return ''
}

export function canRunSession(session, role, userId, trainerId, today) {
  return session?.status === 'PLANNED' && session.sessionDate <= today && (
    (role === 'GROOM' && sameTrainingId(session.groomId, userId))
    || (role === 'HEAD_TRAINER' && sameTrainingId(trainerId, userId))
  )
}

export function getSessionExecutionActions(session, { role, userId, trainerId, today, accepted, running }) {
  if (!canRunSession(session, role, userId, trainerId, today)) return { start: false, complete: false }
  const acceptedForDemo = role !== 'GROOM' || Boolean(accepted)
  return {
    start: session.sessionDate === today && !running && acceptedForDemo,
    complete: session.sessionDate < today || (Boolean(running) && acceptedForDemo),
  }
}

export function trainingNotificationPath(path, role) {
  if (path === '/training/pending-vitals' && role === 'VETERINARIAN') return '/medical/training?view=pending'
  if (path === '/training/plans') {
    if (role === 'HEAD_TRAINER') return '/training?view=plans'
    if (role === 'CLUB_MANAGER') return '/manager/training?view=plans'
  }
  if (path === '/training/alerts') {
    if (role === 'HEAD_TRAINER') return '/training?view=alerts'
    if (role === 'VETERINARIAN') return '/medical/training?view=alerts'
  }
  if (path === '/training/schedule') {
    if (role === 'HEAD_TRAINER') return '/training?view=schedule'
    if (role === 'GROOM') return '/groom/training'
  }
  return null
}
