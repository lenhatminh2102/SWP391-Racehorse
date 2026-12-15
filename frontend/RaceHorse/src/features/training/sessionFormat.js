export const surfaceLabels = { TURF: 'Cỏ', DIRT: 'Đất', SYNTHETIC: 'Tổng hợp', SAND: 'Cát' }
export const intensityLabels = { LIGHT: 'Nhẹ', MEDIUM: 'Vừa', HEAVY: 'Nặng' }

export const actionLabels = {
  edit: 'Dời hoặc sửa lịch',
  assignGroom: 'Phân công nhân viên chăm ngựa',
  cancel: 'Hủy buổi tập',
  start: 'Bắt đầu buổi tập',
  complete: 'Xác nhận đã tập',
  evaluate: 'Ghi đánh giá',
  vitals: 'Nhập sinh hiệu',
}
export const dateNumber = new Intl.NumberFormat('vi-VN')

export function formatDate(date) {
  return date?.slice(0, 10).split('-').reverse().join('/') || 'Chưa có ngày'
}
