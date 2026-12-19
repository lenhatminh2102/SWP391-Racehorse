export const sickStatuses = ['MONITORING', 'INJURED', 'QUARANTINE']

export function dailyFollowUp(items, today) {
  // The API returns Vietnamese local date-time without an offset.
  const latest = items.find(item => item.examType === 'FOLLOW_UP' || item.examType == null)
  if (!latest) return null
  if (!latest.examDate) throw new Error('Không xác định được ngày tái khám gần nhất.')
  return latest.examDate.slice(0, 10) === today ? latest : null
}

export function wouldDuplicateRecovery(entry, horse, locks) {
  if (!entry) return false
  return !entry.recovered || horse?.healthStatus !== 'ELIGIBLE'
    || locks.some(lock => entry.id <= lock.medicalRecordId || entry.examDate < lock.placedAt)
}

export function isAssignedVet(horse, vetId) {
  return vetId != null && String(vetId).trim() !== '' && horse?.vetId != null
    && String(horse.vetId) === String(vetId)
}

export function isAssignedLockedHorse(horse, vetId) {
  return isAssignedVet(horse, vetId) && horse.trainingLocked === true
}

export function isSickHorse(horse) {
  return sickStatuses.includes(horse.healthStatus)
}

export const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })

export function medicalDate(value) {
  if (!value) return ''
  const [day, time] = value.split(/[T ]/)
  return [day.split('-').reverse().join('/'), time?.slice(0, 5)].filter(Boolean).join(' ')
}

export function validIncidentPhotos(photos) {
  return photos.length >= 1 && photos.length <= 5 && photos.every((file) =>
    ['image/jpeg', 'image/png'].includes(file.type) && file.size > 0 && file.size <= 5 * 1024 * 1024)
}

// Match the backend's HALF_UP rounding at two decimal places.
export function splitDose(quantity, count) {
  return count > 0 ? Math.round(Math.round(Number(quantity) * 100) / count) / 100 : 0
}

export function readMedicines(form, catalog) {
  const supplies = form.getAll('supplyId')
  const quantities = form.getAll('quantity')
  const dosages = form.getAll('dosage')
  const durations = form.getAll('durationDays')
  const instructions = form.getAll('instructions')
  const frequencies = form.getAll('dosesPerDay')
  const doseAmounts = form.getAll('doseQuantity')
  if (new Set(supplies).size !== supplies.length || supplies.length > 50) throw new Error('Chọn mỗi thuốc một lần, tối đa 50 dòng.')
  return supplies.map((value, index) => {
    const medicine = catalog.find(({ id }) => id === Number(value))
    const amount = quantities[index]?.trim() ?? ''
    const quantity = Number(amount)
    const durationDays = Number(durations[index])
    if (!medicine) throw new Error('Vui lòng chọn thuốc đang hoạt động.')
    if (!/^(?:\d{1,8}(?:\.\d{1,2})?|\.\d{1,2})$/.test(amount) || quantity <= 0) throw new Error('Số lượng thuốc không hợp lệ.')
    if (quantity > medicine.quantity) throw new Error(`Tồn kho không đủ cho ${medicine.name}.`)
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 2147483647) throw new Error('Số ngày dùng phải là số nguyên dương.')
    const dosesPerDay = Number(frequencies[index] ?? 1)
    if (!Number.isInteger(dosesPerDay) || dosesPerDay < 1 || dosesPerDay > 4) throw new Error('Mỗi ngày cần từ 1 đến 4 liều.')
    const count = durationDays * dosesPerDay
    const amountPerDose = doseAmounts[index]?.trim()
    const doseQuantity = amountPerDose ? Number(amountPerDose) : null
    const effective = doseQuantity ?? splitDose(quantity, count)
    if (!(effective > 0) || (amountPerDose && !/^(?:\d{1,8}(?:\.\d{1,2})?|\.\d{1,2})$/.test(amountPerDose))) {
      throw new Error(`Kiểm tra lượng mỗi liều của ${medicine.name}. Nhập số dương với tối đa 2 chữ số thập phân.`)
    }
    if (Math.round(effective * 100) * count > Math.round(quantity * 100)) {
      throw new Error(`Tổng lượng ${medicine.name} không đủ cho ${count} liều. Kiểm tra lượng cấp và lượng mỗi liều.`)
    }
    const dosage = dosages[index]?.trim()
    if (!dosage) throw new Error(`Nhập liều dùng cho ${medicine.name}.`)
    return { supplyId: medicine.id, quantity, dosage, durationDays, dosesPerDay, doseQuantity, instructions: instructions[index]?.trim() || null }
  })
}


export function clinicalDateTime(value) {
  if (!value) return NaN
  return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : value + '+07:00')
}

export function recordLocations(entry) {
  return entry.injuryLocations ?? (entry.injuryLocation ? [entry.injuryLocation] : [])
}

export function mayEditRecord(user, entry, now) {
  const age = now - clinicalDateTime(entry.examDate)
  return user?.role === 'VETERINARIAN' && entry.vetId != null && String(entry.vetId) === String(user.id)
    && age >= 0 && age < 86400000
}

export function recordChanges(form, entry, locations) {
  const changes = {}
  for (const key of ['symptoms', 'diagnosis', 'treatmentPlan', 'severity', 'followUpDate']) {
    const value = form.get(key)?.trim()
    if (value == null || value === (entry[key] ?? '').trim()) continue
    if (!value && (key === 'followUpDate' || key === 'severity')) continue
    changes[key] = value
  }
  const before = recordLocations(entry)
  if (before.length !== locations.length || before.some((location, index) => location !== locations[index])) {
    changes.injuryLocations = locations
  }
  if (entry.severity && !locations.length) throw new Error('Phiếu có mức độ chấn thương cần ít nhất một vị trí.')
  if (entry.examType !== 'ROUTINE' && locations.length && !changes.severity && !entry.severity) {
    throw new Error('Hãy chọn mức độ chấn thương.')
  }
  return changes
}

export function examRestrictions({ recovered, injury, locations, severity, placeLock, reason, followUpDate }) {
  const injured = injury && !recovered
  if (injured && (!locations.length || !severity)) throw new Error('Chọn vị trí và mức độ chấn thương.')
  const locked = !recovered && placeLock
  if (locked && !reason?.trim()) throw new Error('Hãy nhập lý do khóa tập.')
  return {
    injuryLocations: injured ? locations : [],
    ...(injured && { severity }),
    ...(!recovered && followUpDate && { followUpDate }),
    placeLock: locked,
    ...(locked && { lockReason: reason.trim() }),
  }
}
