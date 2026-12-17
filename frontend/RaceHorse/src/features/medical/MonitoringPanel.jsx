import { useEffect, useRef, useState } from 'react'
import { getCheckWeek, getMonitoringPlan } from '../../../api/medicalRecordsService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { move, vietnamToday, week } from '../schedule/schedule.js'
import { core, currentShift, decisions, findings, modes, shifts, statuses } from './monitoring.js'
import { QueryNotice } from './MedicalFeedback.jsx'
import CheckDialog from './CheckDialog.jsx'
import './MonitoringPanel.css'

const dateLabel = date => date?.slice(0, 10).split('-').reverse().join('/')
function initialDate() {
  const date = new URLSearchParams(window.location.search).get('checkDate')
  return /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) ? date : vietnamToday()
}

function History({ entry }) {
  const { answers, template } = entry
  return <details className="mc-history">
    <summary>{dateLabel(entry.checkedAt)} · {entry.checkedAt.slice(11, 16)} · {entry.vetName} · {decisions[answers.decision]}</summary>
    {template && <p>{template.stage} · Ca {shifts[template.shift]} · Mẫu #{template.id}</p>}
    <ul>
      {Object.entries(core).map(([key, label]) => <li key={key}>{label} · {findings[answers[key]]}</li>)}
      {answers.items?.map(item => <li key={item.label}>{item.label} · {findings[item.finding]} {item.note && '· ' + item.note}</li>)}
    </ul>
    <p>{answers.note}</p>
  </details>
}

export default function MonitoringPanel({ token, horse, onExam, onCheck }) {
  const [date, setDate] = useState(initialDate)
  const [dialog, setDialog] = useState(null)
  const [message, setMessage] = useState('')
  const ref = useRef(null)
  const today = vietnamToday()
  const days = week(date)
  const plan = useApiQuery(getMonitoringPlan, token, { id: horse.id })
  const checks = useApiQuery(getCheckWeek, token, { id: horse.id, search: days[0] })
  const current = plan.data
  const active = current && current.status !== 'CLOSED' && horse.lifeStatus === 'ACTIVE'
  const history = checks.data?.history ?? []
  const rows = checks.data?.days ?? []
  const shift = currentShift()
  const template = rows.find(day => day.date === today)?.shifts?.find(slot => slot.template?.shift === shift)?.template
  useEffect(() => {
    if (window.location.hash === '#monitoring') ref.current?.scrollIntoView({ block: 'start' })
  }, [])
  function refresh(text, target) {
    if (text && !dialog?.editing) onCheck()
    setDialog(null)
    setMessage(text)
    setDate(target)
    checks.reload()
    plan.reload()
  }

  return <section className="vet-panel mc-panel" id="monitoring" ref={ref}>
    <header className="vet-panel-header">
      <h2>Theo dõi điều trị</h2>
      {current && <strong>{statuses[current.status]}</strong>}
    </header>
    <div className="vet-medical-stack">
      <QueryNotice query={plan} />
      {message && <p role="status" className="vet-message">{message}</p>}
      {current && <>
        <p>{[modes[current.mode], current.stage, shifts[current.shiftType], current.mode === 'INTERVAL' && ('Mỗi ' + current.intervalDays + ' ngày'),
          current.startDate && dateLabel(current.startDate) + ' – ' + dateLabel(current.endDate),
          current.followUpDate && 'Ngày hẹn ' + dateLabel(current.followUpDate)].filter(Boolean).join(' · ')}</p>
        {current.note && <p>{current.note}</p>}
        {current.status === 'WAITING_UNLOCK' && <p className="vet-message vet-warning">Kiểm tra phiếu hôm nay và kết luận hồi phục trước khi gỡ khóa thủ công.</p>}
        {current.status === 'REVIEW_REQUIRED' && <p className="vet-message vet-warning">Tái khám để gia hạn, đổi giai đoạn, hẹn ngày hoặc xác nhận hồi phục.</p>}
        {active && <div className="vet-actions">
          {days.includes(today) && checks.data && <button type="button" className="vet-button vet-primary"
            onClick={() => setDialog({ shift, today, template })}>Ghi phiếu ca {shifts[shift].toLowerCase()} hôm nay</button>}
          <button type="button" className="vet-button" onClick={() => setDialog({ editing: true, shift, today })}>Thiết lập mẫu theo ca</button>
          {onExam && current.status !== 'WAITING_UNLOCK' && <button type="button" className="vet-button" onClick={onExam}>Tái khám</button>}
          {horse.trainingLocked && <a className="vet-button" href={'/medical/training-locks?horseId=' + horse.id}>Kiểm tra khóa tập</a>}
        </div>}
      </>}
      <div className="vet-actions">
        <button type="button" className="vet-button" onClick={() => setDate(move(date,-7))}>Tuần trước</button>
        <strong>{dateLabel(days[0])} – {dateLabel(days[6])}</strong>
        <button type="button" className="vet-button" onClick={() => setDate(move(date,7))}>Tuần sau</button>
        <button type="button" className="vet-button" onClick={() => refresh('', today)}>Tuần này</button>
      </div>
      <QueryNotice query={checks} />
      {checks.data && <>
        {!rows.length && <p className="vet-medical-muted">Không có lịch kiểm tra trong tuần này.</p>}
        <div className="mc-days">{rows.map(day => <div key={day.date} data-today={day.date === today}>
          <strong>{dateLabel(day.date)}</strong>
          {day.shifts?.length ? day.shifts.map(slot => <details key={slot.template.id}>
            <summary>{shifts[slot.template.shift]} · {statuses[slot.status]}</summary>
            <b>{slot.template.stage}</b>
            {slot.template.labels.map(label => <p key={label}>{label}</p>)}
          </details>) : <p>{statuses[day.status]}</p>}
        </div>)}</div>
        <h3>Phiếu đã ghi trong tuần ({history.length})</h3>
        {history.map(entry => <History key={entry.id} entry={entry} />)}
      </>}
    </div>
    {dialog && <CheckDialog {...dialog} token={token} horse={horse} onClose={() => setDialog(null)}
      previous={history[0]?.answers.items?.map(item => item.label) ?? []}
      onSaved={refresh} onReload={() => refresh('', vietnamToday())} />}
  </section>
}
