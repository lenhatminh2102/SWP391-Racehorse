import { careSummary, filterTasks } from './workflowRules.js'

export const mealSlots = [['MORNING', 'Bữa sáng'], ['NOON', 'Bữa trưa'], ['EVENING', 'Bữa tối']]

export function dailyCare(tasks, horses, trainerId, { club, horse, employee, status }) {
  const roster = new Map(horses.map(h => [String(h.id), h]))
  const assigned = horses.filter(h => trainerId != null && String(h.trainerId) === String(trainerId))
  const mine = new Set(assigned.map(h => String(h.id)))
  const scope = club ? tasks : tasks.filter(t => mine.has(String(t.horseId)))
  const choices = new Map(scope.map(t => [t.horseId, t.horseName + ' · ' + t.horseCode]))
  const staff = new Map(scope.filter(t => t.groomId != null).map(t => [t.groomId, t.groomName]))
  const selected = filterTasks(scope, '', horse, employee)
  // Một bữa có thể có nhiều bản ghi. Chỉ tính hoàn thành khi tất cả đã được xác nhận.
  const meals = new Map()
  const other = []
  let repeated = 0
  for (const task of selected) {
    if (task.taskType !== 'FEEDING') {
      other.push(task)
      continue
    }
    const key = [task.horseId, task.taskDate, task.meal ?? task.id].join('/')
    if (meals.has(key)) repeated++
    meals.set(key, meals.get(key) !== false && task.status === 'DONE')
  }
  const feeding = { done: [...meals.values()].filter(Boolean).length, total: meals.size, repeated }
  const visible = filterTasks(selected, status, '', '')
  const groups = new Map()
  for (const task of visible) {
    const id = String(task.horseId)
    if (!groups.has(id)) groups.set(id, {
      id, name: task.horseName, code: task.horseCode, stall: task.stallCode,
      photoUrl: roster.get(id)?.photoUrl, servicePackage: roster.get(id)?.servicePackage,
      tasks: [], slots: { MORNING: [], NOON: [], EVENING: [], other: [] },
    })
    const group = groups.get(id)
    group.tasks.push(task)
    const slot = task.taskType === 'FEEDING' && mealSlots.some(([key]) => key === task.meal) ? task.meal : 'other'
    group.slots[slot].push(task)
  }
  const rows = [...groups.values()]
  for (const row of rows) row.tasks.sort((a, b) => (a.dueTime || '24').localeCompare(b.dueTime || '24'))
  rows.sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  return { rows, choices, staff, assigned, counts: careSummary(selected), feeding, other: careSummary(other) }
}
