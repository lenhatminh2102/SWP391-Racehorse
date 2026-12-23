import { findings } from './monitoring.js'

export function dailyHealthBody({ checkDate, recordId, labels }, values, form) {
  const items = labels.map((label, i) => {
    const finding = values[i]
    const note = form.get('note' + i)?.trim() || null
    if (!Object.hasOwn(findings, finding)) throw new Error('Chọn kết quả cho mục ' + label + '.')
    if (finding === 'NOT_ASSESSED' && !note) throw new Error('Ghi lý do chưa đánh giá mục ' + label + '.')
    return { label, finding, note }
  })
  const body = { checkDate, recordId, items }
  if (items.some(item => item.finding === 'ABNORMAL')) body.incidentType = form.get('incidentType') || 'OTHER'
  return body
}
