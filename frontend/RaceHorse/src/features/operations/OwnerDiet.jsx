import { useState } from 'react'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { readCareLog } from '../../../client-api/operationsService.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { DataTable, Field, Filters, Notice } from './Controls.jsx'
import { dateLabel } from './resources.js'
import { dietPeriod, dietReport, mealState } from './workflowRules.js'

const views = [['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng']]
const meals = [['MORNING', 'Bữa sáng'], ['NOON', 'Bữa trưa'], ['EVENING', 'Bữa tối']]
const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' })

const dayLabel = date => weekday.format(new Date(date + 'T00:00:00Z')) + ', ' + dateLabel(date)
const amount = value => Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 3 })

function periodLabel(view, { from, to }) {
  if (view === 'day') return dayLabel(from)
  if (view === 'month') return 'Tháng ' + from.slice(5, 7) + '/' + from.slice(0, 4)
  return dateLabel(from) + ' – ' + dateLabel(to)
}

function Foods({ items }) {
  return items.map(item => <p key={item.supplyId}>{item.supplyName} · {item.actualQuantity == null
    ? <>Dự kiến {amount(item.plannedQuantity)} {item.unit}</>
    : <>Thực tế <strong>{amount(item.actualQuantity)} {item.unit}</strong> / dự kiến {amount(item.plannedQuantity)} {item.unit}</>}</p>)
}

function Meal({ task, title }) {
  const state = mealState(task)
  return <article>
    <div>
      <h3>{title}{task.dueTime && ' · ' + task.dueTime.slice(0, 5)}</h3>
      <small className={state.attention ? 'op-warning' : ''}>{state.label}{task.groomName && ' · ' + task.groomName}</small>
      <Foods items={task.items} />
      {task.varianceReason && <p>Lý do chênh lệch · {task.varianceReason}</p>}
      {task.groomNote && <p>Ghi chú · {task.groomNote}</p>}
    </div>
  </article>
}

function MealCell({ task }) {
  if (!task) return '—'
  const state = mealState(task)
  return <span className={state.attention ? 'op-warning' : ''}>{state.label}</span>
}

function Totals({ report }) {
  return <>
    <p>Đã cho ăn <strong>{report.done}/{report.feedings.length} bữa</strong>{report.missed > 0 && <> · <span className="op-warning">Bỏ lỡ {report.missed} bữa</span></>}</p>
    {report.foods.length > 0 && <DataTable title="Lượng thức ăn" note="Chỉ tính các bữa đã tới giờ" rows={report.foods} columns={[
      ['Thức ăn', f => f.name],
      ['Dự kiến', f => amount(f.planned) + ' ' + f.unit, { number: true }],
      ['Thực tế', f => amount(f.actual) + ' ' + f.unit, { number: true }],
    ]} />}
  </>
}

/** What the horse was planned to eat and what it ate, by day, week or month. */
export default function OwnerDiet({ token, horse }) {
  const today = getOwnerToday()
  const [view, setView] = useState('day')
  const [day, setDay] = useState(today)
  const period = dietPeriod(view, day)
  const log = useApiQuery(readCareLog, token, { id: 'horses/' + horse + '/care-log?from=' + period.from + '&to=' + period.to })
  const report = log.data && dietReport(log.data)
  const current = today >= period.from && today <= period.to
  return <>
    <h2>Bữa ăn của ngựa</h2>
    <div className="op-tools">
      <Filters label="Xem theo" items={views} value={view} onChange={setView} />
      <Field label={view === 'day' ? 'Ngày' : view === 'week' ? 'Tuần có ngày' : 'Tháng có ngày'} type="date" max={today} value={day}
        onChange={e => { if (e.target.value && e.target.value <= today) setDay(e.target.value) }} />
      <button type="button" onClick={() => setDay(period.previous)}>Trước</button>
      <button type="button" disabled={period.next > today} onClick={() => setDay(period.next)}>Sau</button>
      {!current && <button type="button" onClick={() => setDay(today)}>Về hôm nay</button>}
    </div>
    <h3>{periodLabel(view, period)}</h3>
    <Notice query={log} empty={report && !report.feedings.length && 'Chưa có bữa ăn nào được ghi nhận trong khoảng này.'} />
    {report?.feedings.length > 0 && (view === 'day'
      ? <div className="op-list">{meals.filter(([meal]) => report.days[0].meals[meal]).map(([meal, name]) =>
        <Meal key={meal} task={report.days[0].meals[meal]} title={name} />)}</div>
      : <>
        <Totals report={report} />
        {view === 'week' && <DataTable title="Từng ngày" rows={report.days} rowKey={d => d.date}
          attention={d => Object.values(d.meals).some(t => mealState(t).attention)}
          columns={[['Ngày', d => dayLabel(d.date)], ...meals.map(([meal, name]) => [name, d => <MealCell task={d.meals[meal]} />])]} />}
        {report.attention.length > 0
          ? <><h3>Bữa cần chú ý</h3><div className="op-list">{report.attention.map(t =>
            <Meal key={t.id} task={t} title={dateLabel(t.taskDate) + ' · ' + t.mealName} />)}</div></>
          : <p className="op-muted">Không có bữa nào bị lỡ hoặc lệch khẩu phần.</p>}
      </>)}
    {report?.others.length > 0 && <details>
      <summary>Dọn chuồng, cho thuốc và việc khác ({report.others.length})</summary>
      <div className="op-list">{report.others.map(t => <article key={t.id}><div>
        <h3>{dateLabel(t.taskDate)} · {t.taskTypeName}</h3>
        <small>{t.groomName || 'Chưa giao'} · {t.statusName}{t.doneAt && ' · Xác nhận ' + dateLabel(t.doneAt)}</small>
        <Foods items={t.items} />
        {t.varianceReason && <p>Lý do chênh lệch · {t.varianceReason}</p>}
        {t.groomNote && <p>Ghi chú · {t.groomNote}</p>}
      </div></article>)}</div>
    </details>}
  </>
}
