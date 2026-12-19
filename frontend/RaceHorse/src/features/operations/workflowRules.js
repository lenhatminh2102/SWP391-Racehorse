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

// Only unfinished work from today onward can move. A groom on leave today cannot take today's work.
export function reassignChoices(task, grooms, today) {
  if (task.status !== 'PENDING' || task.taskDate < today) return []
  return grooms.filter(g => g.active && g.groomId !== task.groomId && !(g.onLeave && task.taskDate === today))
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
