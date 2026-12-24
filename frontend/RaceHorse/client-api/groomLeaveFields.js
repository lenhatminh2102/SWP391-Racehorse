// Groom báo nghỉ và trực thay (Flow 04): nhãn, dựng request và chữ hiển thị dùng chung cho màn Groom và Manager.

export const coverageModes = {
  DAY: 'Trong ngày',
  UNTIL_DATE: 'Đến một ngày cụ thể',
  UNTIL_RETURN: 'Đến khi Groom chính quay lại',
}

export const leaveStatuses = {
  PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối', CANCELLED: 'Đã hủy', ENDED: 'Đã quay lại',
}

export const groomLimit = 2

function text(fields, name) {
  return String(fields.get(name) ?? '').trim()
}

function date(fields, name) {
  const value = text(fields, name)
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null
}

function dmy(value) {
  return value ? value.slice(0, 10).split('-').reverse().join('/') : ''
}

export function periodLabel(start, end) {
  if (!start) return ''
  if (!end) return 'Từ ' + dmy(start) + ' đến khi quay lại'
  if (end < start) return 'Đã hủy trước khi bắt đầu'
  if (end === start) return 'Ngày ' + dmy(start)
  return dmy(start) + ' – ' + dmy(end)
}

export function leaveRequest(fields) {
  const startDate = date(fields, 'startDate')
  const endDate = date(fields, 'endDate')
  if (!startDate) throw new Error('Chọn ngày bắt đầu nghỉ.')
  if (endDate && endDate < startDate) throw new Error('Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.')
  return { startDate, endDate, reason: text(fields, 'reason') }
}

/** Mỗi ngựa của Groom nghỉ cần một người trực thay (ô chọn tên sub-<horseId>). */
export function approveRequest(fields, horses) {
  const mode = text(fields, 'mode')
  if (!coverageModes[mode]) throw new Error('Chọn thời hạn trực thay.')
  const endDate = date(fields, 'endDate')
  if (mode === 'UNTIL_DATE' && !endDate) throw new Error('Chọn ngày kết thúc trực thay.')
  const assignments = horses.map(horse => ({ horseId: horse.id, substituteId: Number(fields.get('sub-' + horse.id)) }))
  const missing = assignments.filter(a => !a.substituteId).map(a => horses.find(h => h.id === a.horseId)?.name)
  if (missing.length) throw new Error('Chọn Groom trực thay cho: ' + missing.join(', ') + '.')
  const note = text(fields, 'note')
  return { mode, endDate: mode === 'UNTIL_DATE' ? endDate : null, note: note || null, assignments }
}

export function coverageRequest(fields) {
  const mode = text(fields, 'mode')
  if (!coverageModes[mode]) throw new Error('Chọn thời hạn trực thay.')
  const endDate = date(fields, 'endDate')
  if (mode === 'UNTIL_DATE' && !endDate) throw new Error('Chọn ngày kết thúc trực thay.')
  return {
    horseId: Number(fields.get('horseId')), substituteId: Number(fields.get('substituteId')), mode,
    endDate: mode === 'UNTIL_DATE' ? endDate : null, reason: text(fields, 'reason'),
  }
}

export function returnRequest(fields) {
  return { returnDate: date(fields, 'returnDate') }
}

/** Nhãn Groom trong ô chọn người trực thay: số ngựa đang chăm, đang nghỉ thì ghi rõ. */
export function candidateLabel(groom) {
  const parts = [groom.groomName, groom.total + '/' + (groom.limit ?? groomLimit) + ' ngựa']
  if (groom.onLeave) parts.push('đang nghỉ')
  else if (groom.total >= (groom.limit ?? groomLimit)) parts.push('đã đủ ngựa')
  return parts.join(' · ')
}

/** Groom còn nhận thêm được ngựa (không nghỉ, chưa đủ giới hạn). */
export function canTakeMore(groom) {
  return groom.active !== false && !groom.onLeave && groom.total < (groom.limit ?? groomLimit)
}
