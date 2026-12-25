import { packageCode } from './packageFields.js'
import { admissionBirthDateError, calculateHorseAge } from '../src/pages/horse-owner/horseDates.js'

export function getOwnerRegistrationStatus(registrationStatus, admission) {
  return admission?.status === 'REJECTED' ? 'REJECTED' : registrationStatus
}

export function latestOwnerAdmissions(dossiers) {
  const latest = new Map()
  for (const dossier of dossiers) {
    if (!latest.has(dossier.horse.id)) latest.set(dossier.horse.id, dossier)
  }
  return latest
}

export function isAdmittedOwnerHorse(horse, dossier) {
  return dossier ? dossier.status === 'ADMITTED'
    : horse.registrationStatus === 'APPROVED' && horse.lifeStatus === 'ACTIVE'
}

function ownsUnadmittedHorse(horse, user) {
  return user?.role === 'HORSE_OWNER' && horse?.ownerId != null && horse.ownerId === user.id
    && horse.lifeStatus !== 'ACTIVE' && horse.stallId == null
}

export function canEditOwnerHorse(horse, user, admission) {
  return ownsUnadmittedHorse(horse, user)
    && horse.registrationStatus === 'DRAFT' && (admission == null || admission.status === 'DRAFT')
}

export function canAmendOwnerHorse(horse, user, admission) {
  if (canEditOwnerHorse(horse, user, admission)) return true
  return ownsUnadmittedHorse(horse, user)
    && (admission?.status === 'RETURNED'
      || (horse.registrationStatus === 'REJECTED' && (admission == null || ['REJECTED', 'CANCELLED'].includes(admission.status))))
}

export function canDeleteOwnerHorse(horse, user, admission) {
  return canAmendOwnerHorse(horse, user, admission) && admission?.status !== 'RETURNED'
}

export function horseToForm(horse = {}) {
  return {
    id: horse.id,
    name: horse.name ?? '',
    breed: horse.breed ?? '',
    dateOfBirth: horse.birthDate ?? '',
    gender: horse.sex ?? '',
    color: horse.color ?? '',
    weight: horse.weightKg ?? '',
    microchipId: horse.microchipId ?? '',
    registrationNo: horse.registrationNo ?? '',
    sireId: horse.sireId ?? '',
    damId: horse.damId ?? '',
    external: horse.external ?? false,
    medicalHistory: horse.declaredMedicalHistory ?? '',
    servicePackage: packageCode(horse.servicePackage),
  }
}

function parentId(value, label, childId) {
  if (value == null || String(value).trim() === '') return null
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id < 1) throw new Error(`${label} phải có ID là số nguyên dương.`)
  if (id === childId) throw new Error('Ngựa không thể là bố hoặc mẹ của chính mình.')
  return id
}

export function toSaveHorseRequest(form) {
  const name = form.name?.trim() || ''
  if (!name || name.length > 100) throw new Error('Tên ngựa phải có từ 1 đến 100 ký tự.')
  if (!['MALE', 'FEMALE', 'GELDING'].includes(form.gender)) throw new Error('Vui lòng chọn giới tính ngựa.')
  if (form.dateOfBirth && form.external === true && calculateHorseAge(form.dateOfBirth) === null) {
    throw new Error('Ngày sinh phải hợp lệ và không sau hôm nay.')
  }
  if (form.dateOfBirth && !form.external) {
    const error = admissionBirthDateError(form.dateOfBirth)
    if (error) throw new Error(error)
  }
  const microchipId = form.microchipId?.trim() || null
  if (microchipId && !/^\d{15}$/.test(microchipId)) throw new Error('Mã microchip phải gồm đúng 15 chữ số.')
  const registrationNo = form.registrationNo?.trim() || null
  if (registrationNo && registrationNo.length > 30) throw new Error('Số đăng ký tối đa 30 ký tự.')
  const color = form.color?.trim() || ''
  if (color.length > 50) throw new Error('Màu lông tối đa 50 ký tự.')
  const declaredMedicalHistory = form.medicalHistory?.trim() || ''
  if (declaredMedicalHistory.length > 1000) throw new Error('Tiền sử sức khỏe tối đa 1.000 ký tự.')
  const sireId = parentId(form.sireId, 'Ngựa bố', form.id)
  const damId = parentId(form.damId, 'Ngựa mẹ', form.id)
  if (sireId !== null && sireId === damId) throw new Error('Ngựa bố và ngựa mẹ phải khác nhau.')
  const weightKg = form.weight == null || String(form.weight).trim() === '' ? null : Number(form.weight)
  if (weightKg !== null && (!Number.isFinite(weightKg) || weightKg < 0.1 || weightKg > 9999.9
    || Math.abs(weightKg * 10 - Math.round(weightKg * 10)) > 0.000001)) {
    throw new Error('Cân nặng từ 0,1 đến 9999,9 kg, tối đa một chữ số thập phân.')
  }
  return {
    name,
    breed: form.breed || null,
    birthDate: form.dateOfBirth || null,
    sex: form.gender,
    color,
    microchipId,
    registrationNo,
    sireId,
    damId,
    external: form.external === true,
    weightKg,
    declaredMedicalHistory,
  }
}

export const previousRaceLimit = 50

function optionalRaceNumber(value) {
  return value == null || String(value).trim() === '' ? null : Number(value)
}

function toPreviousRaceRequest(race, index) {
  const raceName = race.raceName?.trim() || ''
  const raceDate = race.raceDate
  const racecourse = race.racecourse?.trim() || null
  const distanceM = optionalRaceNumber(race.distanceM)
  const finishPosition = optionalRaceNumber(race.finishPosition)
  const prizeAmount = optionalRaceNumber(race.prizeAmount)
  const label = `Giải đua ${index + 1}`

  if (raceName.length < 1 || raceName.length > 150) throw new Error(`${label}: Tên giải phải có từ 1 đến 150 ký tự.`)
  if (calculateHorseAge(raceDate) === null) throw new Error(`${label}: Ngày đua phải hợp lệ và không sau hôm nay.`)
  if (racecourse?.length > 150) throw new Error(`${label}: Trường đua tối đa 150 ký tự.`)
  if (distanceM !== null && (!Number.isInteger(distanceM) || distanceM < 200 || distanceM > 5000)) {
    throw new Error(`${label}: Cự ly phải là số nguyên từ 200 đến 5.000 m.`)
  }
  if (finishPosition !== null && (!Number.isInteger(finishPosition) || finishPosition < 1 || finishPosition > 2147483647)) {
    throw new Error(`${label}: Hạng về đích phải là số nguyên dương hợp lệ.`)
  }
  if (prizeAmount !== null && (!Number.isInteger(prizeAmount) || prizeAmount < 0 || prizeAmount > 99999999999999)) {
    throw new Error(`${label}: Tiền thưởng phải là số nguyên không âm, tối đa 14 chữ số.`)
  }

  return { raceName, raceDate, racecourse, distanceM, finishPosition, prizeAmount }
}

export function toDossierRequest({ name, birthDate, sex, color, microchipId, registrationNo, sireId, damId, breed, declaredMedicalHistory, servicePackage }, previousRaces) {
  const birthDateError = admissionBirthDateError(birthDate)
  if (birthDateError) throw new Error(birthDateError)
  if (previousRaces?.length > previousRaceLimit) throw new Error('Chỉ được nhập tối đa 50 giải đua trước đây.')
  return {
    name, birthDate, sex, color, microchipId, registrationNo, breed, declaredMedicalHistory,
    ...(servicePackage == null ? {} : { servicePackage: packageCode(servicePackage) }),
    sire: sireId == null ? null : { horseId: sireId },
    dam: damId == null ? null : { horseId: damId },
    ...(previousRaces == null ? {} : { previousRaces: previousRaces.map(toPreviousRaceRequest) }),
  }
}
