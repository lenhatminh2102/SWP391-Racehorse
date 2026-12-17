// Gói dịch vụ và phí gói tháng (thanh toán QR PayOS). Giá ở đây chỉ là mặc định khi chưa tải được bảng giá
// GET /api/packages; số tiền thật do backend tính.
export const servicePackages = {
  BASIC: {
    label: 'Gói cơ bản',
    price: 12000,
    summary: 'Ô chuồng, chăm sóc hằng ngày, huấn luyện tối đa 3 buổi mỗi tuần cường độ Nhẹ/Vừa, tối đa 1 giải đua mỗi tháng.',
  },
  ADVANCED: {
    label: 'Gói nâng cao',
    price: 20000,
    summary: 'Ô chuồng, chăm sóc hằng ngày, huấn luyện đầy đủ cả cường độ Nặng, đua không giới hạn, video và báo cáo tuần.',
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

/** Phí tháng đầu khi chủ ngựa mua gói cho ngựa vừa được nhận (backend ghi mô tả "… tháng đầu (nhận ngựa …)"). */
export function isFirstMonthFee(fee) {
  return /tháng đầu/i.test(fee?.description ?? '')
}

/** Tổng tiền thu từ ngựa mới mua gói trong danh sách phí của một tháng. */
export function firstMonthSummary(fees = []) {
  return fees.filter(isFirstMonthFee).reduce((sum, fee) => {
    sum.count += 1
    if (fee.paid) {
      sum.paidCount += 1
      sum.paid += Number(fee.amount) || 0
    }
    return sum
  }, { count: 0, paidCount: 0, paid: 0 })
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

/** Gộp bảng giá từ backend vào danh sách gói mặc định: { BASIC: { label, price, features, ... }, ADVANCED: ... }. */
export function catalogPackages(catalog) {
  const result = {}
  for (const [code, item] of Object.entries(servicePackages)) {
    const live = catalog?.packages?.find(p => p.code === code)
    result[code] = live
      ? { ...item, ...live, label: live.label || item.label, price: Number(live.monthlyFee), features: live.features ?? [] }
      : { ...item, features: [item.summary] }
  }
  return result
}

/** Hạn thanh toán của ngựa vừa được nhận: chữ hiển thị và mức cảnh báo. */
export function dueNotice(item) {
  const days = Number(item?.daysLeft)
  if (!Number.isFinite(days)) return { text: '', tone: 'watch' }
  if (days < 0) return { text: 'Đã quá hạn, ngựa sẽ bị hủy khỏi CLB trong lần kiểm tra tới', tone: 'danger' }
  if (days === 0) return { text: 'Hôm nay là hạn cuối', tone: 'danger' }
  return { text: 'Còn ' + days + ' ngày', tone: days <= 1 ? 'danger' : 'watch' }
}

export function firstMonthCheckout(item, code, catalogPrice) {
  const payment = item.payment
  const resumesOrder = code === item.servicePackage && payment?.status === 'PENDING' && Boolean(payment.checkoutUrl)
  return resumesOrder
    ? { checkoutUrl: payment.checkoutUrl, amount: payment.amount ?? item.amount ?? catalogPrice }
    : { checkoutUrl: null, amount: catalogPrice }
}

function whole(fields, name, min, max, label, optional = false) {
  const raw = String(fields.get(name) ?? '').trim()
  if (!raw && optional) return null
  const value = Number(raw)
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(label + ' phải là số nguyên từ ' + min.toLocaleString('vi-VN') + ' đến ' + max.toLocaleString('vi-VN') + '.')
  }
  return value
}

/** Dữ liệu gửi PUT /api/packages/settings từ form của Manager. */
export function settingsRequest(fields) {
  const basicMonthlyFee = whole(fields, 'basicMonthlyFee', 2000, 1_000_000_000, 'Giá Gói cơ bản')
  const advancedMonthlyFee = whole(fields, 'advancedMonthlyFee', 2000, 1_000_000_000, 'Giá Gói nâng cao')
  if (advancedMonthlyFee <= basicMonthlyFee) throw new Error('Giá Gói nâng cao phải cao hơn Gói cơ bản.')
  return {
    basicMonthlyFee,
    advancedMonthlyFee,
    basicMaxSessionsPerWeek: whole(fields, 'basicMaxSessionsPerWeek', 1, 14, 'Số buổi tập mỗi tuần'),
    paymentDueDays: whole(fields, 'paymentDueDays', 1, 30, 'Số ngày được thanh toán'),
    basicMaxRacesPerMonth: whole(fields, 'basicMaxRacesPerMonth', 1, 31, 'Số giải mỗi tháng', true),
    basicRoutineExamGapDays: whole(fields, 'basicRoutineExamGapDays', 7, 90, 'Số ngày giữa hai lần khám', true),
  }
}
