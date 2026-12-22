import { useEffect, useRef, useState } from 'react'
import { apiRequest } from '../../../api/httpClient.js'
import './records.css'

const path = '/api/admissions/commitment'

function Terms({ value, change }) {
  const { rows, title } = value
  return <>
    {change ? <input aria-label="Tiêu đề" required maxLength={255} value={title} onChange={e => change({ ...value, title: e.target.value })} /> : <h2>{title}</h2>}
    <small>Phiên bản {value.version}</small>
    <div style={{ overflowX: 'auto' }}><table>
      <thead><tr><th>Nội dung</th><th>Chủ ngựa</th><th>Câu lạc bộ</th></tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i}>
        {['topic', 'owner', 'club'].map(key => <td key={key}>{change ?
          <textarea aria-label={key + ' ' + (i + 1)} required maxLength={key === 'topic' ? 100 : 2000} rows={4} value={row[key]}
            onChange={e => change({ ...value, rows: rows.map((item, j) => i === j ? { ...item, [key]: e.target.value } : item) })} />
          : row[key]}
          {change && key === 'topic' && <>
            <button type="button" disabled={!i} onClick={() => change({ ...value, rows: rows.toSpliced(i, 1).toSpliced(i - 1, 0, row) })}>Đưa lên</button>
            <button type="button" disabled={rows.length === 1} onClick={() => change({ ...value, rows: rows.filter((_, j) => i !== j) })}>Xóa dòng</button>
          </>}
        </td>)}
      </tr>)}</tbody>
    </table></div>
    {change && <button type="button" disabled={rows.length >= 30} onClick={() => change({ ...value, rows: [...rows, { topic: '', owner: '', club: '' }] })}>Thêm dòng</button>}
  </>
}

export function Review({ value, name, changed, finish }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  return <dialog ref={ref} className="rt-record" aria-label="Cam kết nhập chuồng" onCancel={() => finish(false)}>
    <button type="button" style={{ float: 'right' }} aria-label="Đóng" onClick={() => finish(false)}>×</button>
    <strong>Hồ sơ của {name}</strong>
    {changed && <p role="alert">Cam kết đã thay đổi. Vui lòng đọc lại bản mới.</p>}
    <Terms value={value} />
    <button type="button" onClick={() => finish(true)}>{value.buttonLabel}</button>
  </dialog>
}

export function Commitment({ token, dossier }) {
  const [value, setValue] = useState(null)
  const [message, setMessage] = useState('')
  const [stale, setStale] = useState(false)
  const [busy, setBusy] = useState(false)
  if (dossier && !dossier.commitmentVersion) return null
  async function load(save) {
    setBusy(true)
    setMessage('')
    try {
      const url = dossier ? '/api/admissions/' + dossier.id + '/commitment' : path
      const body = save ? { title: value.title, rows: value.rows, version: value.version } : undefined
      setValue(await apiRequest(url, { token, method: save ? 'PUT' : 'GET', body }))
      setStale(false)
      if (save) setMessage('Đã lưu cam kết.')
    } catch (e) {
      setMessage(e.message)
      if (e.status === 409) {
        setStale(true)
        setMessage('Cam kết đã thay đổi. Sao chép phần cần giữ trước khi tải lại bản mới.')
      }
    } finally { setBusy(false) }
  }
  return <details className="rt-record" onToggle={e => { if (e.currentTarget.open && !value) load(false) }}>
    <summary>{dossier ? 'Cam kết đã xác nhận · ' + dossier.commitmentVersion : 'Quản lý cam kết nhập chuồng'}</summary>
    {message && <p role="status">{message}</p>}
    {stale && value && !busy && !dossier && <button type="button" onClick={() => load(false)}>Tải lại bản đã lưu</button>}
    {busy ? 'Đang xử lý…' : !value ? <button type="button" onClick={() => load(false)}>Tải lại</button>
      : dossier ? <Terms value={value} /> : <form onSubmit={e => { e.preventDefault(); load(true) }}>
        <Terms value={value} change={setValue} /><button disabled={stale}>Lưu và áp dụng</button>
      </form>}
  </details>
}
