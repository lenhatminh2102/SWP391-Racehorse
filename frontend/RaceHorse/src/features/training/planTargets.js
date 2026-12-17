export const phases = {
  BASE: 'Nền tảng',
  BUILD: 'Tăng tải',
  PEAK: 'Đỉnh cao',
  TAPER: 'Giảm tải',
  RECOVERY: 'Hồi phục',
}

const phaseOrder = Object.keys(phases)

export function compareTemplates(a, b) {
  return phaseOrder.indexOf(a.phase) - phaseOrder.indexOf(b.phase)
    || a.name.localeCompare(b.name, 'vi') || a.id - b.id
}

export const targetFields = [
  ['minAgeYears', 'Tuổi tối thiểu', 0, 30],
  ['sessionsPerWeek', 'Số buổi mỗi tuần', 1, 14],
  ['minDistanceM', 'Cự ly tối thiểu (m)', 200, 5000],
  ['maxDistanceM', 'Cự ly tối đa (m)', 200, 5000],
  ['lightPct', 'Nhẹ (%)', 0, 100],
  ['mediumPct', 'Vừa (%)', 0, 100],
  ['heavyPct', 'Nặng (%)', 0, 100],
]

function fieldError(key, message) {
  return Object.assign(new Error(message), { fields: { [key]: message } })
}

export function readTargets(form, includeAge = true) {
  const targets = { name: form.get('name')?.trim() }
  if (!targets.name) throw fieldError('name', 'Vui lòng nhập tên giáo án.')
  for (const [key, label, min, max] of targetFields) {
    if (!includeAge && key === 'minAgeYears') continue
    const value = form.get(key)
    const number = Number(value)
    if (!value?.trim() || !Number.isInteger(number) || number < min || number > max) {
      throw fieldError(key, `${label} phải là số nguyên từ ${min} đến ${max}.`)
    }
    targets[key] = number
  }
  if (targets.minDistanceM > targets.maxDistanceM) throw fieldError('maxDistanceM', 'Cự ly tối thiểu không được lớn hơn cự ly tối đa.')
  if (targets.lightPct + targets.mediumPct + targets.heavyPct !== 100) {
    throw fieldError('heavyPct', 'Tổng tỷ lệ Nhẹ, Vừa, Nặng phải bằng 100%.')
  }
  return targets
}
