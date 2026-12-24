import { useRef, useState } from 'react'
import { approveTrainingCancellation, listTrainingCancelRequests, rejectTrainingCancellation } from '../../../client-api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { QueryFeedback } from './SessionFeedback.jsx'
import { formatDate } from './sessionFormat.js'
import { useTrainingRules } from './trainingConfig.js'
import { hasTrainingShiftStarted, shiftLabel, trainingConflictMessages } from './trainingRules.js'
import { useTrainingRefresh } from './useTrainingRefresh.js'

const statuses = {
  PENDING: 'Chờ xử lý',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  EXPIRED: 'Hết hiệu lực',
}

function RequestDecision({ token, request, onDecision, stale }) {
  const rules = useTrainingRules()
  const [action, setAction] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const approving = action === 'approve'
  const cancelable = ['PLANNED', 'BLOCKED'].includes(request.sessionStatus)
  // Legacy requests have no start time or shift. Only the server knows their exact cutoff.
  const started = request.shift && hasTrainingShiftStarted(request, undefined, rules)

  async function submit(event) {
    event.preventDefault()
    if (submitting.current || stale) return
    if (approving && request.shift && hasTrainingShiftStarted(request, undefined, rules)) {
      setAction('')
      onDecision(trainingConflictMessages.SESSION_STARTED, true)
      return
    }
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
      if (Object.hasOwn(trainingConflictMessages, requestError.code) || requestError.status === 403) {
        setAction('')
        onDecision(trainingConflictMessages[requestError.code] || requestError.message, true)
      } else setError(requestError.message)
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  if (!cancelable) return <small>{trainingConflictMessages.SESSION_NOT_CANCELABLE}</small>
  if (!action || (approving && started)) return (
    <div className="training-session-actions">
      {started ? <small>Ca đã bắt đầu, không thể duyệt hủy.</small> :
        <button type="button" className="training-button training-button-primary" onClick={() => setAction('approve')}>Duyệt</button>}
      <button type="button" className="training-button" onClick={() => setAction('reject')}>Từ chối</button>
    </div>
  )

  return (
    <form className="training-session-form" onSubmit={submit}>
      <fieldset disabled={pending || stale}>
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
  const rules = useTrainingRules()
  const [status, setStatus] = useState(role === 'HEAD_TRAINER' ? 'PENDING' : '')
  const [result, setResult] = useState(null)
  const query = useApiQuery(listTrainingCancelRequests, token, { search: status, keepPreviousData: true, retainOnFailure: true })
  const { reload } = query
  useTrainingRefresh(() => { if (!query.loading) reload() }, !status || status === 'PENDING')

  function onDecision(id, message, error = false) {
    setResult({ id, message, error })
    reload()
  }

  return (
    <section className="training-panel">
      <div className="training-panel-heading">
        <h2>Yêu cầu hủy buổi tập</h2>
        <div className="training-session-actions">
          <label className="training-field">
            Trạng thái
            <select value={status} onChange={(event) => { setResult(null); setStatus(event.currentTarget.value) }}>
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
              <small>{[request.horseCode, formatDate(request.sessionDate), shiftLabel(rules.shifts.find(item => item.code === request.shift)), role !== 'GROOM' && request.groomName].filter(Boolean).join(' · ')}</small>
              <p>Lý do xin hủy: {request.reason}</p>
              {request.handledByName && <small>Người xử lý: {request.handledByName}</small>}
              {request.handleNote && <p>Phản hồi: {request.handleNote}</p>}
              {onSession && (role !== 'GROOM' || request.status === 'REJECTED') && <div>
                <button type="button" className="training-button" onClick={() => onSession(request.sessionId, '', request.sessionDate)}>Xem buổi tập</button>
              </div>}
            </div>
            {role === 'HEAD_TRAINER' && request.status === 'PENDING' && !(query.loading && result?.id === request.id) && (
              <RequestDecision stale={query.stale} token={token} request={request} onDecision={(message, error) => onDecision(request.id, message, error)} />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
