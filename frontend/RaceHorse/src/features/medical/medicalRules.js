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
  return Boolean(horse?.healthStatus === 'ELIGIBLE' && exam?.examType === 'FOLLOW_UP' && exam.recovered
    && (!lock || (exam.id > lock.medicalRecordId && clinicalDateTime(exam.examDate) >= clinicalDateTime(lock.placedAt))))
}
