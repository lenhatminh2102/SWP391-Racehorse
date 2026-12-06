import { useEffect, useState } from 'react'
import { decideAdmissionExam, downloadAdmissionDocument, getAdmission, getAdmissionExamQueue, recordAdmissionExam } from '../../../../api/admissionService.js'
import { horseHealthStatuses as healthLabels, horseDocumentTypes as documentLabels } from '../../../../api/horseService.js'
import { VetDialog, VetPagination } from '../../../components/ui/VetControls.jsx'
import './AdmissionExams.css'

const feeFormat = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const weightFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

function formatDay(value) {
  return value ? value.slice(0, 10).split('-').reverse().join('/') : 'Chưa có ngày hẹn'
}

function decisionLabel(value) {
  if (value == null) return 'Chờ kết luận'
  return value ? 'Đủ điều kiện nhập chuồng' : 'Chưa đủ điều kiện nhập chuồng'
}

function ExamForm({ busy, onSubmit }) {
  function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    onSubmit({
      symptoms: fields.get('symptoms').trim() || null,
      diagnosis: fields.get('diagnosis').trim(),
      healthStatus: fields.get('healthStatus'),
      fitForTraining: fields.get('fitForTraining') === 'true',
      weightKg: fields.get('weightKg') === '' ? null : Number(fields.get('weightKg')),
      examFee: fields.get('examFee') === '' ? null : Number(fields.get('examFee')),
    })
  }

  return (
    <form className="vet-admission-section" onSubmit={submit}>
      <h3>Ghi kết quả khám</h3>
      <label className="vet-field">Triệu chứng<textarea name="symptoms" maxLength={1000} /></label>
      <label className="vet-field">Chẩn đoán<textarea name="diagnosis" required maxLength={1000} /></label>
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
      <label className="vet-field">Cân nặng (kg)<input type="number" name="weightKg" min={50} max={1500} step="0.1" /></label>
      <label className="vet-field">Phí khám (VNĐ)<input type="number" name="examFee" min={0} step="1" /></label>
      <div className="vet-actions"><button className="vet-button vet-primary" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu kết quả khám'}</button></div>
    </form>
  )
}

function ExamResult({ busy, exam, canDecide, onDecide }) {
  return (
    <section className="vet-admission-section" aria-label="Kết quả khám">
      <h3>Kết quả khám</h3>
      <dl className="vet-admission-facts">
        <div><dt>Bác sĩ thú y</dt><dd>{exam.vetName} · {formatDay(exam.examDate)}</dd></div>
        <div><dt>Triệu chứng</dt><dd>{exam.symptoms || 'Chưa ghi nhận'}</dd></div>
        <div><dt>Chẩn đoán</dt><dd>{exam.diagnosis}</dd></div>
        <div><dt>Tình trạng sức khỏe</dt><dd>{healthLabels[exam.healthStatus] || 'Chưa cập nhật'}</dd></div>
        <div><dt>Có thể tập luyện</dt><dd>{exam.fitForTraining ? 'Có' : 'Không'}</dd></div>
        {exam.examFee != null && <div><dt>Phí khám</dt><dd>{feeFormat.format(exam.examFee)}</dd></div>}
        <div><dt>Kết luận nhập chuồng</dt><dd>{decisionLabel(exam.approvedForAdmission)}</dd></div>
      </dl>
      {canDecide && <form onSubmit={(event) => {
        event.preventDefault()
        const decision = new FormData(event.currentTarget).get('approvedForAdmission')
        onDecide(decision === 'true')
      }}>
        <label className="vet-field">Chọn kết luận nhập chuồng
          <select name="approvedForAdmission" defaultValue="" required>
            <option value="" disabled>Chọn kết luận</option>
            <option value="true">{decisionLabel(true)}</option>
            <option value="false">{decisionLabel(false)}</option>
          </select>
        </label>
        <div className="vet-actions">
          <button className="vet-button vet-primary" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu kết luận'}</button>
        </div>
      </form>}
    </section>
  )
}

function AdmissionDocuments({ admissionId, documents, token }) {
  const [downloading, setDownloading] = useState(null)
  const [error, setError] = useState('')

  async function download(file) {
    setError('')
    setDownloading(file.id)
    try {
      const blob = await downloadAdmissionDocument(admissionId, file.id, token)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = file.originalName || documentLabels[file.docType] || 'giay-to'
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (requestError) {
      setError(requestError.message || 'Không tải được giấy tờ. Hãy thử lại.')
    } finally {
      setDownloading(null)
    }
  }

  return (
    <section className="vet-admission-section" aria-label="Giấy tờ đính kèm">
      <h3>Giấy tờ đính kèm</h3>
      {documents?.length ? (
        <ul className="vet-admission-documents">
          {documents.map((file) => (
            <li key={file.id}>
              <span><strong>{documentLabels[file.docType] || 'Giấy tờ'}</strong><br />{file.originalName}</span>
              <button type="button" className="vet-button" onClick={() => download(file)} disabled={downloading != null}>
                {downloading === file.id ? 'Đang tải…' : 'Tải xuống'}
              </button>
            </li>
          ))}
        </ul>
      ) : <p>Hồ sơ chưa có giấy tờ đính kèm.</p>}
      {error && <p className="vet-message vet-error" role="alert">{error}</p>}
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
      setDetail(await request(id, payload, token))
      setMessage(successMessage)
      onSaved()
    } catch (requestError) {
      setError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const title = entry.horse?.name || `Hồ sơ #${id}`
  const exam = detail?.exam
  const scheduled = detail?.status === 'SCHEDULED'
  const today = new Date()
  const todayISO = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-')
  const canRecord = scheduled && detail.arrivalDate && detail.arrivalDate <= todayISO

  return (
    <VetDialog title={title} onClose={() => { if (!busy) onClose() }}>
      <div className="vet-admission-detail">
        {loadError && <div className="vet-admission-section">
          <p className="vet-message vet-error" role="alert">{loadError}</p>
          <button type="button" className="vet-button" onClick={reloadDetail}>Thử lại</button>
        </div>}
        {!detail && !loadError && <p role="status">Đang tải hồ sơ…</p>}
        {detail && <>
          <dl className="vet-admission-facts">
            <div><dt>Mã ngựa</dt><dd>{detail.horse?.code || 'Chưa cấp mã'}</dd></div>
            <div><dt>Chủ ngựa</dt><dd>{detail.owner?.fullName || 'Chưa cập nhật'}</dd></div>
            <div><dt>Ngày hẹn</dt><dd>{formatDay(detail.arrivalDate)}</dd></div>
            <div><dt>Giấy tờ gốc</dt><dd>{detail.papersChecked ? 'Đã đối chiếu' : 'Chờ đối chiếu'}</dd></div>
            {detail.horse?.weightKg != null && <div><dt>Cân nặng</dt><dd>{weightFormat.format(detail.horse.weightKg)} kg</dd></div>}
          </dl>
          <AdmissionDocuments admissionId={id} token={token} documents={detail.documents} />
          {message && <p className="vet-message" role="status">{message}</p>}
          {error && <div className="vet-admission-section">
            <p className="vet-message vet-error" role="alert">{error.message || 'Không lưu được kết quả khám. Hãy thử lại.'}</p>
            {error.status === 409 && <button type="button" className="vet-button" onClick={reloadDetail}>Tải lại hồ sơ</button>}
          </div>}
          {exam ? (
            <ExamResult exam={exam} busy={busy} canDecide={scheduled && exam.approvedForAdmission == null}
              onDecide={(decision) => saveResult(decideAdmissionExam, decision, 'Đã lưu kết luận nhập chuồng.')} />
          ) : canRecord ? (
            <ExamForm busy={busy} onSubmit={(body) => saveResult(recordAdmissionExam, body, 'Đã lưu kết quả khám.')} />
          ) : <p>{scheduled ? 'Có thể ghi kết quả khám từ ngày hẹn.' : 'Hồ sơ chưa có kết quả khám.'}</p>}
        </>}
      </div>
    </VetDialog>
  )
}

export default function AdmissionExams({ session }) {
  const { token } = session
  const [page, setPage] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [result, setResult] = useState(null)
  const [selection, setSelection] = useState(null)
  const requestKey = `${page}:${refresh}`
  const current = result?.key === requestKey ? result : null

  useEffect(() => {
    const controller = new AbortController()
    getAdmissionExamQueue(page, { token, signal: controller.signal }).then((queue) => {
      if (controller.signal.aborted) return
      if (page > 0 && page >= queue.totalPages) {
        setPage(Math.max(0, queue.totalPages - 1))
        return
      }
      setResult({ key: requestKey, queue })
    }).catch((requestError) => {
      if (!controller.signal.aborted) setResult({ key: requestKey, error: requestError.message || 'Không tải được danh sách chờ khám.' })
    })
    return () => controller.abort()
  }, [page, requestKey, token])

  function refreshQueue() {
    setRefresh((count) => count + 1)
  }

  return <>
    <div className="vet-heading">
      <div><h1>Khám nhập chuồng</h1><p>Xem lịch hẹn, giấy tờ và kết quả khám nhập chuồng.</p></div>
      <button className="vet-button" type="button" onClick={refreshQueue} disabled={!current}>Tải lại</button>
    </div>
    <section className="vet-panel" aria-labelledby="vet-exam-queue-title" aria-busy={!current}>
      <header className="vet-panel-header">
        <h2 id="vet-exam-queue-title">Danh sách chờ xử lý</h2>
        {current?.queue && <span>{current.queue.totalItems} hồ sơ</span>}
      </header>
      {!current && <p className="vet-empty" role="status">Đang tải danh sách chờ khám…</p>}
      {current?.error && <div className="vet-empty"><p className="vet-message vet-error" role="alert">{current.error}</p></div>}
      {current?.queue?.items.length === 0 && <p className="vet-empty" role="status">Hiện chưa có hồ sơ chờ khám hoặc chờ kết luận.</p>}
      {current?.queue?.items.length > 0 && <ul className="vet-admission-queue">
        {current.queue.items.map((entry) => (
          <li key={entry.id}>
            <div><strong>{entry.horse?.name || `Hồ sơ #${entry.id}`}</strong><small>{entry.horse?.code || 'Chưa cấp mã'}</small></div>
            <div><small>Chủ ngựa</small>{entry.owner?.fullName || 'Chưa cập nhật'}</div>
            <div><small>Ngày hẹn</small>{formatDay(entry.arrivalDate)}</div>
            <button className="vet-button" type="button" onClick={() => setSelection(entry)} aria-label={`Mở hồ sơ ${entry.horse?.name || `#${entry.id}`}`}>Mở hồ sơ</button>
          </li>
        ))}
      </ul>}
      {current?.queue?.totalPages > 1 && <VetPagination
        label="Phân trang danh sách chờ khám"
        page={current.queue.page + 1}
        totalPages={current.queue.totalPages}
        onPage={(nextPage) => setPage(nextPage - 1)}
      />}
    </section>
    {selection && <AdmissionExamDialog entry={selection} token={token} onSaved={refreshQueue} onClose={() => setSelection(null)} />}
  </>
}
