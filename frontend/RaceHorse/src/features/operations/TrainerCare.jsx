import { useState } from 'react'
import { readOperations } from '../../../client-api/operationsService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import HorsePortrait from '../../pages/horse-owner/HorsePortrait.jsx'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import { useTrainingRefresh } from '../training/useTrainingRefresh.js'
import { dateLabel, useHorses } from './resources.js'
import { Notice, Select } from './Controls.jsx'
import CreateCareTask from './CreateCareTask.jsx'
import { dailyCare, mealSlots } from './trainerCare.js'
import { dietPeriod } from './workflowRules.js'
import CareTaskStatus from './CareTaskStatus.jsx'
import './TrainerCare.css'

const blank = { horse: '', employee: '', status: '' }
const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' })
const symbols = {
  refresh: 'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
  sliders: 'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m8 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  MORNING: 'M2 17h20M6 17a6 6 0 0 1 12 0M12 4v4M3 8l2 2m16-2-2 2M6 21h12',
  NOON: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19',
  EVENING: 'M20.8 13.8A9 9 0 0 1 10.2 3.2a9 9 0 1 0 10.6 10.6ZM17 3v6m-3-3h6',
  staff: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
}

function CareIcon({ name }) {
  return <svg aria-hidden="true" className="tc-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={symbols[name]} /></svg>
}

function DayOverview({ day, today, onChange, feeding, other }) {
  const dates = dietPeriod('day', day)
  return <section className="tc-overview" aria-label="Tiến độ trong ngày">
    <div className="tc-date">
      <button type="button" aria-label="Ngày trước" onClick={() => onChange(dates.previous)}><VetIcon name="chevronLeft" /></button>
      <label className="tc-picker">
        <span aria-hidden="true"><VetIcon name="calendar" />
          <span><span className="tc-weekday">{weekday.format(new Date(day))}, </span>{dateLabel(day)}</span>
        </span>
        <input type="date" aria-label="Ngày thực hiện" value={day} onChange={event => onChange(event.target.value)} />
      </label>
      <button type="button" aria-label="Ngày sau" onClick={() => onChange(dates.next)}><VetIcon name="chevronRight" /></button>
      <button type="button" className="tc-today" disabled={day === today} onClick={() => onChange(today)}>Hôm nay</button>
    </div>
    <div className="tc-progress">
      {[[feeding, 'Đã cho ăn'], [other, 'Việc khác đã làm']].map(([stats, label]) =>
        <div key={label}>
          <div>{label}<strong>{stats ? stats.done + '/' + stats.total : '—'}</strong></div>
          <progress aria-label={label} value={stats?.done || 0} max={stats?.total || 1} />
        </div>)}
    </div>
    {feeding?.repeated > 0 && <small>Có {feeding.repeated} bản ghi cùng bữa. Mỗi bữa chỉ tính một lần cho mỗi ngựa. Bộ lọc đếm từng bản ghi.</small>}
  </section>
}

function TaskDetails({ task }) {
  return <div className="tc-detail">
    <div><strong>{task.dueTime?.slice(0, 5) || 'Trong ngày'} · {task.mealName || task.taskTypeName}</strong>
      <small>{task.groomName || 'Chưa giao nhân viên'}</small>
    </div>
    <div>
      {task.items?.map(item => <p key={item.supplyId}>{item.supplyName} · {item.actualQuantity != null
        ? <>Thực tế <b>{item.actualQuantity} {item.unit}</b> / dự kiến {item.plannedQuantity} {item.unit}</>
        : <>Dự kiến {item.plannedQuantity} {item.unit}</>}</p>)}
      {task.varianceReason && <p>Lý do chênh lệch · {task.varianceReason}</p>}
      {task.groomNote && <p>Ghi chú · {task.groomNote}</p>}
    </div>
    <div><CareTaskStatus task={task} />{task.doneAt && <small>Xác nhận {dateLabel(task.doneAt)}</small>}</div>
  </div>
}

function HorseDay({ row, onHistory }) {
  const staff = [...new Set(row.tasks.map(t => t.groomName || 'Chưa giao'))]
  return <details className="tc-horse">
    <summary className="tc-grid">
      <span className="tc-name">
        <HorsePortrait className="tc-avatar" photo={row.photoUrl} name={row.name}
          fallback={<span aria-hidden="true">{row.name.trim().slice(0, 1).toLocaleUpperCase('vi')}</span>} />
        <strong>{row.name}</strong>
        <small>{[row.code, row.stall].filter(Boolean).join(' · ')}</small>
        <small><CareIcon name="staff" />{staff.join(', ')}</small>
      </span>
      {mealSlots.map(([key, label]) => <span className="tc-meal" key={key}>
        <span className="tc-label"><CareIcon name={key} />{label}</span>
        {!row.slots[key].length && '—'}
        {row.slots[key].map(task => <span key={task.id}>
          <CareTaskStatus task={task} />{task.dueTime && <small>{task.dueTime.slice(0, 5)}</small>}
        </span>)}
      </span>)}
      <span className="tc-extra">
        <span className="tc-label">Việc khác</span>
        {!row.slots.other.length && '—'}
        {row.slots.other.map(task => <span key={task.id}>
          <span>{task.taskTypeName}</span><CareTaskStatus task={task} />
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
  const [showFilters, setShowFilters] = useState(false)
  const [filters, setFilters] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    const status = params.get('overdue') === 'true' ? 'OVERDUE' : params.get('status') === 'MISSED' ? 'MISSED' : ''
    return { ...blank, status }
  })
  const horses = useHorses(token)
  const tasks = useApiQuery(readOperations, token, { id: 'care-tasks?date=' + day, keepPreviousData: true })
  useTrainingRefresh(() => { if (!tasks.loading && day === getOwnerToday()) tasks.reload() })
  const { rows, choices, staff, assigned, feeding, other, counts } = dailyCare(tasks.data ?? [], horses.data ?? [], user.id, { ...filters, club })
  const options = [
    ['', 'Tất cả', counts.total], ['PENDING', 'Chưa làm', counts.pending], ['OVERDUE', 'Quá giờ', counts.overdue],
    ['DONE', 'Đã làm', counts.done], ['MISSED', 'Bỏ lỡ', counts.missed],
  ]
  const ready = Boolean(tasks.data && horses.data)
  const filterCount = [filters.horse, filters.employee].filter(Boolean).length
  const filtered = filterCount > 0 || filters.status
  function changeScope(value) {
    if (value === club) return
    setClub(value)
    setFilters(blank)
  }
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
    <DayOverview day={day} today={today} onChange={changeDay} feeding={ready && feeding} other={ready && other} />
    <div className="tc-toolbar">
      <div className="tc-scope" role="group" aria-label="Phạm vi">
        {[[false, 'Ngựa tôi phụ trách'], [true, 'Toàn CLB']].map(([value, label]) =>
          <button type="button" key={label} aria-pressed={club === value}
            onClick={() => changeScope(value)}>{label}</button>)}
      </div>
      <div className="tc-actions">
        <button type="button" aria-label="Làm mới" title="Làm mới" onClick={() => { tasks.reload(); horses.reload() }}>
          <CareIcon name="refresh" />
        </button>
        <button type="button" aria-expanded={showFilters} aria-controls="tc-filters" onClick={() => setShowFilters(!showFilters)}>
          <CareIcon name="sliders" />Bộ lọc{filterCount > 0 && ' (' + filterCount + ')'}
        </button>
        <CreateCareTask token={token} horses={club ? horses : { ...horses, data: assigned }} horse={filters.horse} day={day} onSaved={saved} />
      </div>
    </div>
    <div id="tc-filters" className="tc-filters" hidden={!showFilters}>
      <Select label="Ngựa" required={false} placeholder={club ? 'Tất cả ngựa trong CLB' : 'Tất cả ngựa tôi phụ trách'}
        value={filters.horse} options={[...choices]} onChange={e => setFilters({ ...filters, horse: e.target.value })} />
      <Select label="Nhân viên" required={false} placeholder="Tất cả nhân viên" options={[['unassigned', 'Chưa giao'], ...staff]}
        value={filters.employee} onChange={e => setFilters({ ...filters, employee: e.target.value })} />
    </div>
    <Notice query={horses} />
    {!tasks.data && <Notice query={tasks} />}
    {ready && <section className="tc-board" aria-label="Theo dõi chăm sóc từng ngựa">
      <div className="tc-status" role="group" aria-label="Lọc theo trạng thái công việc">
        {options.map(([key, label, count]) => <button type="button" key={key} data-status={key} aria-pressed={filters.status === key}
          onClick={() => setFilters({ ...filters, status: key })}>{label} <b>{count}</b></button>)}
        {filtered && <button type="button" className="tc-reset" onClick={() => setFilters(blank)}>Xóa bộ lọc</button>}
      </div>
      {rows.length ? <>
        <div className="tc-grid tc-head" aria-hidden="true">
          <span>Ngựa ({rows.length})</span>{mealSlots.map(([key, label]) => <span key={key}><CareIcon name={key} />{label}</span>)}<span><VetIcon name="clipboard" />Việc khác</span>
        </div>
        {rows.map(row => <HorseDay key={day + '-' + row.id} row={row} onHistory={onHistory} />)}
      </> : <p className="tc-empty">{filtered ? 'Không có công việc phù hợp với bộ lọc.' : 'Chưa có công việc trong ngày này.'}</p>}
    </section>}
  </>
}
