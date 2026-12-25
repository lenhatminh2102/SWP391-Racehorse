const isoDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })

export function getOwnerToday() {
  return isoDate.format(new Date())
}

export const minAdmissionMonths = 18

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

// A horse born on the 31st reaches its monthly anniversary on the last day of a shorter month.
export function latestAdmissionBirthDate(today = getOwnerToday()) {
  const [year, month, day] = today.split('-').map(Number)
  const lastDay = daysInMonth(year, month)
  const cutoff = new Date(Date.UTC(year, month - minAdmissionMonths, 0))
  if (day !== lastDay) cutoff.setUTCDate(Math.min(day, cutoff.getUTCDate()))
  return cutoff.toISOString().slice(0, 10)
}

export function admissionAgeLabel(dateOfBirth, today = getOwnerToday()) {
  if (calculateHorseAge(dateOfBirth, today) === null) return ''
  const [year, month, day] = today.split('-').map(Number)
  const [birthYear, birthMonth, birthDay] = dateOfBirth.split('-').map(Number)
  let months = (year - birthYear) * 12 + month - birthMonth
  if (day < Math.min(birthDay, daysInMonth(year, month))) months--
  if (months < 24) return `${months} tháng`
  return `${Math.floor(months / 12)} tuổi${months % 12 ? ` ${months % 12} tháng` : ''}`
}

export function admissionBirthDateError(dateOfBirth, today = getOwnerToday()) {
  if (!dateOfBirth) return 'Vui lòng bổ sung ngày sinh của ngựa trước khi nộp hồ sơ.'
  if (calculateHorseAge(dateOfBirth, today) === null) return 'Ngày sinh phải hợp lệ và không sau hôm nay.'
  if (dateOfBirth > latestAdmissionBirthDate(today)) {
    return `Ngựa phải đủ ${minAdmissionMonths} tháng tuổi để đăng ký gia nhập câu lạc bộ.`
  }
  return ''
}

export function calculateHorseAge(dateOfBirth, today = getOwnerToday()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth || '') || dateOfBirth > today) return null
  const birth = new Date(`${dateOfBirth}T00:00:00Z`)
  if (!Number.isFinite(birth.getTime()) || birth.toISOString().slice(0, 10) !== dateOfBirth) return null
  return Number(today.slice(0, 4)) - Number(dateOfBirth.slice(0, 4)) - (today.slice(5) < dateOfBirth.slice(5) ? 1 : 0)
}
