export const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })

export function readMedicines(form, catalog) {
  const supplies = form.getAll('supplyId')
  const quantities = form.getAll('quantity')
  const dosages = form.getAll('dosage')
  const durations = form.getAll('durationDays')
  const instructions = form.getAll('instructions')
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
    const dosage = dosages[index]?.trim()
    if (!dosage) throw new Error(`Nhập liều dùng cho ${medicine.name}.`)
    return { supplyId: medicine.id, quantity, dosage, durationDays, instructions: instructions[index]?.trim() || null }
  })
}


export function clinicalDateTime(value) {
  if (!value) return NaN
  return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : value + '+07:00')
}

export function canLiftTrainingLock(horse, lock, exam) {
  if (!horse?.trainingLocked || !lock || lock.liftedAt || horse.healthStatus !== 'ELIGIBLE'
    || exam?.examType !== 'FOLLOW_UP' || exam.recovered !== true) return false
  const elapsed = clinicalDateTime(exam.examDate) - clinicalDateTime(lock.placedAt)
  // The server also compares record IDs when timestamps have the same precision.
  return lock.medicalRecordId == null ? elapsed > 0 : elapsed >= 0 && Number(exam.id) > Number(lock.medicalRecordId)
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
