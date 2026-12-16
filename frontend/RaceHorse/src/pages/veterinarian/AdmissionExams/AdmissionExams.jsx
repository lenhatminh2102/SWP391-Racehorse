import { useEffect, useId, useRef, useState } from 'react'
import { admissionShiftLabels, decideAdmissionExam, getAdmission, getAdmissionExamQueue, recordAdmissionExam } from '../../../../api/admissionService.js'
import { horseHealthStatuses as healthLabels, horseDocumentTypes as documentLabels, listHorseDocuments } from '../../../../api/horseService.js'
import { VetDialog, VetIcon, VetPagination } from '../../../components/ui/VetControls.jsx'
import { HorsePhoto } from '../../../features/medical/MedicalFeedback.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { MedicalError } from '../../../features/medical/MedicalFeedback.jsx'
import { getOwnerToday } from '../../horse-owner/horseDates.js'
import { HorseDocumentLink } from '../../horse-owner/MyHorses/HorseRecords.jsx'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths } from '../../../routes/workspaceRoutes.js'
import { useDashboardNavigation } from '../../../routes/dashboardNavigation.js'
import { formatExamDay, getExamStatus } from './examStatus.js'
import './AdmissionExams.css'
import '../MedicalRecords/MedicalWorkspace.css'

const feeFormat = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const weightFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

function decisionLabel(value) {
  if (value == null) return 'Chờ kết luận'
  return value ? 'Đủ điều kiện nhập chuồng' : 'Chưa đủ điều kiện nhập chuồng'
}

function AdmissionDecisionField({ required = false, disabled }) {
  const id = useId()
  const [decision, setDecision] = useState('')

  return (
    <div className="vet-admission-decision">
      <label className="vet-field" htmlFor={id}>Kết luận nhập chuồng</label>
      <select id={id} name="approvedForAdmission" value={decision} required={required}
        disabled={disabled} aria-describedby={`${id}-hint`} onChange={(event) => setDecision(event.target.value)}>
        <option value="" disabled={required}>{required ? 'Chọn kết luận' : 'Kết luận sau'}</option>
        <option value="true">{decisionLabel(true)}</option>
        <option value="false">{decisionLabel(false)}</option>
      </select>
      <p id={`${id}-hint`} className={decision === 'false' ? 'vet-message vet-error' : undefined} aria-live="polite">
        {decision === 'false'
          ? 'Khi lưu, hệ thống sẽ từ chối hồ sơ và trả ô chuồng đã giữ.'
          : decision === 'true'
            ? 'Quản lý sẽ tiếp tục bước tiếp nhận ngựa.'
            : 'Hồ sơ tiếp tục nằm trong danh sách chờ cho đến khi có kết luận.'}
      </p>
    </div>
  )
}

function ExamForm({ busy, onSubmit }) {
  function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const diagnosis = fields.get('diagnosis').trim()
    if (!diagnosis) {
      const input = event.currentTarget.elements.namedItem('diagnosis')
      input.setCustomValidity('Vui lòng nhập chẩn đoán.')
      input.reportValidity()
      return
    }
    const decision = fields.get('approvedForAdmission')
    onSubmit({
      symptoms: fields.get('symptoms').trim() || null,
      diagnosis,
      healthStatus: fields.get('healthStatus'),
      fitForTraining: fields.get('fitForTraining') === 'true',
      weightKg: fields.get('weightKg') === '' ? null : Number(fields.get('weightKg')),
      heartRateBpm: Number(fields.get('heartRateBpm')),
      respiratoryRate: Number(fields.get('respiratoryRate')),
      temperatureC: Number(fields.get('temperatureC')),
      lastVaccinationDate: fields.get('lastVaccinationDate') || null,
      lastDewormingDate: fields.get('lastDewormingDate') || null,
      lastFarrierDate: fields.get('lastFarrierDate') || null,
      examFee: fields.get('examFee') === '' ? null : Number(fields.get('examFee')),
      approvedForAdmission: decision === '' ? null : decision === 'true',
    })
  }

  return (
    <form className="vet-admission-section" onSubmit={submit}>
      <h3><VetIcon name="cross" />Ghi kết quả khám</h3>
      <div className="vet-medical-fields">
        <label className="vet-field">Triệu chứng<textarea name="symptoms" maxLength={1000} /></label>
        <label className="vet-field">Chẩn đoán<textarea name="diagnosis" required maxLength={1000}
          onChange={(event) => event.currentTarget.setCustomValidity('')} /></label>
      </div>
      <div className="vet-medical-fields">
        <label className="vet-field">Tình trạng sức khỏe
          <select name="healthStatus" defaultValue="" required>
            <option value="" disabled>Chọn tình trạng</option>
            {Object.entries(healthLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="vet-field">Có thể tập luyện
          <select name="fitForTraining" defaultValue="" required>
            <option value="" disabled>Chọn đánh giá</option>
            <option value="true">Có</option>
            <option value="false">Không</option>
          </select>
        </label>
      </div>
      <h4>Sinh hiệu và cân nặng</h4>
      <div className="vet-medical-fields vet-vitals">
        <label className="vet-field">Cân nặng (kg)<input type="number" name="weightKg" min={50} max={1500} step="0.1" required /></label>
        <label className="vet-field">Nhịp tim (bpm)<input type="number" name="heartRateBpm" min="20" max="250" step="1" required /></label>
        <label className="vet-field">Nhịp thở (lần/phút)<input type="number" name="respiratoryRate" min="4" max="150" step="1" required /></label>
        <label className="vet-field">Thân nhiệt (°C)<input type="number" name="temperatureC" min="35" max="42" step=".1" required /></label>
      </div>
      <h4>Lịch chăm sóc gần nhất</h4>
      <div className="vet-medical-fields">
        <label className="vet-field">Tiêm phòng gần nhất<input type="date" name="lastVaccinationDate" max={getOwnerToday()} /></label>
        <label className="vet-field">Tẩy giun gần nhất<input type="date" name="lastDewormingDate" max={getOwnerToday()} /></label>
        <label className="vet-field">Chăm sóc móng gần nhất<input type="date" name="lastFarrierDate" max={getOwnerToday()} /></label>
      </div>
      <label className="vet-field">Phí khám (VNĐ)<input type="number" name="examFee" min={0} step="1" /></label>
      <AdmissionDecisionField disabled={busy} />
      <div className="vet-actions"><button className="vet-button vet-primary" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu kết quả khám'}</button></div>
    </form>
  )
}

function ExamResult({ busy, exam, canDecide, awaitingAdmission, onDecide }) {
  return (
    <section className="vet-admission-section" aria-label="Kết quả khám">
      <h3><VetIcon name="cross" />Kết quả khám</h3>
      <dl className="vet-admission-facts">
        <div><dt>Bác sĩ thú y</dt><dd>{exam.vetName} · {formatExamDay(exam.examDate)}</dd></div>
        <div><dt>Triệu chứng</dt><dd>{exam.symptoms || 'Chưa ghi nhận'}</dd></div>
        <div><dt>Chẩn đoán</dt><dd>{exam.diagnosis}</dd></div>
        <div><dt>Tình trạng sức khỏe</dt><dd>{healthLabels[exam.healthStatus] || 'Chưa cập nhật'}</dd></div>
        <div><dt>Có thể tập luyện</dt><dd>{exam.fitForTraining ? 'Có' : 'Không'}</dd></div>
        {exam.weightKg != null && <div><dt>Cân nặng</dt><dd>{weightFormat.format(exam.weightKg)} kg</dd></div>}
        {exam.admissionHealth?.heartRateBpm != null && <div><dt>Sinh hiệu</dt><dd>
          {exam.admissionHealth.heartRateBpm} bpm · {exam.admissionHealth.respiratoryRate} lần/phút · {exam.admissionHealth.temperatureC} °C
        </dd></div>}
        {[
          ['Tiêm phòng gần nhất', exam.admissionHealth?.lastVaccinationDate],
          ['Tẩy giun gần nhất', exam.admissionHealth?.lastDewormingDate],
          ['Chăm sóc móng gần nhất', exam.admissionHealth?.lastFarrierDate],
        ].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{formatExamDay(value)}</dd></div>)}
        {exam.examFee != null && <div><dt>Phí khám</dt><dd>{feeFormat.format(exam.examFee)}</dd></div>}
        <div><dt>Kết luận nhập chuồng</dt><dd>{decisionLabel(exam.approvedForAdmission)}</dd></div>
      </dl>
      {awaitingAdmission && <p>Quản lý có thể tiếp tục nhận ngựa vào chuồng.</p>}
      {canDecide && <form onSubmit={(event) => {
        event.preventDefault()
        const decision = new FormData(event.currentTarget).get('approvedForAdmission')
        onDecide(decision === 'true')
      }}>
        <AdmissionDecisionField required disabled={busy} />
        <div className="vet-actions">
          <button className="vet-button vet-primary" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu kết luận'}</button>
        </div>
      </form>}
    </section>
  )
}

function AdmissionDocuments({ admissionId, horseId, documents, token }) {
  const horseDocuments = useApiQuery(listHorseDocuments, token, { id: horseId, enabled: horseId != null })
  const files = [
    ...(documents || []).map((item) => ({ ...item, fileName: item.originalName, admissionId, source: 'ADMISSION' })),
    ...(horseDocuments.data || []).filter((item) => item.source !== 'ADMISSION'),
  ]

  return (
    <section className="vet-admission-section" aria-label="Giấy tờ đính kèm">
      <h3><VetIcon name="clipboard" />Giấy tờ đính kèm</h3>
      {files.length > 0 && (
        <ul className="vet-admission-documents">
          {files.map((file) => (
            <li key={`${file.source || 'HORSE'}:${file.id}`}>
              <span><strong>{documentLabels[file.docType] || 'Giấy tờ'}</strong><br />{file.fileName}</span>
              <HorseDocumentLink file={file} token={token} className="vet-button">Tải xuống</HorseDocumentLink>
            </li>
          ))}
        </ul>
      )}
      {horseDocuments.loading && <p role="status">Đang tải giấy tờ ngựa…</p>}
      {horseDocuments.error && <p className="vet-message vet-error" role="alert">{horseDocuments.error.message} <button className="vet-button" type="button" onClick={horseDocuments.reload}>Thử lại</button></p>}
      {!files.length && !horseDocuments.loading && !horseDocuments.error && <p>Hồ sơ chưa có giấy tờ đính kèm.</p>}
    </section>
  )
}

function AdmissionHistory({ medicalHistory, previousRaces }) {
  return (
    <section className="vet-admission-section" aria-label="Tiền sử và thành tích">
      <h3><VetIcon name="horse" />Tiền sử và thành tích</h3>
      <dl className="vet-admission-facts">
        <div><dt>Bệnh sử do chủ ngựa khai</dt><dd>{medicalHistory?.trim() || 'Chưa khai báo'}</dd></div>
      </dl>
      <h4>Thành tích thi đấu trước đây</h4>
      {previousRaces?.length ? (
        <ul className="vet-admission-races">
          {previousRaces.map((race) => {
            const details = [
              race.raceDate && formatExamDay(race.raceDate),
              race.racecourse,
              race.distanceM != null && `${weightFormat.format(race.distanceM)} m`,
              race.finishPosition != null && `Hạng ${race.finishPosition}`,
              race.prizeAmount != null && `Tiền thưởng ${feeFormat.format(race.prizeAmount)}`,
            ].filter(Boolean).join(' · ')
            return <li key={race.id}><strong>{race.raceName}</strong>{details && <p>{details}</p>}</li>
          })}
        </ul>
      ) : <p>Chưa khai báo thành tích thi đấu.</p>}
    </section>
  )
}

function AdmissionExamDialog({ entry, token, onClose, onSaved }) {
  const [detail, setDetail] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const feedback = useRef(null)
  const { id } = entry

  useEffect(() => {
    const controller = new AbortController()
    getAdmission(id, { token, signal: controller.signal }).then((response) => {
      if (!controller.signal.aborted) setDetail(response)
    }).catch((requestError) => {
      if (!controller.signal.aborted) setLoadError(requestError.message || 'Không tải được hồ sơ nhập chuồng.')
    })
    return () => controller.abort()
  }, [id, token, loadAttempt])

  useEffect(() => {
    if (message || error) feedback.current?.focus()
  }, [message, error])

  function reloadDetail() {
    setDetail(null)
    setLoadError('')
    setError(null)
    setMessage('')
    setLoadAttempt((count) => count + 1)
    onSaved()
  }

  async function saveResult(request, payload, successMessage) {
    if (busy) return
    setBusy(true)
    setError(null)
    setMessage('')
    try {
      const saved = await request(id, payload, token)
      setDetail((current) => ({
        ...saved,
        previousRaces: saved.previousRaces ?? current?.previousRaces,
      }))
      setMessage(saved.exam?.approvedForAdmission == null ? 'Đã lưu kết quả khám. Hồ sơ đang chờ kết luận.' : successMessage)
      onSaved()
    } catch (requestError) {
      setError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const title = detail?.horse?.name || entry.horse?.name || `Hồ sơ #${id}`
  const exam = detail?.exam
  const scheduled = detail?.status === 'SCHEDULED'
  const todayISO = getOwnerToday()
  const arrived = detail?.arrivalDate && detail.arrivalDate <= todayISO
  const canRecord = scheduled && detail.papersChecked && arrived
  const recheck = error && (error.status === 409 || !error.status || error.status >= 500)

  return (
    <VetDialog title={title} onClose={() => { if (!busy) onClose() }}>
      <div className="vet-admission-detail">
        {loadError && <div className="vet-admission-section">
          <p className="vet-message vet-error" role="alert">{loadError}</p>
          <button type="button" className="vet-button" onClick={reloadDetail}>Thử lại</button>
        </div>}
        {!detail && !loadError && <p role="status">Đang tải hồ sơ…</p>}
        {detail && <>
          <div className="tw:flex tw:items-center tw:gap-3">
            <HorsePhoto horse={detail.horse} />
            <strong>Hồ sơ nhập chuồng #{id}</strong>
          </div>
          <dl className="vet-admission-facts">
            <div><dt>Mã ngựa</dt><dd>{detail.horse?.code || 'Chưa cấp mã'}</dd></div>
            <div><dt>Chủ ngựa</dt><dd>{detail.owner?.fullName || 'Chưa cập nhật'}</dd></div>
            <div><dt>Ngày hẹn</dt><dd>{formatExamDay(detail.arrivalDate)}</dd></div>
            {detail.shiftType && <div><dt>Buổi khám</dt><dd>{admissionShiftLabels[detail.shiftType]}</dd></div>}
            <div><dt>Giấy tờ gốc</dt><dd><span className="vet-badge" data-tone={detail.papersChecked ? 'ready' : 'watch'}>{detail.papersChecked ? 'Đã đối chiếu' : 'Chờ đối chiếu'}</span></dd></div>
            <div><dt>Trạng thái hồ sơ</dt><dd>{detail.statusLabel || 'Chưa cập nhật'}</dd></div>
            {detail.horse?.breedLabel && <div><dt>Giống ngựa</dt><dd>{detail.horse.breedLabel}</dd></div>}
            {detail.horse?.microchipId && <div><dt>Microchip</dt><dd>{detail.horse.microchipId}</dd></div>}
            {detail.horse?.weightKg != null && <div><dt>Cân nặng</dt><dd>{weightFormat.format(detail.horse.weightKg)} kg</dd></div>}
            {detail.decisionReason && <div><dt>Lý do xử lý hồ sơ</dt><dd>{detail.decisionReason}</dd></div>}
          </dl>
          <AdmissionHistory medicalHistory={detail.horse?.declaredMedicalHistory} previousRaces={detail.previousRaces} />
          <AdmissionDocuments admissionId={id} horseId={detail.horse?.id} token={token} documents={detail.documents} />
          {message && <p ref={feedback} tabIndex={-1} className="vet-message" role="status">{message}</p>}
          {detail.warnings?.map((warning) => <p className="vet-message vet-error" key={warning}>{warning}</p>)}
          {error && <div className="vet-admission-section" ref={feedback} tabIndex={-1}>
            <MedicalError error={error} />
            {recheck && <button type="button" className="vet-button" onClick={reloadDetail}>Tải lại hồ sơ</button>}
          </div>}
          {recheck ? <p>Kiểm tra lại hồ sơ trước khi gửi kết quả mới.</p> : exam ? (
            <ExamResult exam={exam} busy={busy} canDecide={scheduled && exam.approvedForAdmission == null}
              awaitingAdmission={scheduled && exam.approvedForAdmission === true}
              onDecide={(decision) => saveResult(decideAdmissionExam, decision, 'Đã lưu kết luận nhập chuồng.')} />
          ) : canRecord ? (
            <ExamForm busy={busy} onSubmit={(body) => saveResult(recordAdmissionExam, body, 'Đã lưu kết quả khám.')} />
          ) : <p>{scheduled
            ? (arrived ? 'Chờ quản lý đối chiếu giấy tờ gốc trước khi khám.' : 'Có thể ghi kết quả khám từ ngày hẹn.')
            : 'Hồ sơ chưa có kết quả khám.'}</p>}
        </>}
      </div>
    </VetDialog>
  )
}

const examStages = [
  { id: '', label: 'Ca được giao', icon: 'clipboard', empty: 'Chưa có ca khám được giao.' },
  { id: 'WAITING_EXAM', label: 'Chờ khám', icon: 'cross', empty: 'Không có ca chờ khám.' },
  { id: 'WAITING_CONCLUSION', label: 'Chờ kết luận', icon: 'edit', empty: 'Không có ca chờ kết luận.' },
]

function loadExamQueue({ id: stage, page = 0, token, signal }) {
  return getAdmissionExamQueue(page, { stage, token, signal })
}

export default function AdmissionExams({ session, admissionId }) {
  const { navigate } = useDashboardNavigation()
  const { token } = session
  const [page, setPage] = useState(0)
  const [stage, setStage] = useState('')
  const [selection, setSelection] = useState(() => admissionId == null ? null : { id: admissionId })
  const all = useApiQuery(loadExamQueue, token, { id: '', keepPreviousData: true })
  const waitingExam = useApiQuery(loadExamQueue, token, { id: 'WAITING_EXAM', keepPreviousData: true })
  const waitingConclusion = useApiQuery(loadExamQueue, token, { id: 'WAITING_CONCLUSION', keepPreviousData: true })
  const firstPages = { '': all, WAITING_EXAM: waitingExam, WAITING_CONCLUSION: waitingConclusion }
  const firstPage = firstPages[stage]
  const currentPage = Math.min(page, Math.max(0, (firstPage.data?.totalPages ?? 1) - 1))
  const nextPage = useApiQuery(loadExamQueue, token, { id: stage, page: currentPage, enabled: currentPage > 0 })
  const queue = currentPage === 0 ? firstPage : nextPage
  const items = queue.data?.items ?? []
  const selectedStage = examStages.find(({ id }) => id === stage)
  const today = getOwnerToday()

  function refreshQueue() {
    all.reload()
    waitingExam.reload()
    waitingConclusion.reload()
    if (currentPage > 0) {
      nextPage.reload()
      setPage(currentPage)
    }
  }

  return <div className="dashboard-overview vet-admissions-page">
    <DashboardHeading title="Khám nhập chuồng" description="Theo dõi lịch hẹn và xử lý các ca khám được giao."
      controls={<div className="dashboard-date"><VetIcon name="calendar" /><div><span>Hôm nay</span><time dateTime={today}>{formatExamDay(today)}</time></div></div>}>
      <button className="vet-button" type="button" onClick={refreshQueue} disabled={queue.loading}>Tải lại danh sách</button>
    </DashboardHeading>
    <div className="vet-queue-filters" role="group" aria-label="Lọc ca khám nhập chuồng">
      {examStages.map(({ id, label, icon }) => (
        <button className="vet-queue-filter" type="button" key={id} aria-controls="vet-exam-queue" aria-pressed={stage === id} onClick={() => { setStage(id); setPage(0) }}>
          <span className="vet-queue-filter-label">{label}</span>
          <span className="vet-queue-filter-count">{firstPages[id].data?.totalItems ?? '—'}</span>
          <span className="vet-queue-filter-icon"><VetIcon name={icon} /></span>
        </button>
      ))}
    </div>
    <section className="vet-panel" id="vet-exam-queue" aria-labelledby="vet-exam-queue-title" aria-busy={queue.loading}>
      <header className="vet-panel-header">
        <h2 id="vet-exam-queue-title">Danh sách chờ xử lý</h2>
        <span className="vet-queue-summary">{selectedStage.label}{queue.data?.totalItems != null && ` (${queue.data.totalItems})`}</span>
      </header>
      {queue.loading && !queue.data && <p className="vet-empty" role="status">Đang tải danh sách chờ khám…</p>}
      {queue.error && <div className="vet-empty"><p className="vet-message vet-error" role="alert">{queue.error.message || 'Không tải được danh sách chờ khám.'}</p></div>}
      {queue.data && items.length === 0 && <div className="vet-queue-empty" role="status">
        <span className="vet-queue-empty-icon"><VetIcon name={selectedStage.icon} /></span>
        <p>{selectedStage.empty}</p>
      </div>}
      {items.length > 0 && <>
        <div className="vet-queue-columns" aria-hidden="true"><span>Ngựa</span><span>Chủ ngựa</span><span>Lịch hẹn</span><span>Trạng thái</span><span /></div>
        <ul className="vet-admission-queue">
          {items.map((entry) => {
            const status = getExamStatus(entry)
            return <li key={entry.id}>
              <div className="vet-queue-horse">
                <HorsePhoto horse={entry.horse} />
                <div><strong>{entry.horse?.name || `Hồ sơ #${entry.id}`}</strong><small>{entry.horse?.code || 'Chưa cấp mã'}</small></div>
              </div>
              <div><small className="vet-queue-mobile-label">Chủ ngựa</small>{entry.owner?.fullName || 'Chưa cập nhật'}</div>
              <div><small className="vet-queue-mobile-label">Lịch hẹn</small>{formatExamDay(entry.arrivalDate)}
                {entry.shiftType && <small>{admissionShiftLabels[entry.shiftType]}</small>}
              </div>
              <span className="vet-badge" data-tone={status.tone}>{status.label}</span>
              <button className="vet-button" type="button" onClick={() => setSelection(entry)} aria-label={`Mở hồ sơ ${entry.horse?.name || `#${entry.id}`}`}>Mở hồ sơ <VetIcon name="chevronRight" /></button>
            </li>
          })}
        </ul>
      </>}
      {queue.data?.totalPages > 1 && <VetPagination
        label="Phân trang danh sách chờ khám"
        page={queue.data.page + 1}
        totalPages={queue.data.totalPages}
        onPage={(selectedPage) => setPage(selectedPage - 1)}
      />}
    </section>
    {selection && <AdmissionExamDialog entry={selection} token={token} onSaved={refreshQueue} onClose={() => {
      if (admissionId != null) navigate(medicalPaths.admissions, { replace: true })
      else setSelection(null)
    }} />}
  </div>
}
