import { useEffect, useState } from 'react'
import { apiRequest } from '../../../client-api/apiClient.js'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import { destination, groomDay, groomGroups, labels, move, projected, scheduledMealState, vetWeek, vietnamToday, week } from './schedule.js'
import './StaffSchedule.css'
import '../operations/MealStatus.css'
import { statuses } from '../medical/monitoring.js'

const weekdays = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật']
const shifts = ['MORNING', 'AFTERNOON']
const groups = ['Sáng', 'Chiều', 'Tối', 'Chưa có giờ']
const colors = { ALERT_DUTY: 'blue', ADMISSION_DUTY: 'blue', TRAINING: 'blue', VACCINATION: 'gold', FOLLOW_UP: 'purple', CHECK: 'purple', INCIDENT: 'red' }
const states = { PENDING: 'Chờ thực hiện', DONE: 'Đã xong', MISSED: 'Đã lỡ', PROJECTED: 'Dự kiến', OPEN: 'Chờ tiếp nhận', IN_PROGRESS: 'Đang xử lý', RESOLVED: 'Đã xử lý', SCHEDULED: 'Đã lên lịch', COMPLETED: 'Hoàn thành', CANCELLED: 'Đã hủy', PLANNED: 'Đã lên kế hoạch' }
const short = date => date?.slice(5,10).split('-').reverse().join('/')
const clock = time => time?.slice(0,5)
const checkStates = { DUE: 'Cần kiểm tra', DONE: 'Đã ghi nhận', MISSED: 'Bỏ sót', UPCOMING: 'Sắp tới' }
const horseName = h => [h.name || h.horseName, h.code || h.horseCode, h.stallCode || (typeof h.stall === 'string' ? h.stall : h.stall?.code)].filter(Boolean).join(' · ')

function Tasks({ items = [], vet = false, date, today, filter = '', readOnly = false }) {
  return items.map((t, i) => {
    if (filter && filter !== t.type) return null
    const day = t.date || t.scheduledDate || date
    const href = readOnly ? null : destination(t, vet, day, today)
    const estimated = !vet && projected(t)
    const time = clock(t.time)
    const check = t.type === 'CHECK'
    const meal = scheduledMealState(t, day, today)
    const status = estimated ? 'Dự kiến' : meal?.label || t.statusName || (check && checkStates[t.status]) || states[t.status] || statuses[t.status] || t.status
    const subject = t.horse ? horseName(t.horse) : t.horseName || t.areaName || t.area?.name
    return <article className="ss-task" data-meal-state={meal?.tone} data-color={estimated ? 'gray' : check ? 'teal' : colors[t.type]} key={i}>
      {!date && day && <strong>{short(day)} {groups[shifts.indexOf(t.shift)]}</strong>}
      {time && <strong>{!vet && t.type !== 'TRAINING' && !estimated && 'Hạn '}{time}{t.end && '–' + clock(t.end)}</strong>}
      <b>{check ? (groups[shifts.indexOf(t.shift)] || 'Theo dõi') : t.label || t.title || t.typeName || labels[t.type] || statuses[t.type] || t.type}</b>
      {subject && <span>{subject}</span>}
      {t.postVaccineNotice && t.type === 'OBSERVATION' && <strong>Theo dõi sau tiêm</strong>}
      {t.note && t.note !== t.reason && <span>{t.note}</span>}
      {check && t.stage && <span>{t.stage}</span>}
      {status && status !== t.label && <small className={check ? 'ss-check-state' : undefined} data-state={t.status}>{status}</small>}
      {t.reason && <span>{t.reason}</span>}
      {href && <a href={href}>{!vet && t.type !== 'TRAINING' ? 'Mở phiếu' : 'Chi tiết'} →</a>}
    </article>
  })
}

function Calendar({ data = {}, available, vet, days, today, selected, select, readOnly }) {
  const [filter, setFilter] = useState(() => readOnly ? '' : window.history.state?.staffFilter || '')
  const { slots, pending, checks, followUps, attention } = vetWeek(data, today)
  const rows = vet ? [] : (data.days || []).map(groomDay)
  const unplaced = checks.filter(c => !days.includes(c.date))
  const showMonitoring = vet && checks.length > unplaced.length && (!filter || filter === 'CHECK')
  const rowCount = vet ? (showMonitoring ? 3 : 2) : available ? 5 : 4
  const tasks = vet ? [...slots.flatMap(row => row.tasks), ...checks] : rows.flatMap(row => row.tasks || [])
  const count = tasks.filter(t => vet ? !t.type?.endsWith('_DUTY') : !projected(t)).length
  const types = [...new Set(tasks.map(t => t.type))]
  return <>
    {available && <div className="ss-summary">
      <strong>{vet ? data.vetName : data.groomName}</strong>
      {vet && <span>{slots.filter(s => s.onDuty).length} ca trực</span>}
      <span>{count} việc đã giao</span>
      <span>{vet ? pending.length + ' việc cần xếp lại' : tasks.filter(projected).length + ' việc dự kiến'}</span>
      <select aria-label="Lọc loại công việc" value={filter} onChange={e => {
        if (!readOnly) window.history.replaceState({ ...window.history.state, staffFilter: e.target.value }, '')
        setFilter(e.target.value)
      }}>
        <option value="">Tất cả công việc</option>
        {filter && !types.includes(filter) && <option value={filter}>{labels[filter] || filter}</option>}
        {types.map(type => <option key={type} value={type}>{labels[type] || type}</option>)}
      </select>
    </div>}
    {vet && followUps.length > 0 && ['', 'FOLLOW_UP', 'CHECK'].includes(filter) &&
      <section className="ss-extra ss-follow-ups">
        <h2>Tái khám trong tuần ({followUps.length})</h2>
        {followUps.map((task, index) => {
          const shift = groups[shifts.indexOf(task.shift)] || 'Chưa rõ ca'
          const href = readOnly ? null : destination(task, true, task.date, today)
          const name = task.horse ? horseName(task.horse) : task.horseName
          return <article className="ss-task" data-color="purple" key={index}>
            <b>{short(task.date)} · {shift}</b>
            {href ? <a href={href}>{name || 'Mở hồ sơ'} →</a> : <span>{name}</span>}
            <small>{task.status === 'OVERDUE' ? 'Quá hạn' : task.date === today ? 'Hôm nay' : 'Đã lên lịch'}</small>
          </article>
        })}
      </section>}
    {vet && !!data.patients?.length && <details className="ss-roster">
      <summary>Cần theo dõi ({data.patients.length})</summary>
      <div className="ss-patients">{data.patients.map((p,i) => readOnly
        ? <span key={i}>{horseName(p)}</span>
        : <a key={i} href={'/medical/health?horseId=' + (p.horseId || p.id)}>{horseName(p)}</a>)}</div>
    </details>}
    {vet && !!attention.length && <section className="ss-extra"><h2>Cần bác sĩ xử lý</h2>
      <Tasks items={attention} vet today={today} readOnly={readOnly} /></section>}
    {!!pending.length && <section className="ss-extra"><h2>Cần xếp lại · Kiểm tra ca trực</h2>
      <Tasks items={pending} vet today={today} readOnly={readOnly} /></section>}
    {available && !tasks.length && !attention.length && !pending.length && !slots.some(s => s.onDuty) && !rows.some(d => d.onLeave || d.horses?.length) &&
      <p role="status">Chưa có lịch làm việc trong tuần này.</p>}
    {available && filter && !types.includes(filter) && <p role="status">Không có việc phù hợp với bộ lọc tuần này.</p>}
    <div className="ss-tabs">{days.map((d,i) => <button key={d} aria-pressed={selected === d} onClick={() => select(d)}>
      {d === today ? 'Hôm nay' : i === 6 ? 'CN' : 'T' + (i+2)}<br/>{short(d)}</button>)}</div>
    <div className="ss-grid" style={{ '--rows': rowCount }}>
      {days.map((date,i) => {
        const day = rows.find(d => d.date === date)
        const jobs = day?.tasks || []
        const props = { vet, date, today, filter, readOnly }
        const daily = checks.filter(c => c.date === date).sort((a,b) => shifts.indexOf(a.shift) - shifts.indexOf(b.shift))
        return <section className="ss-day" key={date} data-selected={date === selected} data-today={date === today}>
          <header>{weekdays[i]} · {short(date)}{date === today && <b>Hôm nay</b>}</header>
          {!available ? groups.slice(0, vet ? 2 : 4).map(group => <div key={group}><b>{group}</b><p>—</p></div>) : vet ? shifts.map((shift,j) => {
            const slot = slots.find(s => s.date === date && s.shift === shift)
            const emergency = slot?.emergencyOnly || i === 6
            return <div key={shift}>
              <b>{groups[j]}</b> {slot && <small>{clock(slot.start) || (j ? '13:00' : '08:00')}–{clock(slot.end) || (j ? '17:00' : '12:00')}</small>}
              {slot?.onDuty ? <strong className="ss-duty">{emergency ? 'Trực cấp cứu · Nhận cảnh báo Groom' : 'Trực thú y'}</strong> : <p>Chưa có ca trực</p>}
              <Tasks {...props} items={slot?.tasks || []}/>
            </div>
          }) : <>
            <div>{day?.onLeave && <b>Nghỉ phép</b>}
              {day?.onLeave && jobs.some(t => !projected(t)) && <p className="ss-alert">Cần kiểm tra bàn giao</p>}
              {day?.horses?.map((h,k) => <p key={k}>{horseName(h)} {h.covering && <b>Trực thay</b>}</p>)}
              {!jobs.length && <p>Chưa có việc</p>}
            </div>
            {groomGroups(jobs).map((items,j) => <div key={j}><b>{groups[j]}</b>
              <Tasks {...props} items={items}/></div>)}
          </>}
          {showMonitoring && <div className="ss-monitor">
            <b>Theo dõi điều trị</b>
            <Tasks {...props} items={daily}/>
            {!daily.length && <p>—</p>}
          </div>}
        </section>
      })}
    </div>
    {!!unplaced.length && (!filter || filter === 'CHECK') && <section className="ss-extra"><h2>Phiếu theo dõi cần kiểm tra ngày</h2>
      <Tasks vet today={today} items={unplaced} readOnly={readOnly}/></section>}
  </>
}

function WeekData({ token, vet, days, staffId, ...props }) {
  const [result, setResult] = useState(null)
  const [attempt, retry] = useState(0)
  const monday = days[0]
  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    const query = new URLSearchParams({ weekOf: monday })
    if (staffId != null) query.set(vet ? 'vetId' : 'groomId', staffId)
    apiRequest('/api/' + (vet ? 'vet' : 'groom') + '-shifts/timetable?' + query, { token, signal })
      .then(data => { if (!signal.aborted) setResult({ data: data || {} }) })
      .catch(error => { if (!signal.aborted) setResult({ error }) })
    return () => controller.abort()
  }, [monday, token, vet, staffId, attempt])
  return <>
    {!result && <p role="status">Đang tải thời khóa biểu…</p>}
    {result?.error && <div role="alert" className="vet-message">Chưa tải được lịch cá nhân. {result.error.message} <button onClick={() => { setResult(null); retry(attempt + 1) }}>Thử lại</button></div>}
    <Calendar available={Boolean(result?.data)} data={result?.data} days={days} vet={vet} {...props}/>
  </>
}

export default function StaffSchedule({ user, token, staffId }) {
  const vet = user.role === 'VETERINARIAN'
  const readOnly = staffId != null
  const today = vietnamToday()
  const [selected, setSelected] = useState(() => window.history.state?.staffDate || today)
  const days = week(selected)
  function select(date) {
    if (!date) return
    window.history.replaceState({ ...window.history.state, staffDate: date }, '')
    setSelected(date)
  }
  return <div className="staff-schedule">
    {readOnly ? <h3>Thời khóa biểu</h3>
      : <DashboardHeading title="Thời khóa biểu" description="Lịch cá nhân theo tuần · Giờ Việt Nam (UTC+7)" />}
    <div className="ss-bar">
      <button aria-label="Tuần trước" onClick={() => select(move(selected,-7))}>‹</button>
      <button onClick={() => select(today)}>Hôm nay</button>
      <button aria-label="Tuần sau" onClick={() => select(move(selected,7))}>›</button>
      <strong>{short(days[0])} – {short(days[6])}/{days[6].slice(0,4)}</strong>
      <input aria-label="Chọn ngày" type="date" value={selected} onChange={e => select(e.target.value)}/>
      {!vet && !readOnly && <a href="/groom/incidents?report=new">Báo bất thường</a>}
    </div>
    <WeekData key={days[0]} token={token} vet={vet} days={days} staffId={staffId} readOnly={readOnly}
      selected={selected} select={select} today={today}/>
  </div>
}
