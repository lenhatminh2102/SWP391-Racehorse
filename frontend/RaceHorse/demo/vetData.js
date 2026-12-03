import { getOwnerHorses, getOwnerToday } from './ownerData.js'

export const vetStorageKey = 'racehorse.veterinarian.data.v1'

export const healthStatuses = {
  ready: 'Đủ điều kiện',
  watch: 'Cần theo dõi',
  injured: 'Chấn thương',
}

export const careTypes = {
  vaccine: 'Tiêm phòng',
  deworm: 'Tẩy giun',
  farrier: 'Kiểm tra móng',
}

const clubHorses = [
  {
    id: 'RH-001', name: 'Thần Tốc', stall: 'A01', stable: 'Khu A', status: 'ready',
    breed: 'Thoroughbred', dateOfBirth: '2021-04-09', gender: 'Ngựa đực', color: 'Nâu', height: 166, weight: 502,
  },
  {
    id: 'RH-003', name: 'Bạch Tuyết', stall: 'A03', stable: 'Khu A', status: 'watch',
    breed: 'Arabian', dateOfBirth: '2022-02-16', gender: 'Ngựa cái', color: 'Xám sáng', height: 151, weight: 441,
  },
  {
    id: 'RH-004', name: 'Sơn Lâm', stall: 'A04', stable: 'Khu A', status: 'ready',
    breed: 'Thoroughbred', dateOfBirth: '2021-10-22', gender: 'Ngựa đực', color: 'Nâu hạt dẻ', height: 164, weight: 492,
  },
  {
    id: 'RH-005', name: 'Bão Đêm', stall: 'A05', stable: 'Khu A', status: 'injured',
    breed: 'Thoroughbred', dateOfBirth: '2020-11-06', gender: 'Ngựa đực', color: 'Đen', height: 167, weight: 513,
  },
  {
    id: 'RH-013', name: 'Gió Bắc', stall: 'A02', stable: 'Khu A', status: 'watch',
    breed: 'Quarter Horse', dateOfBirth: '2022-08-12', gender: 'Ngựa cái', color: 'Nâu sẫm', height: 154, weight: 480,
  },
]

const ownerStalls = {
  'RH-017': { stall: 'A06', stable: 'Khu A' },
  'RH-024': { stall: 'B02', stable: 'Khu B' },
  'RH-031': { stall: 'B03', stable: 'Khu B' },
  'RH-042': { stall: 'B04', stable: 'Khu B' },
}

const registeredStables = [...new Set([...clubHorses, ...Object.values(ownerStalls)].map((horse) => horse.stable))]
const defaultReminders = { enabled: true, leadDays: '7,1', repeatOverdue: true }

export function addVetDays(date, days) {
  const result = new Date(`${date}T00:00:00Z`)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

export function formatVetDate(date) {
  return date ? date.split('-').reverse().join('/') : '—'
}

export function isVetDate(value) {
  const time = Date.parse(value)
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
}

export function canSaveVetDate(date, today, originalDate) {
  return isVetDate(date) && (date >= today || date === originalDate)
}

function seedVetData(today) {
  const care = [
    { horseId: 'RH-003', type: 'deworm', offset: -2 },
    { horseId: 'RH-001', type: 'vaccine', offset: 0 },
    { horseId: 'RH-017', type: 'deworm', offset: 0 },
    { horseId: 'RH-005', type: 'farrier', offset: 1 },
    { horseId: 'RH-004', type: 'deworm', offset: 3 },
    { horseId: 'RH-024', type: 'vaccine', offset: 5 },
  ].map(({ horseId, type, offset }, index) => ({
    id: `care-${index + 1}`, horseId, type, dueDate: addVetDays(today, offset),
  }))

  return {
    care,
    horseProfiles: {},
    statuses: {},
    reminders: { ...defaultReminders },
    readNotices: {},
    exams: [{
      id: 'exam-1', horseId: 'RH-005', date: addVetDays(today, -2),
      diagnosis: 'Có dấu hiệu đau ở chân trước bên trái.',
      treatment: 'Đang theo dõi khả năng chịu lực và diễn biến phục hồi.',
      status: 'injured',
    }],
    prescriptions: [],
    injuries: [{
      id: 'injury-1', horseId: 'RH-005', date: addVetDays(today, -2),
      region: 'left-front', notes: 'Ghi nhận đau khi kiểm tra chân trước trái.',
    }],
    locks: [{
      id: 'lock-1', horseId: 'RH-005', lockedOn: addVetDays(today, -2),
    }],
  }
}

export function getVetData(today = getOwnerToday(), initialize = false) {
  try {
    const stored = JSON.parse(window.localStorage.getItem(vetStorageKey) || 'null')
    if (Array.isArray(stored?.care) || Array.isArray(stored?.locks)) {
      return {
        ...stored,
        care: Array.isArray(stored.care) ? stored.care : [],
        locks: Array.isArray(stored.locks) ? stored.locks : [],
        exams: Array.isArray(stored.exams) ? stored.exams : [],
        prescriptions: Array.isArray(stored.prescriptions) ? stored.prescriptions : [],
        injuries: Array.isArray(stored.injuries) ? stored.injuries : [],
        horseProfiles: stored.horseProfiles ?? {},
        statuses: Object.fromEntries(Object.entries(stored.statuses ?? {}).map(([id, status]) => [
          id, status === 'quarantine' ? 'watch' : status,
        ])),
        readNotices: stored.readNotices ?? {},
        reminders: { ...defaultReminders, ...stored.reminders },
      }
    }
  } catch {
    // Demo records are available even when browser storage is blocked.
  }

  const demo = seedVetData(today)
  if (initialize) saveVetData(demo)
  return demo
}

export function saveVetData(data) {
  try {
    window.localStorage.setItem(vetStorageKey, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

export function getVetHorses(data = getVetData()) {
  const ownerHorses = getOwnerHorses().map(({ id, name, tone, breed, dateOfBirth, age, gender, color, height, weight, photo }) => ({
    id,
    name,
    breed,
    dateOfBirth,
    age,
    gender,
    color,
    height,
    weight,
    photo,
    ...(ownerStalls[id] || { stall: '', stable: 'Chưa xếp chuồng' }),
    status: tone === 'ready' ? 'ready' : 'watch',
  }))

  const horses = new Map([...clubHorses, ...ownerHorses].map((horse) => [horse.id, horse]))
  for (const [id, profile] of Object.entries(data.horseProfiles ?? {})) {
    if (profile === null) {
      horses.delete(id)
      continue
    }
    const horse = horses.get(id)
    const isFormerDemoStall = id === 'RH-013' && profile.stable === 'Khu cách ly' && profile.stall === 'Q01'
    const location = isFormerDemoStall ? { stable: horse.stable, stall: horse.stall } : {}
    horses.set(id, { ...horse, ...profile, ...location, id })
  }

  return [...horses.values()].map((horse) => ({
    ...horse,
    status: data.statuses[horse.id] || horse.status || 'watch',
  }))
}

export function getVetStableOptions(horses) {
  const assignedStables = horses.map((horse) => horse.stable).filter((stable) => stable && stable !== 'Chưa xếp chuồng')
  return [...new Set([...registeredStables, ...assignedStables])]
}

export function setVetHorse(data, { id, name, stall, stable, status }) {
  if (!id) return data
  const horses = getVetHorses(data)
  if (!getVetStableOptions(horses).includes(stable)) return data
  if (!horses.some((horse) => horse.id === id)) return data

  return {
    ...data,
    horseProfiles: { ...data.horseProfiles, [id]: { name, stall, stable } },
    statuses: { ...data.statuses, [id]: status },
  }
}

export function removeVetHorse(data, horseId) {
  const hasRecords = [data.care, data.locks, data.exams, data.prescriptions, data.injuries]
    .some((records) => records.some((record) => record.horseId === horseId))
  if (hasRecords) return data
  return { ...data, horseProfiles: { ...data.horseProfiles, [horseId]: null } }
}

export function getCareStatus(task, today) {
  if (task.completedOn) return 'done'
  if (task.dueDate < today) return 'overdue'
  return task.dueDate === today ? 'today' : 'upcoming'
}

export function getVetNotifications(data, today) {
  if (!data.reminders.enabled) return []
  const leadDates = data.reminders.leadDays.split(',').map((days) => addVetDays(today, Number(days)))
  const yesterday = addVetDays(today, -1)

  return data.care.flatMap((task) => {
    const status = getCareStatus(task, today)
    const showOverdue = status === 'overdue' && (data.reminders.repeatOverdue || task.dueDate === yesterday)
    const showUpcoming = status === 'upcoming' && leadDates.includes(task.dueDate)
    if (status !== 'today' && !showOverdue && !showUpcoming) return []

    const key = `${task.id}:${today}`
    return [{ ...task, key, status, read: Boolean(data.readNotices[key]) }]
  }).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

export function isTrainingLocked(horseId, data) {
  return data.locks.some((lock) => lock.horseId === horseId && !lock.releasedOn)
}

export function setTrainingLocked(data, horseId, locked, today) {
  if (isTrainingLocked(horseId, data) === locked) return data
  if (locked) {
    if (!getVetHorses(data).some((horse) => horse.id === horseId)) return data
    const lock = { id: crypto.randomUUID(), horseId, lockedOn: today }
    return { ...data, locks: [lock, ...data.locks] }
  }

  return {
    ...data,
    locks: data.locks.map((lock) => (
      lock.horseId === horseId && !lock.releasedOn ? { ...lock, releasedOn: today } : lock
    )),
  }
}
