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

const hourFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23' })

export function currentShift(now = new Date()) {
  return Number(hourFormatter.format(now)) < 13 ? 'MORNING' : 'AFTERNOON'
}

export function activeCheckShift(now = new Date()) {
  const value = Number(hourFormatter.format(now))
  if (value >= 8 && value < 12) return 'MORNING'
  if (value >= 13 && value < 17) return 'AFTERNOON'
  return null
}

export function dueCheck(day, shift) {
  if (!day || !shift || day.status === 'DONE') return false
  if (day.shifts?.length) return day.shifts.some(slot => slot.template.shift === shift && slot.status === 'DUE' && slot.checkId == null)
  return day.status === 'DUE' && day.checkId == null && (!day.shift || day.shift === shift)
}

export function canRecordCheck(plan, day, today = getOwnerToday(), shift = activeCheckShift()) {
  return day?.date === today && ['ACTIVE', 'DUE'].includes(plan?.status)
    && (!plan.startDate || plan.startDate <= today) && (!plan.endDate || plan.endDate >= today)
    && dueCheck(day, shift)
}

export function checkHasEnded(date, shift, today = getOwnerToday(), now = new Date()) {
  if (date !== today) return date < today
  return Number(hourFormatter.format(now)) >= (shift === 'MORNING' ? 12 : 17)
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

export function appointmentTiming(date, shift, today = getOwnerToday(), now = new Date()) {
  if (date === today && shift === 'MORNING' && Number(hourFormatter.format(now)) < 8) return 'future'
  return slotTiming(date, shift, today, currentShift(now))
}

export function missedChecks(day, today = getOwnerToday(), now = new Date()) {
  if (!day) return []
  if (day.shifts?.length) {
    return day.shifts.filter(slot => slot.status === 'MISSED' && slot.checkId == null &&
      checkHasEnded(day.date, slot.template.shift, today, now))
      .map(slot => ({ shift: slot.template.shift, template: slot.template }))
  }
  if (day.status !== 'MISSED' || day.checkId != null || !checkHasEnded(day.date, day.shift, today, now)) return []
  return [{ shift: day.shift }]
}

export function readFollowUp(form, recovered, today = getOwnerToday()) {
  if (recovered) return {}
  const followUpDate = form.get('followUpDate')
  if (!followUpDate || followUpDate < today || !new Date(followUpDate).getUTCDay()) {
    throw new Error('Chọn ngày tái khám từ hôm nay, trừ Chủ nhật.')
  }
  return { followUpDate }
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
