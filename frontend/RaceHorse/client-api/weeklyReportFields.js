function pad(n) {
  return String(n).padStart(2, '0')
}

export function isoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Tuần chứa `value` (yyyy-MM-dd), lệch `weeks` tuần. Thứ Hai là ngày 0, Chủ nhật là ngày 6. */
export function shiftWeek(value, weeks, dayOffset = 0) {
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const back = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - back + weeks * 7 + dayOffset)
  return isoDate(date)
}

/** Báo cáo tuần chỉ dành cho gói Nâng cao: 403 nghĩa là ngựa đang dùng gói Cơ bản. */
export function reportLocked(error) {
  return error?.status === 403
}

/** Các dòng tóm tắt của báo cáo, bỏ các dòng không có dữ liệu. */
export function reportLines(r, format = (n) => String(n)) {
  if (!r) return []
  const intensity = [r.lightDone && `${r.lightDone} Nhẹ`, r.mediumDone && `${r.mediumDone} Vừa`, r.heavyDone && `${r.heavyDone} Nặng`]
    .filter(Boolean).join(', ')
  return [
    ['Buổi đã tập', `${r.sessionsDone}${intensity ? ` (${intensity})` : ''}`],
    ['Buổi còn lại trong tuần', r.sessionsPlanned ? String(r.sessionsPlanned) : null],
    ['Buổi hủy / vắng', r.sessionsCanceled || r.sessionsMissed ? `${r.sessionsCanceled} hủy · ${r.sessionsMissed} vắng` : null],
    ['Tổng cự ly dự kiến của các buổi đã tập', r.sessionsDone ? `${format(r.distanceDoneM)} m` : null],
    ['Điểm trung bình', r.averageRating != null ? `${format(Math.round(r.averageRating * 10) / 10)} / 5` : null],
    ['Lần đo sinh hiệu', String(r.vitalsRecorded)],
    ['Nhịp tim cao nhất', r.maxHeartRateBpm != null ? `${format(r.maxHeartRateBpm)} bpm` : null],
    ['Thân nhiệt cao nhất', r.maxTemperatureC != null ? `${format(r.maxTemperatureC)} °C` : null],
    ['Vận tốc cao nhất', r.maxSpeedKmh != null ? `${format(r.maxSpeedKmh)} km/h` : null],
    ['Cảnh báo vượt ngưỡng', String(r.thresholdAlerts)],
    ['Cân nặng', r.weightKg != null ? `${format(r.weightKg)} kg` : null],
  ].filter(([, value]) => value != null)
}
