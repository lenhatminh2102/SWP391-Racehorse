import InjuryMap from './InjuryMap.jsx'
import MedicationSchedule from './MedicationSchedule.jsx'
import { readInjuries } from './injuryLocations.js'
import { useEffect, useRef, useState } from 'react'
import { getHorseMedicalHistory, horseHealthStatuses } from '../../../client-api/horseService.js'
import { addMedicalNote, listInjuryLocations, updateMedicalRecord } from '../../../client-api/medicalRecordsService.js'
import { VetDialog, VetIcon, VetPagination } from '../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { MedicalError, QueryNotice } from './MedicalFeedback.jsx'
import { mayEditRecord, medicalDate, vnd } from './medicalRules.js'

const types = { ADMISSION: 'Khám nhập chuồng', ROUTINE: 'Khám định kỳ', FOLLOW_UP: 'Tái khám', INCIDENT: 'Khám sự cố' }
const levels = { MILD: 'Nhẹ', MODERATE: 'Vừa', SEVERE: 'Nặng' }

async function loadHistory(options) {
  const incidentId = options.search
  if (!incidentId) return getHorseMedicalHistory(options)
  let page = 0
  while (true) {
    const result = await getHorseMedicalHistory({ ...options, page })
    const record = result.items.find((entry) => String(entry.incidentId) === incidentId)
    if (record) return { items: [record], latest: page === 0 && record === result.items[0] }
    if (++page >= result.totalPages) return { items: [] }
  }
}

function RecordDialog({ token, user, entry, action, latest, onClose, onSaved }) {
  const initial = readInjuries(entry)
  const [selected, setSelected] = useState(initial.selected)
  const [severity, setSeverity] = useState(entry.severity ?? '')
  const editing = action === 'edit'
  const routine = entry.examType === 'ROUTINE'
  const showMap = initial.selected.length > 0 || (routine && (entry.healthStatus === 'INJURED' || initial.selected.length > 0))
  const locations = useApiQuery(listInjuryLocations, token, { enabled: editing && showMap })
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const sending = useRef(false)
  const canChangeSeverity = latest && !entry.recovered && !routine && entry.examType !== 'ADMISSION' && initial.selected.length > 0

  async function submit(event) {
    event.preventDefault()
    if (sending.current || uncertain) return
    if (editing && !mayEditRecord(user, entry, Date.now())) {
      setUncertain(true)
      return setError(new Error('Đã hết hạn sửa phiếu. Hãy thêm ghi chú theo dõi.'))
    }
    const form = new FormData(event.currentTarget)
    if (editing && showMap) {
      if (entry.incidentId != null && !form.get('symptoms').trim()) return setError(new Error('Nhập triệu chứng.'))
      if (!routine && !selected.length) return setError(new Error('Chọn ít nhất một vị trí chấn thương.'))
    }
    const body = editing ? Object.fromEntries([...form].map(([key, value]) => [key, value.trim()])
      .filter(([key, value]) => value !== (entry[key] ?? '') && (key !== 'followUpDate' || value))) : { note: form.get('note').trim() }
    if (editing && showMap && JSON.stringify(selected) !== JSON.stringify(entry.injuryLocations ?? [])) {
      body.injuryLocations = selected
    }
    if (!editing && !body.note) return setError(new Error('Nhập nội dung ghi chú.'))
    if (editing && !Object.keys(body).length) return setError(new Error('Chưa có nội dung thay đổi.'))
    sending.current = true
    setPending(true)
    setError(null)
    try {
      await (editing ? updateMedicalRecord : addMedicalNote)({ id: entry.id, token, body })
      onSaved()
    } catch (requestError) {
      setError(requestError)
      if (requestError.status === 409 || !requestError.status || requestError.status >= 500) setUncertain(true)
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  function close() {
    if (!sending.current) onClose(uncertain)
  }

  return <VetDialog title={editing ? 'Sửa nội dung bệnh án' : 'Thêm ghi chú'} onClose={close}>
    <form onSubmit={submit}>
      <fieldset className="vet-medical-form" disabled={pending || uncertain}>
        {editing ? <>
          <label className="vet-field">Triệu chứng<textarea name="symptoms" defaultValue={initial.symptoms} maxLength={1000} required={entry.incidentId != null} /></label>
          <label className="vet-field">{routine ? 'Ghi chú' : 'Chẩn đoán'}<textarea name="diagnosis" defaultValue={initial.diagnosis} maxLength={1000} required={!routine || !selected.length} /></label>
          <label className="vet-field">Phác đồ<textarea name="treatmentPlan" defaultValue={entry.treatmentPlan ?? ''} maxLength={1000} /></label>
          {showMap && <>
            <QueryNotice query={locations} />
            <InjuryMap routine={routine} locations={[...new Set([...(locations.data ?? []), ...initial.selected])]} selected={selected} onChange={setSelected} />
          </>}
          {canChangeSeverity && <label className="vet-field">Mức độ<select name="severity" value={severity} onChange={(event) => setSeverity(event.target.value)}>
            <option value="" disabled>Chọn mức độ</option>{Object.entries(levels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>}
          {canChangeSeverity && severity !== entry.severity && ['MODERATE', 'SEVERE'].includes(severity) &&
            <p className="vet-medical-impact">Lượt đăng ký đua còn hiệu lực của giải chưa diễn ra sẽ bị hủy.{severity === 'SEVERE' && ' Khóa tập sẽ hủy buổi Vừa/Nặng từ hôm nay.'}</p>}
          {latest && !entry.recovered && <label className="vet-field">Ngày tái khám
            <input name="followUpDate" type="date" min={getOwnerToday()} defaultValue={entry.followUpDate >= getOwnerToday() ? entry.followUpDate : ''} />
          </label>}
        </> : <label className="vet-field">Ghi chú<textarea name="note" maxLength={1000} rows={3} required /></label>}
      </fieldset>
      <MedicalError error={error} />
      {uncertain && <p role="alert">Quay lại và kiểm tra bệnh án trước khi thử lại.</p>}
      <div className="vet-actions">
        <button type="button" className="vet-button" disabled={pending} onClick={close}>Quay lại</button>
        <button type="submit" className="vet-button vet-primary" disabled={pending || uncertain}>{pending ? 'Đang lưu…' : 'Lưu'}</button>
      </div>
    </form>
  </VetDialog>
}

export function ExamFacts({ entry, injuries = readInjuries(entry), horseId, token }) {
  const health = entry.admissionHealth
  const facts = [
    ['Sức khỏe', horseHealthStatuses[entry.healthStatus]], ['Triệu chứng', injuries.symptoms],
    ['Chẩn đoán', injuries.diagnosis], ['Phác đồ', entry.treatmentPlan], ['Đơn thuốc ghi trước đây', entry.prescription],
    ['Chỉ định Groom', entry.groomChecklist?.join(' · ')],
    ['Vị trí chấn thương', injuries.selected.join(', ')], ['Mức độ', levels[entry.severity]], ['Tái khám', medicalDate(entry.followUpDate)],
    ['Hồi phục', entry.recovered ? 'Đã xác nhận' : null], ['Phí khám', entry.examFee == null ? null : vnd.format(entry.examFee)],
    ['Cân nặng', entry.weightKg == null ? null : `${entry.weightKg} kg`],
    ['Nhịp tim', health?.heartRateBpm && `${health.heartRateBpm} bpm`],
    ['Nhịp thở', health?.respiratoryRate && `${health.respiratoryRate} lần/phút`],
    ['Thân nhiệt', health?.temperatureC && `${health.temperatureC} °C`],
    ['Tiêm phòng gần nhất', medicalDate(health?.lastVaccinationDate)], ['Tẩy giun gần nhất', medicalDate(health?.lastDewormingDate)], ['Chăm sóc móng gần nhất', medicalDate(health?.lastFarrierDate)],
  ]
  return <>
    <dl className="vet-medical-entry-facts">{facts.filter(([, value]) => value != null && value !== '').map(([label, value]) => (
      <div key={label} className={['Triệu chứng', 'Chẩn đoán', 'Phác đồ', 'Đơn thuốc ghi trước đây'].includes(label) ? 'tw:col-span-full' : undefined}><dt>{label}</dt><dd>{value}</dd></div>
    ))}</dl>
    {injuries.selected.length > 0 && <InjuryMap selected={injuries.selected} />}
    {entry.medicines?.length > 0 && <section><h4>Thuốc đã kê</h4><ul>{entry.medicines.map((medicine) => <li key={medicine.supplyId}>
      {medicine.name} · {medicine.quantity} {medicine.unit} · {medicine.dosage} · {medicine.durationDays} ngày
      {medicine.instructions && <p>{medicine.instructions}</p>}
      <MedicationSchedule horseId={horseId} token={token} medicine={medicine} />
    </li>)}</ul></section>}
    {entry.notes?.length > 0 && <section><h4>Ghi chú theo dõi</h4><ul>{entry.notes.map((note) => <li key={note.id}>
      <strong>{note.vetName}</strong><small>{medicalDate(note.createdAt)}</small><p className="tw:whitespace-pre-wrap">{note.note}</p>
    </li>)}</ul></section>}
  </>
}

export default function MedicalHistory({ horseId, token, user, incidentId, onChange, title = 'Lịch sử bệnh án', allowWeightFilter = false, showFirstExam = false }) {
  const [page, setPage] = useState(0)
  const [weightsOnly, setWeightsOnly] = useState(false)
  const [dialog, setDialog] = useState(null)
  const query = useApiQuery(loadHistory, token, { id: horseId, search: incidentId, page, weightsOnly })
  const items = query.data?.items ?? []
  // The API orders records by exam date and then ID, both descending.
  const lastPage = Math.max(0, (query.data?.totalPages ?? 1) - 1)
  const oldest = useApiQuery(getHorseMedicalHistory, token, {
    id: horseId, page: lastPage, enabled: showFirstExam && lastPage !== page && items.length > 0,
  })
  const first = showFirstExam && (page === lastPage ? items : oldest.data?.items)?.at(-1)
  const vet = user?.role === 'VETERINARIAN'
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!vet) return
    const timer = window.setInterval(() => setNow(Date.now()), 30000)
    return () => window.clearInterval(timer)
  }, [vet])

  function refresh() {
    setDialog(null)
    query.reload()
    onChange?.()
  }

  return <section className="vet-panel">
    <header className="vet-panel-header"><h3><VetIcon name="clipboard" />{title}</h3>
      {query.data?.totalItems != null && <span className="vet-badge">{query.data.totalItems} phiếu</span>}
    </header>
    <div className="vet-medical-stack">
      {allowWeightFilter && <label><input type="checkbox" checked={weightsOnly}
        onChange={(event) => { setWeightsOnly(event.target.checked); setPage(0) }} /> Chỉ xem lần có cân nặng</label>}
      {incidentId && <p>Sự cố #{incidentId}</p>}
      <QueryNotice query={query} empty={!items.length && 'Chưa có bệnh án phù hợp.'} />
      {showFirstExam && <QueryNotice query={oldest} />}
      {first && <div className="vet-first-exam">
        <h4>Phiếu khám đầu tiên · #{first.id}</h4>
        <p>{types[first.examType] ?? 'Khám thú y'} · {medicalDate(first.examDate)}</p>
        <dl className="vet-medical-entry-facts">
          <div><dt>Bác sĩ khám</dt><dd>{first.vetName || 'Chưa có thông tin'}</dd></div>
          <div><dt>Chẩn đoán</dt><dd>{readInjuries(first).diagnosis || 'Chưa ghi chẩn đoán'}</dd></div>
        </dl>
        <details className="vet-medical-entry">
          <summary><strong>Xem đầy đủ phiếu đầu tiên</strong><VetIcon name="chevronDown" /></summary>
          <ExamFacts entry={first} injuries={readInjuries(first)} horseId={horseId} token={token} />
        </details>
      </div>}
      {showFirstExam && items.length > 0 && <h4>Tất cả phiếu khám · Mới nhất trước</h4>}
      {items.map((entry, index) => {
        const canEdit = mayEditRecord(user, entry, now)
        const latest = incidentId ? query.data.latest : page === 0 && index === 0 && !weightsOnly
        const injuries = readInjuries(entry)
        return <details className="vet-medical-entry" key={entry.id} open={incidentId ? true : undefined}>
          <summary>
            <span className="vet-row-symbol"><VetIcon name={entry.examType === 'INCIDENT' ? 'bell' : 'cross'} /></span>
            <span className="vet-row-main"><strong>{types[entry.examType] ?? 'Khám thú y'} #{entry.id}</strong>
              <small>{[medicalDate(entry.examDate), entry.vetName].filter(Boolean).join(' · ')}</small>
              {showFirstExam && <small>Chẩn đoán · {injuries.diagnosis || 'Chưa ghi chẩn đoán'}</small>}
            </span>
            {injuries.selected.length > 0 && <span className="vet-badge" data-tone="injured">Chấn thương 3D</span>}
            {entry.weightKg != null && <span className="vet-badge">{entry.weightKg} kg</span>}
            <VetIcon name="chevronDown" />
          </summary>
          <ExamFacts entry={entry} injuries={injuries} horseId={horseId} token={token} />
          {vet && <div className="vet-actions">
            {canEdit && <button type="button" className="vet-button" onClick={() => setDialog({ entry, action: 'edit', latest })}><VetIcon name="edit" />Sửa phiếu</button>}
            <button type="button" className="vet-button" onClick={() => setDialog({ entry, action: 'note', latest })}><VetIcon name="plus" />Thêm ghi chú</button>
          </div>}
        </details>
      })}
      {query.data?.totalPages > 1 && <VetPagination page={page + 1} totalPages={query.data.totalPages} onPage={(next) => setPage(next - 1)} />}
    </div>
    {dialog && <RecordDialog {...dialog} token={token} user={user} onSaved={refresh} onClose={(reload) => reload ? refresh() : setDialog(null)} />}
  </section>
}
