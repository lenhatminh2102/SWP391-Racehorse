import { calculateHorseAge } from '../src/pages/horse-owner/horseDates.js'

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
  if (form.dateOfBirth && calculateHorseAge(form.dateOfBirth) === null) {
    throw new Error('Ngày sinh phải hợp lệ và không sau hôm nay.')
  }
  const microchipId = form.microchipId?.trim() || null
  if (microchipId && !/^\d{15}$/.test(microchipId)) throw new Error('Mã microchip phải gồm đúng 15 chữ số.')
  const registrationNo = form.registrationNo?.trim() || null
  if (registrationNo && registrationNo.length > 30) throw new Error('Số đăng ký tối đa 30 ký tự.')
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
    color: form.color?.trim() || '',
    microchipId,
    registrationNo,
    sireId,
    damId,
    external: form.external === true,
    weightKg,
    declaredMedicalHistory: form.medicalHistory?.trim() || '',
  }
}

export function toDossierRequest({ name, birthDate, sex, color, microchipId, registrationNo, sireId, damId }) {
  if (!birthDate) throw new Error('Nhập ngày sinh để lưu hồ sơ nhập chuồng.')
  return {
    name, birthDate, sex, color, microchipId, registrationNo,
    sire: sireId == null ? null : { horseId: sireId },
    dam: damId == null ? null : { horseId: damId },
  }
}
