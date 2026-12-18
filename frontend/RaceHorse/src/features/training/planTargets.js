import { packageLabel, servicePackages } from '../../../api/packageFields.js'
import { MAX_TRAINING_DISTANCE_M, MIN_TRAINING_DISTANCE_M } from './trainingRules.js'

export const packageCodes = Object.keys(servicePackages)
const weeklyLimit = 14

export function compareTemplates(a, b) {
  return packageCodes.indexOf(a.servicePackage) - packageCodes.indexOf(b.servicePackage)
    || a.name.localeCompare(b.name, 'vi') || a.id - b.id
}

export function horsePackageLabel(code) {
  return packageCodes.includes(code) ? packageLabel(code) : 'Chưa rõ gói'
}

export function canApplyTemplate(template, horsePackage, recoveryRequired = false) {
  return packageCodes.includes(template?.servicePackage)
    && (horsePackage !== 'BASIC' || template.servicePackage === 'BASIC')
    && (!recoveryRequired || template.recovery === true)
}

export function trainingLimits(code, catalog) {
  const basic = code === 'BASIC'
  const cap = basic && catalog?.packages?.find(item => item.code === code)?.maxSessionsPerWeek
  return { basic, maxSessions: cap > 0 ? Math.min(cap, weeklyLimit) : weeklyLimit }
}

export const targetFields = [
  ['minAgeYears', 'Tuổi tối thiểu', 0, 30],
  ['sessionsPerWeek', 'Số buổi mỗi tuần', 1, weeklyLimit],
  ['minDistanceM', 'Cự ly tối thiểu (m)', MIN_TRAINING_DISTANCE_M, MAX_TRAINING_DISTANCE_M],
  ['maxDistanceM', 'Cự ly tối đa (m)', MIN_TRAINING_DISTANCE_M, MAX_TRAINING_DISTANCE_M],
  ['lightPct', 'Nhẹ (%)', 0, 100],
  ['mediumPct', 'Vừa (%)', 0, 100],
  ['heavyPct', 'Nặng (%)', 0, 100],
]

function fieldError(key, message) {
  return Object.assign(new Error(message), { fields: { [key]: message } })
}

export function readTargets(form, { includeAge = true, basic = false, maxSessions = weeklyLimit } = {}) {
  const targets = { name: form.get('name')?.trim() }
  if (!targets.name) throw fieldError('name', 'Vui lòng nhập tên giáo án.')
  for (const [key, label, min, limit] of targetFields) {
    if (!includeAge && key === 'minAgeYears') continue
    const max = key === 'sessionsPerWeek' ? maxSessions : limit
    const value = form.get(key)
    const number = Number(value)
    if (!value?.trim() || !Number.isInteger(number) || number < min || number > max) {
      throw fieldError(key, `${label} phải là số nguyên từ ${min} đến ${max}.`)
    }
    targets[key] = number
  }
  if (targets.minDistanceM > targets.maxDistanceM) throw fieldError('maxDistanceM', 'Cự ly tối thiểu không được lớn hơn cự ly tối đa.')
  if (basic && targets.heavyPct !== 0) throw fieldError('heavyPct', 'Gói cơ bản chỉ cho phép tập Nhẹ hoặc Vừa.')
  if (targets.lightPct + targets.mediumPct + targets.heavyPct !== 100) {
    throw fieldError(basic ? 'mediumPct' : 'heavyPct', 'Tổng tỷ lệ Nhẹ, Vừa, Nặng phải bằng 100%.')
  }
  return targets
}

export function readTemplate(form, catalog) {
  const servicePackage = form.get('servicePackage')
  if (!packageCodes.includes(servicePackage)) throw fieldError('servicePackage', 'Vui lòng chọn gói cho mẫu.')
  return { ...readTargets(form, trainingLimits(servicePackage, catalog)), servicePackage, recovery: form.has('recovery') }
}
