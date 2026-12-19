import { useEffect, useState } from 'react'
import { getCheckWeek } from '../../../api/medicalRecordsService.js'
import { ExamHorse, HorsePhoto, QueryNotice } from './MedicalFeedback.jsx'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { move, vietnamToday, week } from '../schedule/schedule.js'
import { checkDay, core, currentShift, decisions, findings, missedChecks, shifts, slotTiming, statuses } from './monitoring.js'
import CheckDialog from './CheckDialog.jsx'
import './MonitoringPanel.css'

const dateLabel = date => date?.slice(0, 10).split('-').reverse().join('/')
function initialDate() {
  const date = new URLSearchParams(window.location.search).get('checkDate')
  return /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) ? date : vietnamToday()
}

function History({ entry, horse }) {
  const { answers, template } = entry
  const results = [
    ...Object.entries(core).map(([key, label]) => ({ label, finding: answers[key] })),
    ...(answers.items ?? []),
  ]
  return <details className="mc-history mc-record">
    <summary>
      <span className="mc-record-info">
        <strong>{horse.name} · {horse.code || 'ID ' + horse.id}</strong>
        <span>Bác sĩ ghi phiếu · {entry.vetName || 'Chưa có thông tin'}</span>
        {entry.supplemental && <strong>Ghi bổ sung · Ca {shifts[entry.shift]?.toLowerCase()} ngày {dateLabel(checkDay(entry))}</strong>}
        <time dateTime={entry.checkedAt}>Nhập lúc {entry.checkedAt.slice(11, 16)} · {dateLabel(entry.checkedAt)}</time>
      </span>
      <span className="vet-badge">{decisions[answers.decision]}</span>
      <VetIcon name="chevronDown" />
    </summary>
    {template && <p>{template.stage} · Ca {shifts[template.shift]} · Mẫu #{template.id}</p>}
    <dl className="mc-results">
      {results.map(({ label, finding, note }, index) => <div key={index}>
        <dt>{label}</dt>
        <dd data-finding={finding}>{findings[finding] || 'Chưa ghi nhận'}</dd>
        {note && <dd className="mc-note">{note}</dd>}
      </div>)}
    </dl>
    {answers.note && <p className="mc-note"><strong>Nhận xét của bác sĩ</strong>{answers.note}</p>}
  </details>
}

export default function MonitoringPanel({ token, horse, plan, onExam, onCheck }) {
  const [date, setDate] = useState(initialDate)
  const [dialog, setDialog] = useState(null)
  const [message, setMessage] = useState('')
  const today = vietnamToday()
  const days = week(date)
  const checks = useApiQuery(getCheckWeek, token, { id: horse.id, search: days[0] })
  const current = plan.data
  const active = current && current.status !== 'CLOSED' && horse.lifeStatus === 'ACTIVE'
  const history = checks.data?.history ?? []
  const rows = checks.data?.days ?? []
  const shift = currentShift()
  const reloadChecks = checks.reload
  const reloadPlan = plan.reload
  useEffect(() => {
    function updateSlot() {
      if (today === vietnamToday() && shift === currentShift()) return
      reloadChecks()
      reloadPlan()
    }
    const timer = window.setInterval(updateSlot, 30000)
    window.addEventListener('focus', updateSlot)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', updateSlot)
    }
  }, [today, shift, reloadChecks, reloadPlan])

  const selected = rows.find(day => day.date === date)
  const entries = history.filter(entry => checkDay(entry) === date)
  const slot = selected?.shifts?.find(item => item.template.shift === shift)
  const missed = missedChecks(selected, today, shift)
  const scheduledShift = selected?.shift || (selected || current?.followUpDate === date ? current?.shiftType : null)
  const timing = slotTiming(date, scheduledShift, today, shift)
  const currentSlot = selected?.shifts?.length ? Boolean(slot) : timing === 'current'
  const future = timing === 'future' || (date === today && selected?.status === 'UPCOMING')
  const canRecord = active && date === today && currentSlot && !future && current.status !== 'SCHEDULED'
  function selectDay(value) {
    setDate(value)
    setMessage('')
  }
  function refresh(text, target) {
    if (text && !dialog?.editing) onCheck()
    setDialog(null)
    setMessage(text)
    setDate(target)
    checks.reload()
    plan.reload()
  }

  return <div className="vet-medical-detail mc-panel" id="monitoring">
    <section className="vet-panel">
      <header className="vet-panel-header"><h2>Khám theo ngày</h2></header>
      <div className="vet-medical-stack">
        <QueryNotice query={plan} />
        {current?.status === 'WAITING_UNLOCK' && <p className="vet-message vet-warning">Ngựa đã hồi phục. Lập phiếu gỡ khóa hôm nay ở trang Khóa huấn luyện để gỡ khóa tập.</p>}
        {current?.status === 'REVIEW_REQUIRED' && <p className="vet-message vet-warning">Tái khám để gia hạn, đổi giai đoạn, hẹn ngày hoặc xác nhận hồi phục.</p>}
        {active && <div className="vet-actions">
          {onExam && <button type="button" className="vet-button" disabled={future} onClick={onExam}>
            <HorsePhoto horse={horse} />
            {current.followUpDate && slotTiming(current.followUpDate, current.shiftType, today, shift) === 'past'
              ? 'Ghi bổ sung tái khám' : 'Tái khám'} · {horse.name}
          </button>}
          <button type="button" className="vet-button" onClick={() => setDialog({ editing: true, shift, today })}>Thiết lập mẫu theo ca</button>
          {horse.trainingLocked && <a className="vet-button" href={'/medical/training-locks?horseId=' + horse.id}>Kiểm tra khóa tập</a>}
        </div>}
        <div className="vet-actions">
          <button type="button" className="vet-button" onClick={() => selectDay(move(date,-7))}>Tuần trước</button>
          <strong>{dateLabel(days[0])} – {dateLabel(days[6])}</strong>
          <button type="button" className="vet-button" onClick={() => selectDay(move(date,7))}>Tuần sau</button>
          <button type="button" className="vet-button" onClick={() => refresh('', today)}>Tuần này</button>
        </div>
        <QueryNotice query={checks} />
      {checks.data && <>
        <div className="mc-days">{days.map((day, index) => {
          const row = rows.find(item => item.date === day)
          const recorded = history.some(entry => checkDay(entry) === day)
          return <button key={day} type="button" aria-pressed={date === day} onClick={() => selectDay(day)}>
            <span>{day === today ? 'Hôm nay' : index === 6 ? 'CN' : 'Thứ ' + (index + 2)}</span>
            <strong>{dateLabel(day).slice(0, 5)}</strong>
            <small>{statuses[row?.status] || (recorded ? 'Đã ghi' : '—')}</small>
          </button>
        })}</div>
        <div className="mc-patient">
          <ExamHorse horse={horse} />
          <div className="mc-check-action">
            <strong>{date === today && 'Hôm nay · '}<time dateTime={date}>{dateLabel(date)}</time></strong>
            {future && <small>Chưa đến ngày hoặc ca khám. Chỉ có thể xem lịch.</small>}
            {canRecord && <button type="button" className="vet-button vet-primary"
              onClick={() => setDialog({ shift, today, template: slot?.template })}>
              <VetIcon name="clipboard" />Ghi phiếu ca {shifts[shift].toLowerCase()} cho {horse.name}
            </button>}
            {active && missed.map(item => <button key={item.shift ?? 'day'} type="button" className="vet-button vet-primary"
              onClick={() => setDialog({ ...item, today, checkDate: date, supplemental: true })}>
              <VetIcon name="clipboard" />Ghi bổ sung{item.shift && ' ca ' + shifts[item.shift].toLowerCase()} cho {horse.name}
            </button>)}
          </div>
        </div>
        {message && <p role="status" className="vet-message">{message}</p>}
        {!selected && !entries.length && <p className="vet-medical-muted">Không có lịch kiểm tra trong ngày này.</p>}
        {selected?.shifts?.length ? selected.shifts.map(slot => <details open className="mc-history" key={slot.template.id}>
            <summary>{shifts[slot.template.shift]} · {statuses[slot.status]}</summary>
            <b>{slot.template.stage}</b>
            {slot.template.labels.map(label => <p key={label}>{label}</p>)}
          </details>) : selected && <p>{shifts[selected.shift ?? current?.shiftType]} {statuses[selected.status]}</p>}
        <h3>Phiếu đã ghi trong ngày ({entries.length})</h3>
        {entries.map(entry => <History key={entry.id} entry={entry} horse={horse} />)}
      </>}
    </div>
    </section>
    {dialog && <CheckDialog {...dialog} token={token} horse={horse} onClose={() => setDialog(null)}
      previous={history[0]?.answers.items?.map(item => item.label) ?? []}
      onSaved={refresh} onReload={() => refresh('', dialog.supplemental ? dialog.checkDate : vietnamToday())} />}
  </div>
}
