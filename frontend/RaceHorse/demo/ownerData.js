export const OWNER_HORSES_STORAGE_KEY = 'racehorse.owner.horses'

const demoHorses = [
  { id: 'RH-024', name: 'Ánh Dương', breed: 'Thoroughbred', age: '5 tuổi', gender: 'Ngựa cái', status: 'Sẵn sàng', tone: 'ready', weight: 512, change: '+2,4 kg', note: 'Thể trạng ổn định' },
  { id: 'RH-017', name: 'Mây Trắng', breed: 'Arabian', age: '4 tuổi', gender: 'Ngựa cái', status: 'Theo dõi', tone: 'watch', weight: 468, change: '+0,8 kg', note: 'Đang hồi phục sau buổi tập' },
  { id: 'RH-031', name: 'Phi Vân', breed: 'Thoroughbred', age: '6 tuổi', gender: 'Ngựa đực', status: 'Sẵn sàng', tone: 'ready', weight: 506, change: '+1,2 kg', note: 'Không có cảnh báo sức khỏe' },
]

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
  try {
    const stored = window.localStorage.getItem(OWNER_HORSES_STORAGE_KEY)
    if (stored === null) return demoHorses.map((horse) => ({ ...horse }))

    const parsed = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed : demoHorses.map((horse) => ({ ...horse }))
  } catch {
    return demoHorses.map((horse) => ({ ...horse }))
  }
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
