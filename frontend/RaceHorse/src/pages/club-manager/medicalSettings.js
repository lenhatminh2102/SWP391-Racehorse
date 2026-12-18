export const medicalFields = [
  { key: 'vaccinationDays', label: 'Tiêm phòng', min: 1, max: 3650, optional: true },
  { key: 'dewormingDays', label: 'Tẩy giun', min: 1, max: 3650, optional: true },
  { key: 'farrierDays', label: 'Chăm sóc móng', min: 1, max: 3650, optional: true },
  { key: 'vaccinationRestDays', label: 'Nghỉ tập', min: 0, max: 3650 },
  { key: 'vaccinationMonitoringDays', label: 'Theo dõi', min: 0, max: 3650 },
  { key: 'reminderFirstDays', label: 'Nhắc lần đầu trước', min: 1, max: 3650 },
  { key: 'reminderLastDays', label: 'Nhắc lần cuối trước', min: 0, max: 3649 },
]

export function settingsForm(data) {
  const form = {}
  for (const {key, optional} of medicalFields) {
    const value = data?.[key]
    if (optional && value === null) form[key] = ''
    else if (Number.isInteger(value)) form[key] = String(value)
    else throw new Error('Phản hồi API thiếu hoặc sai trường ' + key + '.')
  }
  return form
}

export function validateSettings(form) {
  const body = {}
  const errors = {}
  for (const {key, min, max, optional} of medicalFields) {
    const raw = form[key]?.trim()
    if (raw === '' && optional) body[key] = null
    else if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max)
      errors[key] = 'Nhập số nguyên từ ' + min + ' đến ' + max + '.'
    else body[key] = Number(raw)
  }
  if (body.reminderFirstDays <= body.reminderLastDays)
    errors.reminderFirstDays = 'Số ngày nhắc lần đầu phải lớn hơn lần cuối.'
  return { body: Object.keys(errors).length ? null : body, errors }
}
