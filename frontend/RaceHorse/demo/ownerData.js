import { demoHorses } from './demoHorses.js'

export const OWNER_HORSES_STORAGE_KEY = 'racehorse.owner.horses'

export function getOwnerToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
}

export function calculateHorseAge(dateOfBirth, asOf = getOwnerToday()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth || '')) return null
  const birthDate = new Date(`${dateOfBirth}T00:00:00Z`)
  if (!Number.isFinite(birthDate.getTime()) || birthDate.toISOString().slice(0, 10) !== dateOfBirth || dateOfBirth > asOf) return null

  const years = Number(asOf.slice(0, 4)) - Number(dateOfBirth.slice(0, 4))
  return years - (asOf.slice(5) < dateOfBirth.slice(5) ? 1 : 0)
}

export const ownerSessions = [
  { day: '03', month: 'THG 12', time: '06:30', title: 'Chạy bền nhẹ', horse: 'Ánh Dương', detail: '2.400 m · Sân cỏ', type: 'Huấn luyện' },
  { day: '03', month: 'THG 12', time: '08:00', title: 'Kiểm tra hồi phục', horse: 'Mây Trắng', detail: 'Bác sĩ thú y · Khu chăm sóc', type: 'Chăm sóc' },
  { day: '04', month: 'THG 12', time: '07:00', title: 'Tập tăng tốc', horse: 'Phi Vân', detail: '1.200 m · Sân đất', type: 'Huấn luyện' },
  { day: '05', month: 'THG 12', time: '09:00', title: 'Kiểm tra thể trạng', horse: 'Ánh Dương', detail: 'Đội ngũ chăm sóc · Khu chuồng', type: 'Chăm sóc' },
  { day: '06', month: 'THG 12', time: '06:45', title: 'Chạy phục hồi', horse: 'Mây Trắng', detail: '1.000 m · Sân cỏ', type: 'Huấn luyện' },
]

export const ownerNotes = [
  { id: 'note-1', initials: 'HT', name: 'Huấn luyện viên Trưởng', role: 'Huấn luyện', time: 'Hôm nay, 09:15', horse: 'Ánh Dương', text: 'Ánh Dương hoàn thành tốt bài chạy bền. Nhịp tim hồi phục nhanh sau buổi tập.' },
  { id: 'note-2', initials: 'BS', name: 'Bác sĩ thú y', role: 'Thú y', time: 'Hôm qua, 16:40', horse: 'Mây Trắng', text: 'Mây Trắng đang hồi phục tích cực. Tiếp tục theo dõi và tập nhẹ theo lịch.' },
  { id: 'note-3', initials: 'HT', name: 'Huấn luyện viên Trưởng', role: 'Huấn luyện', time: '01/12/2026, 08:20', horse: 'Phi Vân', text: 'Phi Vân giữ nhịp tốt trong bài tập tăng tốc. Có thể tiếp tục theo giáo án hiện tại.' },
]

export function getOwnerHorses() {
  let horses = demoHorses
  try {
    const stored = window.localStorage.getItem(OWNER_HORSES_STORAGE_KEY)
    const parsed = JSON.parse(stored)
    if (Array.isArray(parsed)) {
      horses = parsed
      const newDemo = demoHorses.at(-1)
      const hasExistingDemo = horses.some((horse) => demoHorses.slice(0, -1).some((demo) => demo.id === horse.id))
      const hasNewDemo = horses.some((horse) => horse.demoKey === newDemo.demoKey
        || (horse.id === newDemo.id && horse.name === newDemo.name && horse.change === newDemo.change))
      if (hasExistingDemo && !hasNewDemo) {
        const id = horses.some((horse) => horse.id === newDemo.id) ? createOwnerHorseId(horses) : newDemo.id
        horses = [...horses, { ...newDemo, id }]
      }
    }
  } catch {
    // Use the demo records if browser storage is unavailable.
  }

  return horses.map((horse) => {
    const age = calculateHorseAge(horse.dateOfBirth)
    return { ...horse, age: age === null ? horse.age || 'Chưa cập nhật' : `${age} tuổi` }
  })
}

export function saveOwnerHorses(horses) {
  try {
    window.localStorage.setItem(OWNER_HORSES_STORAGE_KEY, JSON.stringify(horses))
    return true
  } catch {
    return false
  }
}

export function createOwnerHorseId(horses) {
  const highestNumber = horses.reduce((highest, horse) => {
    const number = Number(horse.id?.replace(/^RH-/, ''))
    return Number.isFinite(number) ? Math.max(highest, number) : highest
  }, 0)

  return `RH-${String(highestNumber + 1).padStart(3, '0')}`
}
