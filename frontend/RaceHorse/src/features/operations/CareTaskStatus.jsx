import { mealState } from './workflowRules.js'
import './MealStatus.css'

const marks = { done: '✓', pending: '◷', late: '!', missed: '×', variance: '!', neutral: '–' }

export default function CareTaskStatus({ task }) {
  if (task.taskType !== 'FEEDING') {
    const tone = task.status === 'PENDING' && task.overdue ? 'OVERDUE' : task.status
    return <span className="op-care-status" data-tone={tone}>{tone === 'OVERDUE' ? 'Quá giờ' : task.statusName}</span>
  }
  const { tone, label } = mealState(task)
  return <span className="meal-status" data-meal-state={tone}>
    <span aria-hidden="true">{marks[tone]}</span>{label}
  </span>
}
