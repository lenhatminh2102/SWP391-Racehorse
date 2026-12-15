export function trainingWeek(date) {
  const monday = new Date(date + 'T00:00:00Z')
  if (!Number.isFinite(monday.getTime())) return []
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7)
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday)
    day.setUTCDate(monday.getUTCDate() + index)
    return day.toISOString().slice(0, 10)
  })
}
