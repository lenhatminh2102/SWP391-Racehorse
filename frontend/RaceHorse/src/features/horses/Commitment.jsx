import { useApiQuery } from '../../hooks/useApiQuery.js'
import { useEffect, useId, useRef, useState } from 'react'
import { apiRequest } from '../../../client-api/httpClient.js'
import './records.css'

const fields = { topic: 'Nội dung', owner: 'Chủ ngựa', club: 'Câu lạc bộ' }
const path = '/api/admissions/commitment'

function Terms({ value, change, titleId }) {
  const { rows, title } = value
  return <>
    {change ? <label className="mgr-terms-title">Tiêu đề cam kết
      <input required maxLength={255} value={title} onChange={e => change({ ...value, title: e.target.value })} />
    </label> : <h2 id={titleId}>{title}</h2>}
    <div className="rt-terms-table"><table>
      <thead><tr><th scope="col">Nội dung</th><th scope="col">Chủ ngựa</th><th scope="col">Câu lạc bộ</th></tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i}>
        {Object.keys(fields).map(key => <td key={key} data-label={fields[key]}>{change ?
          <textarea aria-label={fields[key] + ' ' + (i + 1)} required maxLength={key === 'topic' ? 100 : 2000} rows={4} value={row[key]}
            onChange={e => change({ ...value, rows: rows.map((item, j) => i === j ? { ...item, [key]: e.target.value } : item) })} />
          : row[key]}
          {change && key === 'topic' && <>
            <button type="button" hidden={!i} onClick={() => change({ ...value, rows: rows.toSpliced(i, 1).toSpliced(i - 1, 0, row) })}>Đưa lên</button>
            <button type="button" disabled={rows.length === 1} onClick={() => change({ ...value, rows: rows.filter((_, j) => i !== j) })}>Xóa dòng</button>
          </>}
        </td>)}
      </tr>)}</tbody>
    </table></div>
    {change && <button type="button" disabled={rows.length >= 30} onClick={() => change({ ...value, rows: [...rows, { topic: '', owner: '', club: '' }] })}>+ Thêm dòng</button>}
  </>
}

function CommitmentDialog({ titleId, heading, close, children, footer }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  return <dialog ref={ref} className="rt-record rt-commitment rt-commitment-dialog" aria-labelledby={titleId} onClose={close}>
    <header className="rt-commitment-header">
      {heading}
      <button type="button" className="rt-commitment-close" aria-label="Đóng" onClick={() => ref.current.close()}>×</button>
    </header>
    <div className="rt-commitment-body">{children}</div>
    {footer && <footer className="rt-commitment-footer">{footer}</footer>}
  </dialog>
}

export function Review({ value, name, changed, finish }) {
  const titleId = useId()
  return <CommitmentDialog
    titleId={titleId}
    heading={<strong>Hồ sơ của {name}</strong>}
    close={() => finish(false)}
    footer={<button type="button" onClick={() => finish(true)}>{value.buttonLabel}</button>}
  >
    {changed && <p role="alert">Cam kết đã thay đổi. Vui lòng đọc lại bản mới.</p>}
    <Terms value={value} titleId={titleId} />
  </CommitmentDialog>
}

function fetchTerms({ token, id, signal }) {
  return apiRequest(id ? '/api/admissions/' + id + '/commitment' : path, { token, signal })
}

export function Commitment({ token, dossier }) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const query = useApiQuery(fetchTerms, token, { id: dossier.id, enabled: open, showPageLoading: false })
  if (!dossier.commitmentVersion) return null
  return <>
    <button type="button" className="rt-commitment-trigger" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      Cam kết đã xác nhận <span aria-hidden="true">›</span>
    </button>
    {open && <CommitmentDialog titleId={titleId} heading={<strong id={titleId}>Cam kết đã xác nhận</strong>} close={() => setOpen(false)}>
      {query.loading && <p role="status">Đang tải cam kết…</p>}
      {query.error && <p role="alert">{query.error.message} <button type="button" onClick={query.reload}>Thử lại</button></p>}
      {query.data && <Terms value={query.data} />}
    </CommitmentDialog>}
  </>
}

export function CommitmentEditor({ token }) {
  const query = useApiQuery(fetchTerms, token)
  if (query.error) return <div className="mgr-empty" role="alert">{query.error.message}
    <button className="mgr-secondary-button" onClick={query.reload}>Thử lại</button>
  </div>
  return query.data ? <Editor key={query.data.version} initial={query.data} token={token} /> : <p role="status">Đang tải cam kết…</p>
}

function Editor({ token, initial }) {
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(null)
  const [message, setMessage] = useState('')
  const [stale, setStale] = useState(false)
  const [busy, setBusy] = useState(false)
  async function update(save) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const body = save ? { title: draft.title, rows: draft.rows, version: draft.version } : undefined
      setSaved(await apiRequest(path, { token, method: save ? 'PUT' : 'GET', body }))
      setDraft(null)
      setStale(false)
      setMessage(save ? 'Đã lưu và áp dụng cam kết.' : 'Đã tải phiên bản mới nhất.')
    } catch (error) {
      if (error.status === 409) {
        setStale(true)
        setMessage('Cam kết đã thay đổi. Sao chép phần cần giữ trước khi tải lại bản mới.')
      } else setMessage(error.message)
    } finally { setBusy(false) }
  }
  return <section className="mgr-panel mgr-terms">
    <header className="mgr-panel-heading">
      <div>
        <h2>{draft ? 'Chỉnh sửa cam kết' : 'Bản đang áp dụng'}</h2>
        <p>Phiên bản {saved.version} · {(draft ?? saved).rows.length} điều khoản</p>
      </div>
      {!draft && <button type="button" className="mgr-primary-button" onClick={() => { setDraft(saved); setMessage('') }}>Chỉnh sửa</button>}
    </header>
    {message && !draft && <p className="mgr-live-message" role="status">{message}</p>}
    {draft ? <form onSubmit={e => { e.preventDefault(); if (!stale) update(true) }}>
      <fieldset disabled={busy}>
        <Terms value={draft} change={setDraft} />
      </fieldset>
      <footer>
        {message && <p role="alert">{message}</p>}
        {stale ? <button type="button" className="mgr-secondary-button" disabled={busy} onClick={() => update(false)}>Tải lại bản đã lưu</button>
          : <button type="button" className="mgr-secondary-button" disabled={busy} onClick={() => { setDraft(null); setMessage('') }}>Hủy</button>}
        <button className="mgr-primary-button" disabled={busy || stale || draft === saved}>{busy ? 'Đang xử lý…' : 'Lưu và áp dụng'}</button>
      </footer>
    </form> : <div className="mgr-terms-view"><Terms value={saved} /></div>}
  </section>
}
