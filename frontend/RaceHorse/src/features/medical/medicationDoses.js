// Pure helpers for the medication schedule shown under each prescribed medicine.

function shortDate(value) {
  if (!value) return ''
  const [, month, day] = value.split('-')
  return `${day}/${month}`
}

/** "Giờ uống 08:00, 20:00 · 2 liều/ngày · 18/12 → 20/12" */
export function courseSummary(medicine) {
  const times = (medicine?.doseTimes ?? []).map((time) => time.slice(0, 5))
  return [
    times.length ? 'Giờ uống ' + times.join(', ') : '',
    medicine?.dosesPerDay ? medicine.dosesPerDay + ' liều/ngày' : '',
    medicine?.startDate && medicine?.endDate ? shortDate(medicine.startDate) + ' → ' + shortDate(medicine.endDate) : '',
  ].filter(Boolean).join(' · ')
}

/** Trạng thái một liều: chữ hiển thị và tone cho badge. */
export function doseState(dose) {
  if (dose.status === 'DONE') {
    const at = dose.doneAt ? ' lúc ' + dose.doneAt.slice(11, 16) : ''
    return { label: 'Đã cho' + (dose.groomName ? ' · ' + dose.groomName : '') + at, tone: 'done' }
  }
  if (dose.status === 'MISSED') return { label: 'Bỏ lỡ, không ai cho', tone: 'danger' }
  const who = dose.groomName ? dose.groomName : 'Chưa có Groom nhận'
  return dose.overdue ? { label: 'Quá giờ, chưa cho · ' + who, tone: 'danger' } : { label: 'Chưa tới giờ · ' + who, tone: 'watch' }
}

/** Đếm số liều đã cho / tổng số liều đã lên lịch. */
export function doseCounts(doses) {
  const list = doses ?? []
  return { done: list.filter((dose) => dose.status === 'DONE').length, missed: list.filter((dose) => dose.status === 'MISSED' || dose.overdue).length, total: list.length }
}

/** Nhóm theo ngày, giữ thứ tự giờ uống. */
export function dosesByDay(doses) {
  const days = new Map()
  for (const dose of doses ?? []) {
    if (!days.has(dose.date)) days.set(dose.date, [])
    days.get(dose.date).push(dose)
  }
  return [...days].map(([date, items]) => ({ date, label: shortDate(date), items }))
}
