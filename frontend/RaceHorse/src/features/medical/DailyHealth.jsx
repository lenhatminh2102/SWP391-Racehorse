import { useState } from 'react'
import { apiRequest } from '../../../client-api/httpClient.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { findings } from './monitoring.js'
import { medicalDate } from './medicalRules.js'
import { dailyHealthBody } from './dailyHealthRules.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import '../horses/records.css'

const path = id => '/api/horses/' + id + '/daily-health-checks'
const history = ({ token, signal, id, page }) => apiRequest(path(id) + '?page=' + page, { token, signal })
const today = ({ token, signal }) => apiRequest('/api/groom/daily-health-checks', { token, signal })

function Entry({ entry, groom }) {
  return <article>
    <strong>{medicalDate(entry.checkedAt ?? entry.checkDate)} · {entry.groomName}</strong>
    {entry.recordId && <p>Bệnh án #{entry.recordId}</p>}
    {entry.incidentId && <p className="rt-alert">Đã báo sự cố #{entry.incidentId}
      {groom && <> · <a href={'/groom/incidents?incidentId=' + entry.incidentId}>Xem sự cố và kết quả khám</a></>}
    </p>}
    {entry.items.map(item => <p key={item.label} className={item.finding === 'ABNORMAL' ? 'rt-alert' : ''}>
      {item.label} · {findings[item.finding]}{item.note && ' — ' + item.note}</p>)}
  </article>
}

export function DailyHistory({ token, id, groom = false }) {
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(0)
  const query = useApiQuery(history, token, { id, page, enabled: open, showPageLoading: false })
  return <details className="rt-record" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Nhật ký sức khỏe của Groom</summary>
    {query.loading && 'Đang tải…'}
    {query.error && <p role="alert">{query.error.message} <button className="vet-button" type="button" onClick={query.reload}>Thử lại</button></p>}
    {query.data?.totalItems === 0 && 'Chưa có phiếu.'}
    {query.data?.items.map(entry => <Entry key={entry.id} entry={entry} groom={groom} />)}
    {page > 0 && <button className="vet-button" type="button" onClick={() => setPage(page - 1)}>Trước</button>}
    {page + 1 < query.data?.totalPages && <button className="vet-button" type="button" onClick={() => setPage(page + 1)}>Sau</button>}
  </details>
}

function Sheet({ sheet, token, refresh }) {
  const { horseId, horseName, horseCode, checkDate, labels } = sheet
  const [entry, setEntry] = useState(sheet.completed)
  const [values, setValues] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const abnormal = Object.values(values).includes('ABNORMAL')
  async function save(event) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    if (getOwnerToday() !== checkDate) return refresh('Đã sang ngày mới. Vui lòng kiểm tra phiếu hôm nay.')
    setError('')
    setBusy(true)
    try {
      const body = dailyHealthBody(sheet, values, form)
      const saved = await apiRequest(path(horseId), { token, method: 'POST', body })
      setEntry(saved)
      refresh('Đã lưu phiếu của ' + horseName + (saved.incidentId ? ' và báo sự cố #' + saved.incidentId : '') + '.')
    } catch (e) {
      if (e.status === 409) refresh(e.message + ' Đang cập nhật danh sách phiếu.')
      else setError(e.message)
    } finally { setBusy(false) }
  }
  return <details className="rt-record">
    <summary>{horseName} · {horseCode} · {entry ? 'Đã ghi' : 'Chưa ghi'}</summary>
    {sheet.followUpDate && <p>Tái khám {medicalDate(sheet.followUpDate)}</p>}
    {entry ? <Entry entry={entry} groom /> : <form onSubmit={save}>
      <strong>{medicalDate(checkDate)} · Mỗi ngày chỉ ghi một lần</strong>
      {labels.map((label, i) => <div className="rt-check" key={label}>
        <label>{label}<select required value={values[i] || ''} onChange={e => setValues({ ...values, [i]: e.target.value })}>
          <option value="">Chọn kết quả</option>
          {Object.entries(findings).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select></label>
        <input name={'note' + i} aria-label={'Ghi chú ' + label} maxLength={500} required={values[i] === 'NOT_ASSESSED'}
          placeholder={values[i] === 'NOT_ASSESSED' ? 'Lý do chưa đánh giá' : 'Ghi chú'} />
      </div>)}
      {abnormal && <label>Loại sự cố sẽ báo bác sĩ
        <select name="incidentType" required><option value="">Chọn loại</option>
          <option value="FEVER">Sốt</option><option value="COLIC_SIGNS">Dấu hiệu đau bụng</option>
          <option value="OFF_FEED">Bỏ ăn</option><option value="HOOF_SCRATCH">Trầy móng</option>
          <option value="LAMENESS">Què chân</option><option value="OTHER">Khác</option>
        </select></label>}
      {error && <p role="alert">{error}</p>}
      <button className="vet-button vet-primary" type="submit" disabled={busy}>{abnormal ? 'Lưu và báo sự cố' : 'Lưu phiếu'}</button>
    </form>}
    <DailyHistory key={entry?.id} token={token} id={horseId} groom />
  </details>
}

export default function DailyHealth({ token, horseId }) {
  const [message, setMessage] = useState('')
  const query = useApiQuery(today, token, { keepPreviousData: true, retainOnFailure: true })
  function refresh(text) {
    setMessage(text)
    query.reload()
  }
  return <section className="rt-record">
    <h2>Kiểm tra sức khỏe hôm nay</h2>
    <button className="vet-button vet-primary" type="button" disabled={query.loading} onClick={() => refresh('')}>Tải lại phiếu</button>
    {message && <p role="status">{message}</p>}
    {query.error && <p role="alert">{query.error.message}</p>}
    {query.data && !query.data.some(sheet => !horseId || String(sheet.horseId) === String(horseId)) &&
      <p>Không có phiếu kiểm tra cho lựa chọn này hôm nay.</p>}
    {query.data?.filter(sheet => !horseId || String(sheet.horseId) === String(horseId)).map(sheet =>
      <Sheet key={JSON.stringify([sheet.horseId, sheet.checkDate, sheet.recordId, sheet.completed?.id, sheet.labels])}
        sheet={sheet} token={token} refresh={refresh} />)}
  </section>
}
