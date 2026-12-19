import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'

export const modes = { DAILY: 'Hằng ngày', INTERVAL: 'Theo chu kỳ', APPOINTMENT: 'Hẹn tái khám', NONE: 'Không theo dõi' }
export const shifts = { MORNING: 'Sáng', AFTERNOON: 'Chiều' }
export const statuses = {
  SCHEDULED: 'Đã lên lịch', ACTIVE: 'Đang theo dõi', DUE: 'Đến hạn', REVIEW_REQUIRED: 'Hết đợt, cần đánh giá lại',
  OVERDUE: 'Quá hạn tái khám', WAITING_UNLOCK: 'Đã hồi phục, chờ gỡ khóa tập', CLOSED: 'Đã kết thúc',
  DONE: 'Đã ghi', MISSED: 'Bỏ sót', UPCOMING: 'Sắp tới',
}
export const findings = { NORMAL: 'Bình thường', ABNORMAL: 'Bất thường', NOT_ASSESSED: 'Chưa đánh giá' }
export const decisions = { CONTINUE_MONITORING: 'Tiếp tục theo dõi', REQUEST_REVIEW: 'Đề nghị tái khám', READY_FOR_CLEARANCE: 'Đề nghị gỡ khóa tập' }
export const core = { appetite: 'Ăn uống', behavior: 'Hành vi', injurySite: 'Vùng tổn thương', discomfort: 'Dấu hiệu khó chịu', mobility: 'Vận động' }

export function checkTemplateForSlot(data, date, shift) {
  const scheduled = data?.days?.find(day => day.date === date)?.shifts?.find(slot => slot.template?.shift === shift)?.template
  // currentTemplate covers days without a schedule, such as a locked horse waiting for an appointment.
  return scheduled ?? (data?.currentTemplate?.shift === shift ? data.currentTemplate : undefined)
}

export function clearanceRecorded(data, locks, today = getOwnerToday(), shift = currentShift()) {
  const id = Math.max(...locks.map(lock => lock.id))
  const entry = data?.history?.find(row => !row.supplemental && row.lockId === id && checkDay(row) === today)
  const template = checkTemplateForSlot(data, today, shift)
  return entry?.answers.decision === 'READY_FOR_CLEARANCE' && (!template?.labels.length || entry.template?.id === template.id)
}

export function currentShift(now = new Date()) {
  const hour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23' }).format(now)
  return Number(hour) < 13 ? 'MORNING' : 'AFTERNOON'
}

export function checkDay(entry) {
  return entry.checkDate || entry.checkedAt.slice(0, 10)
}

export function slotTiming(date, shift, today = getOwnerToday(), nowShift = currentShift()) {
  if (date > today) return 'future'
  if (date < today) return 'past'
  if (!shift || shift === nowShift) return 'current'
  return shift === 'AFTERNOON' ? 'future' : 'past'
}

export function missedChecks(day, today = getOwnerToday(), nowShift = currentShift()) {
  if (!day) return []
  if (day.shifts?.length) {
    return day.shifts.filter(slot => slot.status === 'MISSED' &&
      slotTiming(day.date, slot.template.shift, today, nowShift) === 'past')
      .map(slot => ({ shift: slot.template.shift, template: slot.template }))
  }
  if (day.status !== 'MISSED' || slotTiming(day.date, day.shift, today, nowShift) !== 'past') return []
  return [{ shift: day.shift }]
}

export function readMonitoring(form, recovered, optional, today = getOwnerToday()) {
  const mode = recovered ? 'NONE' : form.get('mode')
  if (!Object.hasOwn(modes, mode) || (mode === 'NONE' && !optional && !recovered)) throw new Error('Chọn kế hoạch theo dõi.')
  if (mode === 'NONE') return { monitoring: { mode }, followUpDate: null }
  const appointment = mode === 'APPOINTMENT'
  const start = form.get(appointment ? 'followUpDate' : 'startDate')
  if (!start || start < today || !new Date(start).getUTCDay()) throw new Error('Chọn ngày bắt đầu hoặc ngày hẹn từ hôm nay, trừ Chủ nhật.')
  const monitoring = { mode, shiftType: form.get('shiftType') || null, stage: form.get('stage')?.trim() || null, note: form.get('monitorNote')?.trim() || null }
  if (appointment) return { monitoring, followUpDate: start }
  const end = form.get('endDate')
  if (!end || end < start || !shifts[monitoring.shiftType]) throw new Error('Chọn ca và ngày kết thúc không trước ngày bắt đầu.')
  if (mode === 'INTERVAL') {
    const interval = Number(form.get('intervalDays'))
    if (!Number.isInteger(interval) || interval < 2) throw new Error('Chu kỳ phải là số nguyên từ 2 ngày.')
    monitoring.intervalDays = interval
  }
  return { monitoring: { ...monitoring, startDate: start, endDate: end }, followUpDate: null }
}

export function checkLabels(values) {
  const labels = values.map(v => v.trim().replace(/\s+/g, ' '))
  if (labels.length > 30 || labels.some(label => !label || label.length > 120)) throw new Error('Tối đa 30 mục, mỗi tên từ 1 đến 120 ký tự.')
  if (new Set(labels.map(label => label.toLowerCase())).size !== labels.length) throw new Error('Tên mục kiểm tra bị trùng.')
  return labels
}

export function checkBody(form) {
  const labels = checkLabels(form.getAll('label'))
  const values = form.getAll('finding')
  const notes = form.getAll('itemNote')
  const items = labels.map((label, i) => ({ label, finding: values[i], note: notes[i]?.trim() || null }))
  const body = { items, decision: form.get('decision'), note: form.get('note').trim() }
  if (!body.note) throw new Error('Nhập nhận xét của bác sĩ.')
  for (const key of Object.keys(core)) body[key] = form.get(key)
  if (body.decision === 'READY_FOR_CLEARANCE' &&
    (Object.keys(core).some(key => body[key] !== 'NORMAL') || items.some(item => item.finding !== 'NORMAL'))) {
    throw new Error('Chỉ đề nghị gỡ khóa khi cả 5 mục chính và tất cả mục bổ sung đều bình thường.')
  }
  return body
}
