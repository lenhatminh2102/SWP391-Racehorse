import { readMedicalId } from '../../routes/workspaceRoutes.js'
import { mealState } from '../operations/workflowRules.js'

export function vietnamToday(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now)
}

export function move(date, days) {
  const value = new Date(date + 'T00:00:00Z')
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export function week(date) {
  const offset = (new Date(date).getUTCDay() + 6) % 7
  return Array.from({ length: 7 }, (_, i) => move(date, i - offset))
}

export const labels = {
  POST_VACCINATION: 'Theo dõi sau tiêm',
  POST_VACCINATION_MONITORING: 'Theo dõi sau tiêm',
  VACCINATION_MONITORING: 'Theo dõi sau tiêm',
  POST_VACCINATION_CHECK: 'Theo dõi sau tiêm',
  ALERT_DUTY: 'Trực cảnh báo', ADMISSION_DUTY: 'Trực khám đầu vào', ADMISSION: 'Khám nhập chuồng',
  INCIDENT: 'Sự cố', ROUND: 'Khám định kỳ', PRIMARY_CARE: 'Theo dõi sức khỏe', VACCINATION: 'Tiêm phòng',
  DEWORMING: 'Tẩy giun', FARRIER: 'Kiểm tra móng', FOLLOW_UP: 'Tái khám', TRAINING: 'Huấn luyện',
  FEEDING: 'Cho ăn', CLEANING: 'Dọn chuồng', BATHING: 'Tắm ngựa', ICE_SOAK: 'Ngâm đá',
  MEDICATION: 'Cho thuốc', OBSERVATION: 'Kiểm tra tình trạng', CHECK: 'Theo dõi điều trị',
}

export const projected = t => t.status === 'PROJECTED' || (t.type !== 'OBSERVATION' && !t.sourceId)

const vietnamClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', timeStyle: 'medium' })

// The timetable supplies a local due time, but omits the care task's overdue flag.
export function scheduledMealState(task, day, today, now = new Date()) {
  if (task.type !== 'FEEDING' || projected(task)) return null
  const overdue = task.overdue ?? (day < today ||
    (day === today && task.time && task.time.padEnd(8, ':00') < vietnamClock.format(now)))
  return mealState({ ...task, overdue })
}

const horseKey = item => String(item.horse?.id ?? item.horseId ?? '')
const taskDay = item => item.date || item.checkDate || item.scheduledDate || item.followUpDate
const monitoring = type => ['CHECK', 'PRIMARY_CARE', 'DAILY_CHECK', 'INJURY_CHECK'].includes(type)

function afterVaccination(item, date) {
  if (!item) return false
  const until = item.monitorUntil ?? item.vaccinationMonitoringUntil ?? item.postVaccinationMonitoringUntil
  const start = item.vaccinationMonitoringFrom ?? item.lastVaccinationDate
  if (start && date < start.slice(0, 10)) return false
  if (until) return date <= until.slice(0, 10)
  return item.postVaccinationMonitoring === true || item.vaccinationMonitoringActive === true
}

function vaccineTask(task) {
  return ['POST_VACCINATION', 'POST_VACCINATION_MONITORING', 'VACCINATION_MONITORING', 'POST_VACCINATION_CHECK'].includes(task.type)
}

export function groomDay(day) {
  const tasks = (day.tasks || []).filter(t => day.onLeave || !vaccineTask(t) || !horseKey(t) || t.time || t.sourceId)
  const monitored = new Map()
  for (const horse of day.horses || []) {
    const id = horse.horseId ?? horse.id
    if (!day.onLeave && id && afterVaccination(horse, day.date)) monitored.set(String(id), horse)
  }
  for (const task of day.tasks || []) {
    if (task.status !== 'CANCELLED' && horseKey(task) && (vaccineTask(task) || afterVaccination(task, day.date) || afterVaccination(task.horse, day.date))) {
      monitored.set(horseKey(task), task.horse || monitored.get(horseKey(task)) || { id: task.horseId, name: task.horseName })
    }
  }
  for (const [id, horse] of monitored) {
    for (const time of ['07:00', '16:00']) {
      const index = tasks.findIndex(t => horseKey(t) === id && (vaccineTask(t) || t.type === 'OBSERVATION') && t.time?.slice(0,5) === time)
      if (index >= 0) tasks[index] = { ...tasks[index], postVaccineNotice: true }
      else if (!day.onLeave) tasks.push({ type: 'OBSERVATION', horse, time, status: 'PROJECTED', postVaccineNotice: true })
    }
  }
  return { ...day, tasks }
}

// The timetable owns dates and shifts. Never generate appointments from the patient list.
export function vetWeek(data, today) {
  const patients = new Map((data.patients || []).map(p => [String(p.horseId ?? p.id), p]))
  const appointments = new Set()
  const followUps = []
  const checks = new Map()
  const slots = data.slots || []
  const pending = data.needsRescheduling || []
  const assigned = new Map()
  for (const slot of slots) {
    if (slot.emergencyOnly || new Date(slot.date).getUTCDay() === 0) continue
    for (const task of slot.tasks || []) {
      if (task.type !== 'FOLLOW_UP' || ['CANCELLED', 'DONE', 'COMPLETED', 'MISSED'].includes(task.status)) continue
      followUps.push({ ...task, date: slot.date, shift: slot.shift })
      const id = horseKey(task)
      if (id) {
        appointments.add(id)
        appointments.add([id, slot.date, slot.shift].join('/'))
      }
    }
  }

  function addCheck(item, date, shift) {
    const id = horseKey(item)
    const patient = patients.get(id)
    const recorded = ['DONE', 'COMPLETED', 'MISSED'].includes(item.status)
    if (item.status === 'CANCELLED') return
    if (!recorded) {
      if (appointments.has(date ? [id, date, shift].join('/') : id) || [item, item.horse, patient].some(p =>
        p && (p.recovered || p.monitoringRequired === false || p.needsMonitoring === false ||
          (p.followUpDate >= today && p.followUpDate === date && !shift) ||
          (p.monitoringEndDate && date > p.monitoringEndDate)))) return
      if (item.type === 'PRIMARY_CARE' && ![item, item.horse, patient].some(p =>
        p?.monitoringRequired || p?.needsMonitoring)) return
    }
    const key = [id || item.horse?.code || item.horseName || checks.size, date, shift].join('/')
    checks.set(key, { ...item, type: 'CHECK', date, shift, horse: item.horse || patient })
  }

  function keep(task, date, shift) {
    if (task.type === 'ROUND') return !date || new Date(date).getUTCDay() === 1
    if (!monitoring(task.type)) return true
    if (Array.isArray(data.dailyChecks)) {
      if (date && shift) assigned.set(horseKey(task) + '/' + date, shift)
      return false
    }
    addCheck(task, date, shift)
    return false
  }
  const filtered = slots.map(slot => {
    const tasks = (slot.tasks || []).filter(t => keep(t, slot.date, slot.shift))
    for (const t of slot.tasks || []) {
      if (t.type !== 'PRIMARY_CARE') continue
      const patient = patients.get(horseKey(t))
      if (![t, t.horse, patient].some(item => afterVaccination(item, slot.date))) continue
      if (tasks.some(other => vaccineTask(other) && horseKey(other) === horseKey(t))) continue
      tasks.push({ type: 'POST_VACCINATION', horse: t.horse || patient, horseId: t.horseId, horseName: t.horseName })
    }
    return { ...slot, tasks }
  })
  const outstanding = pending.filter(t => monitoring(t.type) || keep(t, taskDay(t), t.shift))
  for (const item of data.dailyChecks || []) {
    const date = taskDay(item)
    if (item.shifts?.length) {
      for (const slot of item.shifts) {
        addCheck({ ...item, ...slot, stage: slot.template?.stage }, date, slot.template?.shift ?? slot.shift)
      }
    } else addCheck(item, date, item.shift ?? item.shiftType ?? assigned.get(horseKey(item) + '/' + date))
  }
  const { schedule, displaced } = splitDuty(filtered)
  return { slots: schedule, pending: [...outstanding, ...displaced], checks: [...checks.values()], followUps, attention: data.attention || [] }
}

export function splitDuty(slots) {
  const displaced = []
  const schedule = slots.map(slot => {
    if (!slot.emergencyOnly && new Date(slot.date).getUTCDay() !== 0) return slot
    const tasks = (slot.tasks || []).filter(task => {
      if (['ALERT_DUTY', 'INCIDENT'].includes(task.type)) return true
      displaced.push({ ...task, date: slot.date, reason: 'Ca chỉ nhận cấp cứu' })
      return false
    })
    return { ...slot, tasks }
  })
  return { schedule, displaced }
}

export function destination(t, vet, date, today) {
  const id = readMedicalId(t.sourceId)
  const horse = readMedicalId(t.horse?.id ?? t.horseId)
  if (!vet) {
    if (t.type === 'OBSERVATION') {
      if (date === today && horse && ['PENDING', 'DONE'].includes(t.status)) return '/groom/horses?horseId=' + horse
      return
    }
    if (!id || projected(t)) return
    if (t.type === 'TRAINING') return '/groom/training?sessionId=' + id
    if (date === today && t.status === 'PENDING') return '/groom/daily?taskId=' + id
    return
  }
  switch (t.type) {
    case 'CHECK': return horse && '/medical/health?horseId=' + horse + (date ? '&checkDate=' + encodeURIComponent(date) : '') + '#monitoring'
    case 'WAITING_UNLOCK':
    case 'REVIEW_REQUIRED':
    case 'OVERDUE':
    case 'FOLLOW_UP': return horse && '/medical/health?horseId=' + horse + '#monitoring'
    case 'ALERT_DUTY': return '/medical/incidents'
    case 'INCIDENT': return id && '/medical/incidents?incidentId=' + id
    case 'ADMISSION_DUTY': return '/medical/admissions'
    case 'ADMISSION': return id && '/vet/admission-exams/' + id
    case 'ROUND': return '/medical/health?' + new URLSearchParams({ routineDate: date, areaId: t.areaId ?? t.area?.id ?? '' })
    case 'VACCINATION':
    case 'DEWORMING':
    case 'FARRIER': return id && '/medical/care?careId=' + id
    default: return horse && '/medical/health?horseId=' + horse
  }
}

export function groomGroups(tasks) {
  const groups = [[], [], [], []]
  for (const t of [...tasks].sort((a,b) => (a.time || '').localeCompare(b.time || ''))) {
    const hour = Number(t.time?.split(':')[0])
    groups[!t.time ? 3 : hour < 12 ? 0 : hour < 17 ? 1 : 2].push(t)
  }
  return groups
}
