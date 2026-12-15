import { getOwnerToday } from '../../horse-owner/horseDates.js'

const dateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })

export function formatExamDay(value) {
  if (!value) return 'Chưa có ngày hẹn'
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? 'Chưa có ngày hẹn' : dateFormat.format(date)
}

export function getExamStatus(entry, today = getOwnerToday()) {
  if (entry.examStage === 'WAITING_CONCLUSION' || entry.exam) return { label: 'Chờ kết luận', tone: 'watch' }
  if (!entry.arrivalDate || entry.arrivalDate > today) return { label: 'Chờ đến ngày hẹn', tone: 'neutral' }
  if (!entry.papersChecked) return { label: 'Chờ đối chiếu', tone: 'watch' }
  if (entry.examStage === 'WAITING_EXAM') return { label: 'Chờ khám', tone: 'ready' }
  return { label: 'Chờ khám hoặc kết luận', tone: 'ready' }
}
