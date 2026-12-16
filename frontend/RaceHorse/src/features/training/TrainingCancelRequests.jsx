import { useEffect, useRef, useState } from 'react'
import { approveTrainingCancellation, listTrainingCancelRequests, rejectTrainingCancellation } from '../../../api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { QueryFeedback } from './SessionFeedback.jsx'
import { formatDate } from './sessionFormat.js'
import { hasTrainingShiftStarted, shiftLabels } from './trainingRules.js'

const statuses = {
  PENDING: 'Chờ xử lý',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  EXPIRED: 'Hết hiệu lực',
}

function RequestDecision({ token, request, onDecision }) {
  const [action, setAction] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const approving = action === 'approve'
  const canApprove = ['PLANNED', 'BLOCKED'].includes(request.sessionStatus)
    && (!request.shift || !hasTrainingShiftStarted(request))

  async function submit(event) {
    event.preventDefault()
    if (submitting.current) return
    const value = new FormData(event.currentTarget).get('decision').trim()
    if (!approving && !value) {
      setError('Vui lòng nhập lý do từ chối.')
      return
    }
    submitting.current = true
    setPending(true)
    setError('')
    try {
      const decide = approving ? approveTrainingCancellation : rejectTrainingCancellation
      await decide({ token, id: request.id, body: approving ? { note: value || null } : { reason: value } })
      setAction('')
      onDecision(approving ? 'Đã duyệt yêu cầu và hủy buổi tập.' : 'Đã từ chối yêu cầu.')
    } catch (requestError) {
      if (['CANCEL_REQUEST_CLOSED', 'SESSION_STARTED', 'SESSION_NOT_CANCELABLE'].includes(requestError.code)) {
        setAction('')
        onDecision(requestError.message, true)
      } else setError(requestError.message)
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  if (!action) return (
    <div className="training-session-actions">
      <button type="button" className="training-button training-button-primary" disabled={!canApprove} onClick={() => setAction('approve')}>Duyệt</button>
      <button type="button" className="training-button" onClick={() => setAction('reject')}>Từ chối</button>
    </div>
  )

  return (
    <form className="training-session-form" onSubmit={submit}>
      <fieldset disabled={pending}>
        <legend>{approving ? 'Duyệt yêu cầu hủy buổi tập' : 'Từ chối yêu cầu hủy'}</legend>
        <label className="training-field">
          {approving ? 'Ghi chú (không bắt buộc)' : 'Lý do từ chối'}
          <textarea name="decision" rows="3" maxLength="500" required={!approving} />
        </label>
        {error && <p className="training-error" role="alert">{error}</p>}
        <div className="training-session-actions">
          <button type="button" className="training-button" onClick={() => { setAction(''); setError('') }}>Quay lại</button>
          <button type="submit" className="training-button training-button-primary">
            {pending ? 'Đang lưu…' : approving ? 'Duyệt và hủy buổi tập' : 'Xác nhận từ chối'}
          </button>
        </div>
      </fieldset>
    </form>
  )
}

export default function TrainingCancelRequests({ token, role, onSession }) {
  const [status, setStatus] = useState(role === 'HEAD_TRAINER' ? 'PENDING' : '')
  const [result, setResult] = useState(null)
  const query = useApiQuery(listTrainingCancelRequests, token, { search: status })
  const { reload } = query
  useEffect(() => {
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [reload])

  function onDecision(message, error = false) {
    setResult({ message, error })
    reload()
  }

  return (
    <section className="training-panel">
      <div className="training-panel-heading">
        <h2>Yêu cầu hủy buổi tập</h2>
        <div className="training-session-actions">
          <label className="training-field">
            Trạng thái
            <select value={status} onChange={(event) => setStatus(event.currentTarget.value)}>
              <option value="">Tất cả</option>
              {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button type="button" className="training-button" onClick={reload}>Làm mới</button>
        </div>
      </div>
      {result && <p className={result.error ? 'training-error' : 'training-notice'} role={result.error ? 'alert' : 'status'}>{result.message}</p>}
      <QueryFeedback query={query} loadingText="Đang tải yêu cầu hủy…" />
      {query.data?.length === 0 && <p className="training-placeholder">Chưa có yêu cầu hủy phù hợp.</p>}
      <ul className="training-list">
        {query.data?.map((request) => (
          <li key={request.id}>
            <div>
              <strong>{request.horseName} · {statuses[request.status] || request.statusLabel}</strong>
              <small>{[request.horseCode, formatDate(request.sessionDate), shiftLabels[request.shift], role !== 'GROOM' && request.groomName].filter(Boolean).join(' · ')}</small>
              <p>Lý do xin hủy: {request.reason}</p>
              {request.handledByName && <small>Người xử lý: {request.handledByName}</small>}
              {request.handleNote && <p>Phản hồi: {request.handleNote}</p>}
              {onSession && <div><button type="button" className="training-button" onClick={() => onSession(request.sessionId)}>Xem buổi tập</button></div>}
            </div>
            {role === 'HEAD_TRAINER' && request.status === 'PENDING' && (
              <RequestDecision token={token} request={request} onDecision={onDecision} />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
