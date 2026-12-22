import { useState } from 'react'
import { apiRequest } from '../../../api/httpClient.js'
import { useWithdrawal } from './useWithdrawal.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import './records.css'

export function Withdrawal({ token, id }) {
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const query = useWithdrawal(token, id, page)
  const earliest = new Date(getOwnerToday())
  earliest.setUTCDate(earliest.getUTCDate() + 30)
  async function send(event, request) {
    event.preventDefault()
    if (busy) return
    if (request && !window.confirm('Hủy yêu cầu rút ngựa? Nếu gửi lại, thời hạn 30 ngày sẽ tính từ đầu.')) return
    setBusy(true)
    try {
      const body = request ? undefined : Object.fromEntries(new FormData(event.currentTarget))
      const suffix = request ? '/' + request.id + '/cancel' : ''
      await apiRequest('/api/horses/' + id + '/withdrawal-requests' + suffix, { method: 'POST', token, body })
      setMessage(request ? 'Đã hủy yêu cầu.' : 'Đã gửi yêu cầu rút ngựa.')
      query.reload()
    } catch (error) {
      setMessage(error.message)
      if (error.status === 409) query.reload()
    } finally { setBusy(false) }
  }
  return <details className="rt-record">
    <summary>{id ? 'Yêu cầu rút ngựa' : 'Yêu cầu chờ bàn giao'} ({query.data?.totalItems ?? '…'})</summary>
    <button type="button" disabled={busy || query.loading} onClick={query.reload}>Làm mới</button>
    {message && <p role="status">{message}</p>}
    {query.error && <p role="alert">{query.error.message}</p>}
    {query.data?.items.map(item => <div key={item.id}>
      <strong>{item.horseName} · {item.horseCode} · {item.ownerName}</strong>
      <p>Ngày rút {item.withdrawalDate} · {item.readyForHandover ? 'Đã đến hạn bàn giao' : 'Chưa đến hạn'}</p>
      <p>{item.reason}</p>
      {id ? <button type="button" disabled={busy} onClick={e => send(e, item)}>Hủy yêu cầu</button>
        : <a href={'/manager/horses?horseId=' + item.horseId}>Xem ngựa</a>}
    </div>)}
    {page > 0 && <button type="button" onClick={() => setPage(page - 1)}>Trước</button>}
    {page + 1 < query.data?.totalPages && <button type="button" onClick={() => setPage(page + 1)}>Sau</button>}
    {id && query.data?.totalItems === 0 && <form onSubmit={e => send(e)}>
      <label>Ngày rút dự kiến (báo trước ít nhất 30 ngày)
        <input type="date" name="withdrawalDate" min={earliest.toISOString().slice(0, 10)} required />
      </label>
      <label>Lý do (tùy chọn)<textarea name="reason" maxLength={500} /></label>
      <button disabled={busy}>Gửi yêu cầu</button>
    </form>}
  </details>
}
