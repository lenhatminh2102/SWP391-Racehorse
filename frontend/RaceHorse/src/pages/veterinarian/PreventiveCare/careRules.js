export function daysLabel(days) {
  if (days == null) return 'Chưa có lịch chờ'
  if (days === 0) return 'Hôm nay'
  return days < 0 ? `Quá hạn ${-days} ngày` : `Còn ${days} ngày`
}

export function doseLabel(item) {
  if (!item.vaccineName || item.doseNumber == null || !item.primaryDoses) return ''
  return item.booster ? `Nhắc lần ${item.doseNumber - item.primaryDoses}` : `Mũi ${item.doseNumber}/${item.primaryDoses}`
}

export function fixedInterval(item) {
  return item?.templateId != null || item?.dailyHoof || item?.standardInterval
}

export function schedulePayload(form, item) {
  const repeat = form.get('repeatEveryDays')
  return {
    dueDate: item?.dailyHoof ? item.dueDate : form.get('dueDate'),
    ...(!fixedInterval(item) && repeat && { repeatEveryDays: Number(repeat) }),
    note: form.get('note').trim() || null,
  }
}

export function templatePayload(form) {
  const vaccines = form.getAll('vaccine').map((vaccine) => {
    const number = (key) => Number(form.get(`${vaccine}.${key}`))
    const primaryDoses = number('primaryDoses')
    return {
      vaccine,
      firstAfterDays: number('firstAfterDays'),
      primaryDoses,
      ...(primaryDoses > 1 && { doseIntervalDays: number('doseIntervalDays') }),
      boosterEveryDays: number('boosterEveryDays'),
    }
  })
  return { dewormingEveryDays: Number(form.get('dewormingEveryDays')), vaccines }
}
