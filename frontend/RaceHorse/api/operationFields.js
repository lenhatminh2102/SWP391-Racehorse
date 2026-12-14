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
