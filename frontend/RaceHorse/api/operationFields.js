export const departureTypes = [
  ['RETIRED', 'Nghỉ thi đấu'], ['SOLD', 'Đã bán'], ['WITHDRAWN', 'Chủ ngựa rút về'], ['DECEASED', 'Đã chết'],
]

export function departureRequest(horse, fields, today) {
  const type = fields.get('type')
  const departureDate = fields.get('departureDate')
  if (horse.lifeStatus !== 'ACTIVE') throw new Error('Ngựa không còn hoạt động tại trung tâm.')
  if (!departureTypes.some(([code]) => code === type)) throw new Error('Chọn lý do rời trung tâm.')
  if (!departureDate || departureDate > today || (horse.admittedAt && departureDate < horse.admittedAt)) {
    throw new Error('Chọn ngày rời từ ngày nhập chuồng đến hôm nay.')
  }
  if (!fields.has('confirmed')) throw new Error('Bạn cần xác nhận trước khi ghi nhận ngựa rời trung tâm.')
  return { type, departureDate, note: fields.get('note')?.trim() || null }
}

export function sharedUseRequest(stock, fields) {
  const raw = fields.get('quantity')?.trim()
  const quantity = Number(raw)
  if (!/^(?:\d{1,8}(?:\.\d{1,2})?|\.\d{1,2})$/.test(raw)) throw new Error('Số lượng dùng chung chỉ nhận tối đa 2 chữ số thập phân.')
  if (stock.category !== 'TOOL' || !Number.isFinite(quantity) || quantity <= 0 || quantity > stock.quantity) {
    throw new Error('Chọn dụng cụ và nhập số lượng lớn hơn 0, không vượt quá tồn kho của khu.')
  }
  return { supplyId: stock.supplyId, areaId: stock.areaId, quantity, note: fields.get('note')?.trim() || null }
}

export function stockCountRequest(fields) {
  const counted = fields.getAll('quantity')
  const reasons = fields.getAll('reason')
  const items = fields.getAll('supplyId').map((id, i) => ({
    supplyId: Number(id), countedQuantity: Number(counted[i]), reason: reasons[i]?.trim() || null,
  }))
  if (!items.length || new Set(items.map(item => item.supplyId)).size !== items.length) {
    throw new Error('Mỗi vật tư chỉ được kiểm đếm một lần trong phiếu.')
  }
  return { areaId: Number(fields.get('areaId')), note: fields.get('note')?.trim() || null, items }
}

export function allocationPath(month, today) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > today.slice(0, 7)) {
    throw new Error('Chọn một tháng hợp lệ từ tháng hiện tại trở về trước.')
  }
  return 'supplies/shared-usage/allocate?month=' + month
}

export function careConfirmation(task, fields) {
  return {
    abnormal: fields.has('abnormal'),
    note: fields.get('note')?.trim() || null,
    varianceReason: fields.get('varianceReason')?.trim() || null,
    items: task.items.map(({ supplyId }) => ({
      supplyId, actualQuantity: Number(fields.get('quantity-' + supplyId)),
    })),
  }
}

export function dietRequest(form) {
  const supplies = form.getAll('supplyId')
  const amounts = form.getAll('quantity')
  const items = form.getAll('meal').map((meal, i) => ({
    meal, supplyId: Number(supplies[i]), quantity: Number(amounts[i]),
  }))
  if (!items.length || new Set(items.map(item => item.meal + ':' + item.supplyId)).size !== items.length) {
    throw new Error('Mỗi loại thức ăn chỉ được chọn một lần trong một bữa.')
  }
  return { horseId: Number(form.get('horseId')), items }
}

export function raceResult(fields) {
  const notFinished = fields.has('notFinished')
  return {
    notFinished,
    finishPosition: notFinished ? null : Number(fields.get('finishPosition')),
    finishTime: notFinished ? null : fields.get('finishTime')?.trim() || null,
    prizeAmount: Number(fields.get('prizeAmount')),
  }
}
