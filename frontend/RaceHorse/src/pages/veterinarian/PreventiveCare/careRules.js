export function pendingCare(schedules, horseId, type) {
  if (!horseId || !['VACCINATION', 'DEWORMING'].includes(type)) return null
  return schedules?.find(item => String(item.horseId) === String(horseId)
    && item.type === type && item.status === 'SCHEDULED') ?? null
}

export function assignedCare(vetId, roster = [], schedules = [], areas = []) {
  const horses = roster.filter(horse => vetId != null && horse.vetId != null && horse.id != null && String(horse.vetId) === String(vetId))
  const ids = new Set(horses.map(horse => String(horse.id)))
  const assigned = row => ids.has(String(row.horseId))
  const scopedAreas = areas.flatMap(area => {
    const rows = area.horses.filter(assigned)
    return rows.length ? [{ ...area, horses: rows, horseCount: rows.length }] : []
  })
  return { horses, schedules: schedules.filter(assigned), areas: scopedAreas }
}

// Build the board from the full calendar so filtering one horse never changes other horses' totals.
export function careAreas(horses, schedules, today) {
  const areas = new Map()
  const byHorse = new Map()
  for (const horse of horses) {
    if (!horse.stallCode && horse.stallId == null) continue
    const areaName = horse.stableAreaName || 'Chưa rõ khu chuồng'
    if (!areas.has(areaName)) areas.set(areaName, { areaId: areaName, areaName, horses: [] })
    const row = {
      horseId: horse.id, horseCode: horse.code, horseName: horse.name, healthStatus: horse.healthStatus,
      stallCode: horse.stallCode || 'Chưa rõ ô chuồng', admittedAt: horse.admittedAt,
      scheduledCount: 0, overdueCount: 0, nextDueDate: null, daysRemaining: null,
    }
    areas.get(areaName).horses.push(row)
    byHorse.set(String(horse.id), row)
  }
  for (const { horseId, status, dueDate } of schedules) {
    const row = byHorse.get(String(horseId))
    if (!row || status !== 'SCHEDULED' || !dueDate) continue
    row.scheduledCount++
    if (dueDate < today) row.overdueCount++
    if (!row.nextDueDate || dueDate < row.nextDueDate) {
      row.nextDueDate = dueDate
      row.daysRemaining = (Date.parse(dueDate) - Date.parse(today)) / 86400000
    }
  }
  return Array.from(areas.values(), area => ({ ...area, horseCount: area.horses.length }))
}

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

export function nextVaccinationDate(actualDate, interval) {
  const next = new Date(actualDate)
  next.setUTCDate(next.getUTCDate() + Number(interval))
  if (next.getUTCDay() === 0) next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}
