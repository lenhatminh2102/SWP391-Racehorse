import { useState } from 'react'
import { readOperations } from '../../../client-api/operationsService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import { useTrainingRefresh } from '../training/useTrainingRefresh.js'
import { dateLabel, useHorses } from './resources.js'
import { Notice, Select } from './Controls.jsx'
import CreateCareTask from './CreateCareTask.jsx'
import { dailyCare, mealSlots } from './trainerCare.js'
import { dietPeriod, mealState } from './workflowRules.js'
import './TrainerCare.css'

const blank = { horse: '', employee: '', status: '' }

function TaskMark({ task }) {
  const feeding = task.taskType === 'FEEDING'
  const variance = feeding && task.status === 'DONE' && mealState(task).attention
  const state = variance ? 'VARIANCE' : task.overdue ? 'OVERDUE' : task.status
  const labels = {
    DONE: feeding ? 'Đã cho ăn' : 'Đã làm', PENDING: feeding ? 'Chưa cho ăn' : 'Chưa làm',
    MISSED: 'Bỏ lỡ', OVERDUE: 'Quá giờ', VARIANCE: 'Lệch khẩu phần',
  }
  return <span className="tc-mark" data-state={state}>{labels[state] || task.statusName}</span>
}

function TaskDetails({ task }) {
  return <div className="tc-detail">
    <div><strong>{task.dueTime?.slice(0, 5) || 'Trong ngày'} · {task.mealName || task.taskTypeName}</strong>
      <small>{task.groomName || 'Chưa giao nhân viên'}</small>
    </div>
    <div>
      {task.items.map(item => <p key={item.supplyId}>{item.supplyName} · {item.actualQuantity != null
        ? <>Thực tế <b>{item.actualQuantity} {item.unit}</b> / dự kiến {item.plannedQuantity} {item.unit}</>
        : <>Dự kiến {item.plannedQuantity} {item.unit}</>}</p>)}
      {task.varianceReason && <p>Lý do chênh lệch · {task.varianceReason}</p>}
      {task.groomNote && <p>Ghi chú · {task.groomNote}</p>}
    </div>
    <div><TaskMark task={task} />{task.doneAt && <small>Xác nhận {dateLabel(task.doneAt)}</small>}</div>
  </div>
}

function HorseDay({ row, onHistory }) {
  const staff = [...new Set(row.tasks.map(t => t.groomName || 'Chưa giao'))]
  return <details className="tc-horse">
    <summary className="tc-grid">
      <span className="tc-name"><strong>{row.name}</strong>
        <small>{[row.code, row.stall, ...staff].filter(Boolean).join(' · ')}</small>
      </span>
      {mealSlots.map(([key, label]) => <span className="tc-meal" key={key}>
        <span className="tc-label">{label}</span>
        {!row.slots[key].length && '—'}
        {row.slots[key].map(task => <span key={task.id}>
          <TaskMark task={task} /><small>{task.dueTime?.slice(0, 5)}</small>
        </span>)}
      </span>)}
      <span className="tc-extra">
        <span className="tc-label">Việc khác</span>
        {!row.slots.other.length && '—'}
        {row.slots.other.map(task => <span key={task.id}>
          <span>{task.taskTypeName}</span><TaskMark task={task} />
        </span>)}
      </span>
      <VetIcon name="chevronDown" />
    </summary>
    <div className="tc-body">
      {row.tasks.map(task => <TaskDetails key={task.id} task={task} />)}
      <div className="tc-foot"><ServicePackageBadge full code={row.servicePackage} />
        <button type="button" onClick={() => onHistory(row.id)}>Nhật ký ngựa <VetIcon name="arrowRight" /></button>
      </div>
    </div>
  </details>
}

export default function TrainerCare({ token, user, notify, onHistory }) {
  const today = getOwnerToday()
  const [day, setDay] = useState(today)
  const [club, setClub] = useState(false)
  const [filters, setFilters] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    const status = params.get('overdue') === 'true' ? 'OVERDUE' : params.get('status') === 'MISSED' ? 'MISSED' : ''
    return { ...blank, status }
  })
  const horses = useHorses(token)
  const tasks = useApiQuery(readOperations, token, { id: 'care-tasks?date=' + day, keepPreviousData: true })
  useTrainingRefresh(() => { if (!tasks.loading && day === getOwnerToday()) tasks.reload() })
  const { rows, choices, staff, assigned, feeding, other, counts } = dailyCare(tasks.data ?? [], horses.data ?? [], user.id, { ...filters, club })
  const dates = dietPeriod('day', day)
  const options = [
    ['', 'Tất cả', counts.total], ['PENDING', 'Chưa làm', counts.pending], ['OVERDUE', 'Quá giờ', counts.overdue],
    ['DONE', 'Đã làm', counts.done], ['MISSED', 'Bỏ lỡ', counts.missed],
  ]
  const ready = tasks.data && horses.data
  const filtered = filters.horse || filters.employee || filters.status
  function changeDay(value) {
    if (!value) return
    setDay(value)
    setFilters(blank)
  }
  function saved(result) {
    changeDay(result.taskDate)
    tasks.reload()
    notify('Đã thêm công việc chăm sóc.')
  }
  return <>
    <div className="tc-toolbar">
      <div className="tc-date">
        <button type="button" aria-label="Ngày trước" onClick={() => changeDay(dates.previous)}><VetIcon name="chevronLeft" /></button>
        <input type="date" aria-label="Ngày thực hiện" value={day} onChange={event => changeDay(event.target.value)} />
        <button type="button" aria-label="Ngày sau" onClick={() => changeDay(dates.next)}><VetIcon name="chevronRight" /></button>
        <button type="button" disabled={day === today} onClick={() => changeDay(today)}>Hôm nay</button>
      </div>
      <div className="tc-actions">
        <button type="button" onClick={() => { tasks.reload(); horses.reload() }}>Làm mới</button>
        <CreateCareTask token={token} horses={club ? horses : { ...horses, data: assigned }} horse={filters.horse} day={day} onSaved={saved} />
      </div>
    </div>
    <div className="tc-filters">
      <label>Phạm vi<select value={club ? 'club' : 'mine'} onChange={e => { setClub(e.target.value === 'club'); setFilters(blank) }}>
        <option value="mine">Ngựa tôi phụ trách</option><option value="club">Toàn CLB</option>
      </select></label>
      <Select label="Ngựa" required={false} placeholder={club ? 'Tất cả ngựa trong CLB' : 'Tất cả ngựa tôi phụ trách'}
        value={filters.horse} options={[...choices]} onChange={e => setFilters({ ...filters, horse: e.target.value })} />
      <Select label="Nhân viên" required={false} placeholder="Tất cả nhân viên" options={[['unassigned', 'Chưa giao'], ...staff]}
        value={filters.employee} onChange={e => setFilters({ ...filters, employee: e.target.value })} />
    </div>
    <Notice query={horses} />
    {!tasks.data && <Notice query={tasks} />}
    {ready && <section className="tc-board" aria-label="Theo dõi chăm sóc từng ngựa">
      <div className="tc-progress">
        <div><strong>Đã cho ăn {feeding.done}/{feeding.total} bữa</strong>
          <span>Việc khác đã làm {other.done}/{other.total}</span></div>
        <progress aria-label="Tổng công việc đã hoàn thành" value={feeding.done + other.done} max={feeding.total + other.total || 1} />
        {feeding.repeated > 0 && <small className="tc-repeated">
          Có {feeding.repeated} bản ghi cùng bữa. Tổng số bữa chỉ tính một lần cho mỗi ngựa. Bộ lọc bên dưới đếm từng bản ghi.
        </small>}
      </div>
      <div className="tc-status" role="group" aria-label="Lọc theo trạng thái công việc">
        {options.map(([key, label, count]) => <button type="button" key={key} aria-pressed={filters.status === key}
          onClick={() => setFilters({ ...filters, status: key })}>{label} <b>{count}</b></button>)}
        {filtered && <button type="button" className="tc-reset" onClick={() => setFilters(blank)}>Xóa bộ lọc</button>}
      </div>
      {rows.length ? <>
        <div className="tc-grid tc-head" aria-hidden="true">
          <span>Ngựa ({rows.length})</span>{mealSlots.map(([key, label]) => <span key={key}>{label}</span>)}<span>Việc khác</span>
        </div>
        {rows.map(row => <HorseDay key={day + '-' + row.id} row={row} onHistory={onHistory} />)}
      </> : <p className="tc-empty">{filtered ? 'Không có công việc phù hợp với bộ lọc.' : 'Chưa có công việc trong ngày này.'}</p>}
    </section>}
  </>
}
