import { useRef, useState } from 'react'
import { getHorse, horseHealthStatuses } from '../../../../api/horseService.js'
import { getRoutineExamSchedule, listMedicalHorses, listRoutineExams, listTreatmentExams, listTreatmentQueue, recordRoutineExam, recordTreatmentExam } from '../../../../api/medicalRecordsService.js'
import { VetDialog, VetPagination } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths } from '../../../routes/workspaceRoutes.js'
import { getOwnerToday } from '../../horse-owner/horseDates.js'
import './MedicalWorkspace.css'

const healthTones = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'injured', QUARANTINE: 'injured' }
const severityLabels = { MILD: 'Nhẹ', MODERATE: 'Vừa', SEVERE: 'Nặng' }
const slotLabels = { UPCOMING: 'Sắp tới', DUE: 'Đến hẹn', OVERDUE: 'Quá hạn', COMPLETED: 'Đã khám' }
const regions = ['Đầu', 'Cổ', 'Vai trái', 'Vai phải', 'Lưng', 'Hông trái', 'Hông phải', 'Chân trước trái', 'Chân trước phải', 'Chân sau trái', 'Chân sau phải']

function shortDate(value) {
  return value?.slice(0, 10).split('-').reverse().join('/')
}

function HealthBadge({ status }) {
  return <span className="vet-badge" data-tone={healthTones[status] || 'neutral'}>{horseHealthStatuses[status] || 'Chưa đánh giá'}</span>
}

function QueryNotice({ query, empty }) {
  if (query.loading) return <p className="vet-empty" role="status">Đang tải dữ liệu…</p>
  if (query.error) return (
    <div className="vet-medical-stack">
      <p className="vet-message vet-error" role="alert">{query.error.message}</p>
      <button type="button" className="vet-button" onClick={query.reload}>Thử lại</button>
    </div>
  )
  return empty ? <p className="vet-empty">{empty}</p> : null
}

function HorseRows({ horses, selected, onSelect }) {
  return <ul className="vet-medical-list">{horses.map((horse) => (
    <li key={horse.id}>
      <button type="button" className="vet-medical-row" aria-pressed={String(horse.id) === selected} onClick={() => onSelect(horse.id)}>
        <span><strong>{horse.name}</strong><small>{[horse.code, horse.stallCode, horse.stableAreaName].filter(Boolean).join(' · ')}</small></span>
        <HealthBadge status={horse.healthStatus} />
      </button>
    </li>
  ))}</ul>
}

function RoutineSchedule({ query, focus, onSelect }) {
  const slots = query.data?.items ?? []
  const matching = slots.filter((slot) => (!focus.areaId || String(slot.areaId) === focus.areaId)
    && (!focus.routineDate || slot.scheduledFor === focus.routineDate))
  const [all, setAll] = useState(false)
  const focused = Boolean(focus.areaId || focus.routineDate)
  const rows = focused && !all ? matching : slots
  return (
    <div className="vet-medical-stack">
      {focused && !all && <button type="button" className="vet-button" onClick={() => setAll(true)}>Xem cả tuần</button>}
      <QueryNotice query={query} empty={!rows.length && (focused && !all ? 'Không có ca trùng ngày và khu trong lịch tuần này.' : 'Chưa có lịch khám trong tuần.')} />
      <ul className="vet-medical-list">{rows.map((slot) => (
        <li className="vet-medical-slot" key={`${slot.stallId}-${slot.scheduledFor}`}>
          <div><strong>{slot.horseName}</strong><small>{[slot.horseCode, slot.areaName, slot.stallCode, shortDate(slot.scheduledFor)].filter(Boolean).join(' · ')}</small></div>
          <span className="vet-badge" data-tone={slot.status === 'COMPLETED' ? 'ready' : slot.status === 'OVERDUE' ? 'watch' : 'neutral'}>{slotLabels[slot.status]}</span>
          <button className="vet-button" type="button" onClick={() => onSelect(slot.horseId, slot)}>
            {['DUE', 'OVERDUE'].includes(slot.status) ? 'Ghi khám theo lịch' : 'Xem hồ sơ'}
          </button>
        </li>
      ))}</ul>
    </div>
  )
}

function ExamForm({ horse, action, slot, token, needsFollowUp, onClose, onSaved }) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const treatment = action === 'treatment'
  const title = treatment ? 'Ghi khám điều trị' : 'Ghi khám sức khỏe'

  function cancel() {
    if (!submitting.current) onClose()
  }

  async function submit(event) {
    event.preventDefault()
    if (submitting.current) return
    const form = new FormData(event.currentTarget)
    const text = (name) => form.get(name)?.trim() || null
    const weightKg = text('weightKg') ? Number(text('weightKg')) : null
    if (treatment && !text('diagnosis')) {
      setError('Vui lòng nhập chẩn đoán hoặc kết luận tái khám.')
      return
    }
    submitting.current = true
    setPending(true)
    setError('')
    try {
      const body = treatment ? {
        diagnosis: text('diagnosis'), prescription: text('prescription'), treatmentPlan: text('treatmentPlan'),
        weightKg, recovered: form.get('recovered') === 'true', symptoms: text('symptoms'),
        injuryLocation: text('injuryLocation'), severity: text('severity'), followUpDate: text('followUpDate'),
      } : {
        healthStatus: text('healthStatus'), weightKg, note: text('note'),
        ...(slot ? { scheduledFor: slot.scheduledFor, stallId: slot.stallId } : {}),
      }
      if (treatment) await recordTreatmentExam({ token, id: horse.id, body })
      else await recordRoutineExam({ token, id: horse.id, body })
      onSaved(treatment && body.recovered ? 'Đã ghi nhận hồi phục. Lệnh khóa tập, nếu có, được xử lý riêng.' : 'Đã lưu kết quả khám.')
    } catch (err) {
      setError(err.message)
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <VetDialog title={title} onClose={cancel}>
      <form onSubmit={submit}>
        <p>{horse.name} · {horse.code}{slot ? ` · ${shortDate(slot.scheduledFor)} · Ô ${slot.stallCode}` : ''}</p>
        <fieldset className="vet-medical-form" disabled={pending}>
          {!treatment && <label className="vet-field">Tình trạng sức khỏe
            <select name="healthStatus" required defaultValue={needsFollowUp && horse.healthStatus === 'ELIGIBLE' ? '' : horse.healthStatus ?? ''}>
              <option value="">Chọn tình trạng</option>
              {Object.entries(horseHealthStatuses).map(([value, label]) => <option key={value} value={value} disabled={needsFollowUp && value === 'ELIGIBLE'}>{label}</option>)}
            </select>
          </label>}
          {treatment && <>
            <label className="vet-field">Triệu chứng<textarea name="symptoms" rows={2} maxLength={1000} /></label>
            <label className="vet-field">Chẩn đoán hoặc kết luận tái khám<textarea name="diagnosis" rows={2} maxLength={1000} required /></label>
            <div className="vet-medical-fields">
              <label className="vet-field">Vị trí chấn thương
                <input name="injuryLocation" list="medical-injury-regions" maxLength={50} />
                <datalist id="medical-injury-regions">{regions.map((region) => <option key={region} value={region} />)}</datalist>
              </label>
              <label className="vet-field">Mức độ
                <select name="severity"><option value="">Chọn mức độ</option>{Object.entries(severityLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>
              </label>
            </div>
            <label className="vet-field">Phác đồ điều trị<textarea name="treatmentPlan" rows={2} maxLength={1000} /></label>
            <label className="vet-field">Đơn thuốc<textarea name="prescription" rows={2} maxLength={2000} /></label>
            <div className="vet-medical-fields">
              <label className="vet-field">Ngày tái khám<input name="followUpDate" type="date" min={getOwnerToday()} /></label>
              <label className="vet-field">Kết quả theo dõi<select name="recovered" defaultValue="false"><option value="false">Tiếp tục theo dõi</option><option value="true">Đã hồi phục</option></select></label>
            </div>
          </>}
          <label className="vet-field">Cân nặng (kg)
            <input name="weightKg" type="number" min="50" max="1500" step="0.1" required={!treatment} defaultValue={treatment ? '' : horse.weightKg ?? ''} />
          </label>
          {!treatment && <label className="vet-field">Ghi chú<textarea name="note" rows={2} maxLength={1000} /></label>}
        </fieldset>
        {error && <p className="vet-message vet-error" role="alert">{error}</p>}
        <div className="vet-actions">
          <button type="button" className="vet-button" onClick={cancel} disabled={pending}>Hủy</button>
          <button type="submit" className="vet-button vet-primary" disabled={pending}>{pending ? 'Đang lưu…' : 'Lưu kết quả khám'}</button>
        </div>
      </form>
    </VetDialog>
  )
}

function ExamHistory({ request, horseId, token, treatment = false }) {
  const [page, setPage] = useState(0)
  const query = useApiQuery(request, token, { id: horseId, page })
  const entries = query.data?.items ?? []
  return (
    <section className="vet-panel">
      <header className="vet-panel-header"><h2>{treatment ? 'Lịch sử điều trị và đơn thuốc' : 'Lịch sử khám sức khỏe'}</h2></header>
      <div className="vet-medical-stack">
        <QueryNotice query={query} empty={!entries.length && 'Chưa có hồ sơ.'} />
        {entries.map((entry) => (
          <details className="vet-medical-entry" key={entry.id}>
            <summary><strong>{shortDate(entry.examDate)}{entry.vetName && ` · ${entry.vetName}`}</strong> <HealthBadge status={entry.healthStatus} /></summary>
            <dl className="vet-medical-entry-facts">
              {(treatment ? [
                ['Triệu chứng', entry.symptoms], ['Chẩn đoán', entry.diagnosis], ['Vị trí chấn thương', entry.injuryLocation],
                ['Mức độ', severityLabels[entry.severity]], ['Phác đồ', entry.treatmentPlan], ['Đơn thuốc', entry.prescription],
                ['Tái khám', shortDate(entry.followUpDate)],
              ] : [['Ghi chú', entry.note], ['Lịch hẹn', shortDate(entry.scheduledFor)]]).filter(([, value]) => value).map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
              {entry.weightKg != null && <div><dt>Cân nặng</dt><dd>{entry.weightKg} kg</dd></div>}
            </dl>
          </details>
        ))}
        {query.data?.totalPages > 1 && <VetPagination page={page + 1} totalPages={query.data.totalPages} onPage={(next) => setPage(next - 1)} />}
      </div>
    </section>
  )
}

function HorseMedicalDetail({ token, selection, queue, onEdit, onClose, onSaved, revision }) {
  const query = useApiQuery(getHorse, token, { id: selection.id, search: revision, keepPreviousData: true })
  const horse = query.data
  const followUp = queue.data?.some((item) => String(item.id) === selection.id)
  return (
    <div className="vet-medical-detail">
      <section className="vet-panel">
        <header className="vet-panel-header"><h2>{horse?.name || 'Hồ sơ sức khỏe'}</h2>{horse && <HealthBadge status={horse.healthStatus} />}</header>
        <div className="vet-medical-stack">
          <QueryNotice query={query} />
          {horse && <>
            <p>{[horse.code, horse.stallCode, horse.stableAreaName].filter(Boolean).join(' · ')}</p>
            {followUp && <p className="vet-medical-muted">Ngựa đang được theo dõi điều trị. Xác nhận hồi phục bằng phiếu điều trị.</p>}
            <div className="vet-actions">
              {horse.lifeStatus === 'ACTIVE' && <button type="button" className="vet-button" onClick={() => onEdit('routine')} disabled={query.loading || !queue.data}>Ghi khám sức khỏe</button>}
              {horse.lifeStatus === 'ACTIVE' && followUp && <button type="button" className="vet-button vet-primary" onClick={() => onEdit('treatment')} disabled={query.loading}>Ghi khám điều trị</button>}
              <a className="vet-button" href={`${medicalPaths.locks}?horseId=${selection.id}`}>Khóa huấn luyện</a>
            </div>
            {queue.error && <QueryNotice query={queue} />}
          </>}
        </div>
      </section>
      {horse && <>
        <ExamHistory key={`treatment-${revision}`} request={listTreatmentExams} token={token} horseId={selection.id} treatment />
        <ExamHistory key={`routine-${revision}`} request={listRoutineExams} token={token} horseId={selection.id} />
        {selection.action && <ExamForm horse={horse} action={selection.action} slot={selection.slot} token={token} needsFollowUp={followUp} onClose={onClose} onSaved={onSaved} />}
      </>}
    </div>
  )
}

export default function MedicalWorkspace({ token, horseId }) {
  const params = new URLSearchParams(window.location.search)
  const focus = { routineDate: params.get('routineDate'), areaId: params.get('areaId') }
  const [tab, setTab] = useState(focus.routineDate || focus.areaId ? 'routine' : 'horses')
  const [selection, setSelection] = useState({ id: horseId ?? '' })
  const [search, setSearch] = useState('')
  const [health, setHealth] = useState('')
  const [page, setPage] = useState(0)
  const [message, setMessage] = useState('')
  const [revision, setRevision] = useState(0)
  const roster = useApiQuery(listMedicalHorses, token, { id: health, search: search.trim(), page, enabled: tab === 'horses' })
  const queue = useApiQuery(listTreatmentQueue, token)
  const schedule = useApiQuery(getRoutineExamSchedule, token, { enabled: tab === 'routine' })
  const horses = roster.data?.items ?? []

  function choose(id, slot) {
    setMessage('')
    setSelection(['DUE', 'OVERDUE'].includes(slot?.status) ? { id: String(id), action: 'routine', slot } : { id: String(id) })
  }

  function closeForm() {
    setSelection({ id: selection.id })
  }

  function saved(summary) {
    closeForm()
    setMessage(summary)
    roster.reload()
    queue.reload()
    schedule.reload()
    setRevision((value) => value + 1)
  }

  return (
    <div className="vet-medical-workspace">
      <DashboardHeading title="Khám và điều trị" description="Chọn ngựa để ghi kết quả khám, theo dõi điều trị và xem lịch sử y tế." />
      <nav className="vet-actions" aria-label="Mục y tế">
        {[['horses', 'Ngựa trong CLB'], ['queue', 'Theo dõi điều trị'], ['routine', 'Lịch khám định kỳ']].map(([value, label]) => (
          <button type="button" className={`vet-button${tab === value ? ' vet-primary' : ''}`} aria-pressed={tab === value} key={value} onClick={() => setTab(value)}>{label}</button>
        ))}
      </nav>
      {message && <p className="vet-message" role="status">{message}</p>}
      <div className="vet-medical-columns" data-detail={Boolean(selection.id)}>
        <section className="vet-panel">
          <header className="vet-panel-header"><h2>{tab === 'queue' ? 'Hàng chờ điều trị' : tab === 'routine' ? 'Lịch khám trong tuần' : 'Danh sách ngựa'}</h2></header>
          {tab === 'horses' && <div className="vet-medical-stack">
            <div className="vet-medical-fields">
              <label className="vet-field">Tìm tên hoặc mã ngựa<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} /></label>
              <label className="vet-field">Sức khỏe<select value={health} onChange={(event) => { setHealth(event.target.value); setPage(0) }}>
                <option value="">Tất cả</option>{Object.entries(horseHealthStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
            </div>
            <QueryNotice query={roster} empty={!horses.length && 'Không tìm thấy ngựa.'} />
            <HorseRows horses={horses} selected={selection.id} onSelect={choose} />
            {roster.data?.totalPages > 1 && <VetPagination page={page + 1} totalPages={roster.data.totalPages} onPage={(next) => setPage(next - 1)} />}
          </div>}
          {tab === 'queue' && <div className="vet-medical-stack">
            <QueryNotice query={queue} empty={!queue.data?.length && 'Không có ngựa chờ theo dõi điều trị.'} />
            <HorseRows horses={queue.data ?? []} selected={selection.id} onSelect={choose} />
          </div>}
          {tab === 'routine' && <RoutineSchedule query={schedule} focus={focus} onSelect={choose} />}
        </section>
        {selection.id && <HorseMedicalDetail key={selection.id} token={token} selection={selection} queue={queue} revision={revision}
          onEdit={(action) => setSelection({ id: selection.id, action })} onClose={closeForm} onSaved={saved} />}
      </div>
    </div>
  )
}
