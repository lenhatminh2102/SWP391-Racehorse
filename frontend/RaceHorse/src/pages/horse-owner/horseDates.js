const isoDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })

export function getOwnerToday() {
  return isoDate.format(new Date())
}

export function calculateHorseAge(dateOfBirth) {
  const today = getOwnerToday()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth || '') || dateOfBirth > today) return null
  const birth = new Date(`${dateOfBirth}T00:00:00Z`)
  if (!Number.isFinite(birth.getTime()) || birth.toISOString().slice(0, 10) !== dateOfBirth) return null
  return Number(today.slice(0, 4)) - Number(dateOfBirth.slice(0, 4)) - (today.slice(5) < dateOfBirth.slice(5) ? 1 : 0)
}
