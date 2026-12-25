const mealOrder = ['MORNING', 'NOON', 'EVENING']

export function orderByMeal(items) {
  return [...items].sort((a, b) => mealOrder.indexOf(a.meal) - mealOrder.indexOf(b.meal))
}

export function careSummary(tasks) {
  const stats = { total: tasks.length, done: 0, pending: 0, overdue: 0, missed: 0 }
  for (const task of tasks) {
    if (task.status === 'DONE') stats.done++
    if (task.status === 'MISSED') stats.missed++
    if (task.status === 'PENDING') {
      stats.pending++
      if (task.overdue) stats.overdue++
    }
  }
  return stats
}

export function filterTasks(tasks, status, horse, groom) {
  return tasks.filter(t => (!horse || String(t.horseId) === horse)
    && (!groom || (groom === 'unassigned' ? t.groomId == null : String(t.groomId) === groom))
    && (!status || (status === 'OVERDUE' ? t.status === 'PENDING' && t.overdue : t.status === status)))
}

export const supplyCategories = [['FEED', 'Thức ăn'], ['SUPPLEMENT', 'Thực phẩm bổ sung'], ['MEDICINE', 'Thuốc'], ['TOOL', 'Dụng cụ']]

/** What a diet can contain, grouped for a select: main feed, then supplements. */
export function dietChoices(supplies) {
  return supplyCategories.slice(0, 2).map(([category, name]) => [name, supplies.filter(s => s.category === category)
    .map(s => [s.id, s.name + ' (' + s.unit + ')'])]).filter(([, items]) => items.length)
}

const needsAttention = stock => stock.low || stock.mismatch

/** One area at a time ('attention' and 'all' span every area); a search always covers every area. */
export function stockView(stocks, view, search = '') {
  const areas = [...new Map(stocks.map(s => [String(s.areaId), s.areaName]))]
    .sort((a, b) => a[1].localeCompare(b[1], 'vi', { numeric: true }))
    .map(([id, name]) => ({ id, name, attention: stocks.filter(s => String(s.areaId) === id && needsAttention(s)).length }))
  const selected = view === 'all' || view === 'attention' || areas.some(a => a.id === view) ? view : areas[0]?.id
  const text = search.trim().toLowerCase()
  const rows = stocks.filter(s => text
    ? [s.areaName, s.supplyCode, s.supplyName].join(' ').toLowerCase().includes(text)
    : selected === 'all' || (selected === 'attention' ? needsAttention(s) : String(s.areaId) === selected))
    .sort((a, b) => a.supplyName.localeCompare(b.supplyName, 'vi') || a.areaName.localeCompare(b.areaName, 'vi', { numeric: true }))
  return { areas, selected, rows, attention: stocks.filter(needsAttention).length,
    showArea: Boolean(text) || selected === 'all' || selected === 'attention' }
}

function withParams(path, params) {
  const search = new URLSearchParams()
  for (const [name, value] of Object.entries(params)) {
    if (value != null && value !== '') search.set(name, value)
  }
  return path + '?' + search
}

export function horseCostPath(role, horse, date) {
  if (!horse || !['CLUB_MANAGER', 'HORSE_OWNER'].includes(role)) return null
  const prefix = role === 'CLUB_MANAGER' ? '/manager' : '/owner'
  return withParams(prefix + '/finance', { horse, month: date?.slice(0, 7) })
}

export function careLogPath(horse, page, from, to) {
  if (!horse || (from && to && from > to)) return null
  return withParams('horses/' + horse + '/care-log', { page, from, to })
}

function shiftDay(day, amount) {
  const date = new Date(day + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

/** The day, Monday-first week or calendar month around a date, with the dates that open the periods beside it. */
export function dietPeriod(view, day) {
  if (view === 'day') return { from: day, to: day, previous: shiftDay(day, -1), next: shiftDay(day, 1) }
  if (view === 'week') {
    const from = shiftDay(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7))
    return { from, to: shiftDay(from, 6), previous: shiftDay(from, -7), next: shiftDay(from, 7) }
  }
  const from = day.slice(0, 8) + '01'
  const next = shiftDay(from, 31).slice(0, 8) + '01'
  return { from, to: shiftDay(next, -1), previous: shiftDay(from, -1).slice(0, 8) + '01', next }
}

/** Only a completed task confirms feeding. Timetable entries omit quantities. */
export function mealState(task) {
  if (task.status === 'MISSED') return { tone: 'missed', label: 'Bỏ lỡ bữa', attention: true }
  if (task.status === 'PENDING') return task.overdue
    ? { tone: 'late', label: 'Quá giờ · Chưa xác nhận', attention: true }
    : { tone: 'pending', label: 'Chưa cho ăn' }
  if (task.status !== 'DONE') return { tone: 'neutral', label: task.statusName || 'Chưa xác nhận' }
  const differs = task.items?.some(i => i.actualQuantity != null && Number(i.actualQuantity) !== Number(i.plannedQuantity))
  return differs
    ? { tone: 'variance', label: 'Đã cho ăn · Lệch khẩu phần', attention: true }
    : { tone: 'done', label: 'Đã cho ăn' }
}

/** Feedings grouped by date (newest first), and planned against eaten for the feedings already due. */
export function dietReport(tasks) {
  const feedings = tasks.filter(t => t.taskType === 'FEEDING')
  const days = new Map()
  const foods = new Map()
  const round = value => Math.round(value * 1000) / 1000
  for (const task of feedings) {
    days.set(task.taskDate, { ...days.get(task.taskDate), [task.meal]: task })
    if (task.status === 'PENDING' && !task.overdue) continue
    for (const item of task.items) {
      const food = foods.get(item.supplyId) ?? { id: item.supplyId, name: item.supplyName, unit: item.unit, planned: 0, actual: 0 }
      food.planned = round(food.planned + Number(item.plannedQuantity))
      food.actual = round(food.actual + Number(item.actualQuantity ?? 0))
      foods.set(item.supplyId, food)
    }
  }
  return {
    feedings,
    days: [...days].map(([date, meals]) => ({ date, meals })).sort((a, b) => b.date.localeCompare(a.date)),
    foods: [...foods.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    done: feedings.filter(t => t.status === 'DONE').length,
    missed: feedings.filter(t => t.status === 'MISSED').length,
    attention: feedings.filter(t => mealState(t).attention),
    others: tasks.filter(t => t.taskType !== 'FEEDING'),
  }
}

export function raceListPath(page, includePast, from, to) {
  if (from && to && from > to) return null
  return withParams('races', { includePast, page, from, to })
}

export function entryListPath(page, raceId, horseId, status) {
  return withParams('race-entries', { page, raceId, horseId, status })
}

// Spring LocalDateTime has no timezone. The club uses Vietnam time.
export function isUpcoming(value, now = Date.now()) {
  if (!value) return false
  return Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(value) ? value : value + '+07:00') > now
}

export function canDecide(entry, now = Date.now()) {
  return entry.status === 'WAITING_OWNER' && isUpcoming(entry.approveBy, now) && isUpcoming(entry.raceDate, now)
}
