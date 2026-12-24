import { packageLabel, servicePackages } from '../../../client-api/packageFields.js'
import { defaultRules, trainingRestriction } from './trainingRules.js'

export const packageCodes = Object.keys(servicePackages)
const weeklyLimit = 14

export function compareTemplates(a, b) {
  return packageCodes.indexOf(a.servicePackage) - packageCodes.indexOf(b.servicePackage)
    || a.name.localeCompare(b.name, 'vi') || a.id - b.id
}

export function horsePackageLabel(code) {
  return packageCodes.includes(code) ? packageLabel(code) : 'Chưa rõ gói'
}

export function canCreatePlanForHorse(horse) {
  return horse.initialPackagePaid === true && packageCodes.includes(horse.servicePackage)
    && !trainingRestriction(horse)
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

export function targetFields(distanceM = defaultRules.distanceM) {
  return [
    ['minAgeYears', 'Tuổi tối thiểu (năm)', 0, 30],
    ['sessionsPerWeek', 'Số buổi mỗi tuần', 1, weeklyLimit],
    ['minDistanceM', 'Cự ly tối thiểu (m)', distanceM.min, distanceM.max],
    ['maxDistanceM', 'Cự ly tối đa (m)', distanceM.min, distanceM.max],
    ['lightPct', 'Nhẹ (%)', 0, 100],
    ['mediumPct', 'Vừa (%)', 0, 100],
    ['heavyPct', 'Nặng (%)', 0, 100],
  ]
}

function fieldError(key, message) {
  return Object.assign(new Error(message), { fields: { [key]: message } })
}

export function checkHeavyPlanAge(birthDate, startDate, heavyPct, minAgeHeavyYears) {
  if (!birthDate || !startDate || !heavyPct || minAgeHeavyYears == null) return
  const years = Number(startDate.slice(0, 4)) - Number(birthDate.slice(0, 4))
  const age = years - (startDate.slice(5, 10) < birthDate.slice(5, 10) ? 1 : 0)
  if (age < minAgeHeavyYears) {
    throw fieldError('heavyPct', `Ngựa chưa đủ ${minAgeHeavyYears} tuổi vào ngày bắt đầu giáo án. Hãy đặt tỷ lệ Nặng bằng 0%.`)
  }
}

export function readTargets(form, { includeAge = true, distanceM, basic = false, maxSessions = weeklyLimit } = {}) {
  const targets = { name: form.get('name')?.trim() }
  if (!targets.name) throw fieldError('name', 'Vui lòng nhập tên giáo án.')
  for (const [key, label, min, limit] of targetFields(distanceM)) {
    if (!includeAge && key === 'minAgeYears') continue
    const max = key === 'sessionsPerWeek' ? maxSessions : limit
    const value = form.get(key)
    if (key === 'minAgeYears' && !value?.trim()) {
      targets.minAgeYears = null
      continue
    }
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

export function readTemplate(form, catalog, distanceM) {
  const servicePackage = form.get('servicePackage')
  if (!packageCodes.includes(servicePackage)) throw fieldError('servicePackage', 'Vui lòng chọn gói cho mẫu.')
  return { ...readTargets(form, { ...trainingLimits(servicePackage, catalog), distanceM }), servicePackage, recovery: form.has('recovery') }
}
