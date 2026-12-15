// Gói dịch vụ và phí gói tháng (thanh toán QR PayOS). Giá ở đây chỉ để hiển thị; số tiền thật do backend tính.
export const servicePackages = {
  BASIC: {
    label: 'Gói cơ bản',
    price: 60000,
    summary: 'Ô chuồng, chăm sóc hằng ngày, huấn luyện tối đa 3 buổi mỗi tuần. Không đăng ký đua.',
  },
  ADVANCED: {
    label: 'Gói nâng cao',
    price: 100000,
    summary: 'Ô chuồng, chăm sóc hằng ngày, huấn luyện đầy đủ theo giáo án và được đăng ký đua.',
  },
}

export function packageCode(value) {
  return Object.hasOwn(servicePackages, value) ? value : 'BASIC'
}

export function packageLabel(value) {
  return servicePackages[value]?.label ?? 'Chưa chọn gói'
}

/** Đọc tham số PayOS gắn vào trang quay về: ?payment=success|cancel&orderCode=...&status=PAID */
export function paymentReturn(search) {
  const query = new URLSearchParams(search)
  const payment = query.get('payment')
  const raw = query.get('orderCode')
  const orderCode = /^[1-9]\d{0,15}$/.test(raw ?? '') && Number.isSafeInteger(Number(raw)) ? raw : null
  const cancelled = payment === 'cancel' || query.get('cancel') === 'true' || query.get('status') === 'CANCELLED'
  if (!payment && !orderCode) return null
  return { result: cancelled ? 'cancel' : 'success', orderCode }
}

export function feeState(fee) {
  if (fee.paid) return 'PAID'
  return fee.pendingOrderCode ? 'PENDING' : 'UNPAID'
}

export function feeSummary(fees = []) {
  return fees.reduce((sum, fee) => {
    const key = fee.paid ? 'paid' : 'unpaid'
    sum[key] += Number(fee.amount) || 0
    sum[key + 'Count'] += 1
    return sum
  }, { paid: 0, unpaid: 0, paidCount: 0, unpaidCount: 0 })
}

export function previousMonth(today) {
  const [year, month] = today.slice(0, 7).split('-').map(Number)
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`
}

export function chargeMonthPath(month, today) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? '') || month > today.slice(0, 7)) {
    throw new Error('Chọn một tháng hợp lệ từ tháng hiện tại trở về trước.')
  }
  return 'package-fees/charge?month=' + month
}

export function changePackageRequest(fields, current) {
  const servicePackage = fields.get('servicePackage')
  if (!Object.hasOwn(servicePackages, servicePackage)) throw new Error('Chọn gói dịch vụ.')
  if (servicePackage === current) throw new Error('Ngựa đang dùng gói này rồi.')
  return { servicePackage }
}
