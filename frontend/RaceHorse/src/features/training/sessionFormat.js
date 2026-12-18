export const surfaceLabels = { TURF: 'Cỏ', DIRT: 'Đất', SYNTHETIC: 'Tổng hợp', SAND: 'Cát' }
export const intensityLabels = { LIGHT: 'Nhẹ', MEDIUM: 'Vừa', HEAVY: 'Nặng' }

export const vitalsLabels = {
  NOT_REQUIRED: 'Không bắt buộc',
  PENDING: 'Chờ nhập',
  RECORDED: 'Đã ghi nhận',
  OVERDUE: 'Quá hạn',
}

export const actionLabels = {
  edit: 'Dời hoặc sửa lịch',
  requestCancel: 'Báo vấn đề / xin hủy',
  cancel: 'Hủy buổi tập',
  start: 'Bắt đầu buổi tập',
  complete: 'Xác nhận hoàn thành',
  evaluate: 'Ghi đánh giá',
  vitals: 'Nhập sinh hiệu',
}
export const dateNumber = new Intl.NumberFormat('vi-VN')

export function formatDate(date) {
  return date?.slice(0, 10).split('-').reverse().join('/') || 'Chưa có ngày'
}
