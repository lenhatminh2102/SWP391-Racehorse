import { useState } from 'react'
import { apiRequest } from '../../../client-api/httpClient.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { findings } from './monitoring.js'
import '../horses/records.css'

const path = id => '/api/horses/' + id + '/daily-health-checks'
const history = ({ token, signal, id, page }) => apiRequest(path(id) + '?page=' + page, { token, signal })
const today = ({ token, signal }) => apiRequest('/api/groom/daily-health-checks', { token, signal })

function Entry({ entry }) {
  return <article>
    <strong>{entry.checkDate} · {entry.groomName}</strong>
    {entry.incidentId && <p>Sự cố #{entry.incidentId}</p>}
    {entry.items.map(item => <p key={item.label}>{item.label} · {findings[item.finding]} {item.note}</p>)}
  </article>
}

export function DailyHistory({ token, id }) {
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(0)
  const query = useApiQuery(history, token, { id, page, enabled: open, showPageLoading: false })
  return <details className="rt-record" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Nhật ký sức khỏe của Groom</summary>
    {query.loading && 'Đang tải…'}
    {query.error && <p role="alert">{query.error.message}</p>}
    {query.data?.totalItems === 0 && 'Chưa có phiếu.'}
    {query.data?.items.map(entry => <Entry key={entry.id} entry={entry} />)}
    {page > 0 && <button type="button" onClick={() => setPage(page - 1)}>Trước</button>}
    {page + 1 < query.data?.totalPages && <button type="button" onClick={() => setPage(page + 1)}>Sau</button>}
  </details>
}

function Sheet({ sheet, token }) {
  const { horseId, horseName, horseCode, checkDate, recordId, labels } = sheet
  const [entry, setEntry] = useState(sheet.completed)
  const [values, setValues] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const abnormal = Object.values(values).includes('ABNORMAL')
  async function save(event) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const items = labels.map((label, i) => ({ label, finding: values[i], note: form.get('note' + i).trim() || null }))
    if (items.some(item => item.finding === 'NOT_ASSESSED' && !item.note)) return setError('Ghi lý do cho từng mục chưa đánh giá.')
    const body = { checkDate, recordId, items }
    if (abnormal) body.incidentType = form.get('incidentType')
    setBusy(true)
    try {
      setEntry(await apiRequest(path(horseId), { token, method: 'POST', body }))
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <details className="rt-record">
    <summary>{horseName} · {horseCode} · {entry ? 'Đã ghi' : 'Chưa ghi'}</summary>
    {sheet.followUpDate && <p>Tái khám {sheet.followUpDate}</p>}
    {entry ? <Entry entry={entry} /> : <form onSubmit={save}>
      <strong>{checkDate} · Mỗi ngày chỉ ghi một lần</strong>
      {labels.map((label, i) => <div key={label}>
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
      <button disabled={busy}>{abnormal ? 'Lưu và báo sự cố' : 'Lưu phiếu'}</button>
    </form>}
    <DailyHistory key={entry?.id} token={token} id={horseId} />
  </details>
}

export default function DailyHealth({ token, horseId }) {
  const query = useApiQuery(today, token)
  return <section className="rt-record">
    <h2>Kiểm tra sức khỏe hôm nay</h2>
    <button type="button" disabled={query.loading} onClick={query.reload}>Tải lại phiếu</button>
    {query.error && <p role="alert">{query.error.message}</p>}
    {query.data && !query.data.some(sheet => !horseId || String(sheet.horseId) === String(horseId)) &&
      <p>Không có phiếu kiểm tra cho lựa chọn này hôm nay.</p>}
    {query.data?.filter(sheet => !horseId || String(sheet.horseId) === String(horseId)).map(sheet => <Sheet key={sheet.horseId} sheet={sheet} token={token} />)}
  </section>
}
