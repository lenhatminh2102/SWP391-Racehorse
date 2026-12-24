import { useEffect, useRef, useState } from 'react'
import { changeAdmission } from '../../../../client-api/admissionService.js'
import RescheduleSummary from '../../../components/common/RescheduleSummary.jsx'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import { canRequestReschedule, rescheduleProposal, rescheduleReasonLimit } from '../../../features/horses/admissionReschedule.js'
import { getOwnerToday } from '../horseDates.js'

export default function RequestReschedule({ review, horse, user, token, open, setOpen, onUpdated }) {
  const form = useRef(null)
  const [reason, setReason] = useState('')
  const [date, setDate] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const trigger = useRef(null)
  const dossier = review.data
  const request = dossier.rescheduleRequest
  const eligible = canRequestReschedule(dossier, user, horse)
  const disabled = sending || review.loading || Boolean(review.error)
  const proposal = rescheduleProposal(reason, date, dossier.arrivalDate)

  useEffect(() => {
    if (open && eligible) form.current?.scrollIntoView({ block: 'center' })
  }, [open, eligible])

  function refresh() {
    review.reload()
    onUpdated()
  }

  function close() {
    setOpen(false)
    setReason('')
    setDate('')
    setError('')
    requestAnimationFrame(() => trigger.current?.focus())
  }

  async function submit(event) {
    event.preventDefault()
    if (disabled || !eligible) return
    const current = rescheduleProposal(reason, date, dossier.arrivalDate)
    if (!current.valid) {
      setError(current.error || 'Vui lòng nhập lý do đổi lịch.')
      return
    }
    setSending(true)
    setError('')
    try {
      await changeAdmission({ id: dossier.id, token, action: 'reschedule-request', body: { reason: current.message } })
      close()
      refresh()
    } catch (failure) {
      setError(failure.status === 409 ? `Không thể gửi yêu cầu. ${failure.message}` : failure.message)
      if (failure.status === 409) refresh()
    } finally {
      setSending(false)
    }
  }

  if (!eligible && !request && !error) return null
  return (
    <div className="owner-reschedule">
      {(!open || !eligible) && <RescheduleSummary request={request}>
        {request?.status === 'PENDING' && <button type="button" className="owner-secondary-button"
          onClick={() => { setError(''); refresh() }} disabled={disabled}>Kiểm tra trạng thái</button>}
      </RescheduleSummary>}
      {eligible && !open && <>
        <p>Bạn không cần xác nhận nếu giữ nguyên lịch. Nếu bận, hãy gửi lý do để quản lý xét duyệt.</p>
        <button type="button" className="owner-primary-button" ref={trigger}
          onClick={() => { setError(''); setOpen(true) }} disabled={disabled}>
          <VetIcon name="calendar" />Yêu cầu đổi ngày khám
        </button>
      </>}
      {eligible && open && <form ref={form} aria-label="Yêu cầu đổi ngày khám" onSubmit={submit}>
        <strong>Yêu cầu đổi ngày khám</strong>
        <p>Lịch khám chỉ thay đổi khi quản lý duyệt và xác nhận lịch mới.</p>
        <label className="owner-form-field">
          <span>Ngày khám mong muốn (tùy chọn)</span>
          <input type="date" name="requestedDate" value={date} min={getOwnerToday()} autoFocus
            disabled={disabled} onChange={(event) => { setDate(event.target.value); setError('') }} />
        </label>
        <label className="owner-form-field">
          <span>Lý do đổi lịch (bắt buộc)</span>
          <textarea name="reason" rows={3} value={reason} required maxLength={rescheduleReasonLimit}
            placeholder="Ví dụ, xe vận chuyển ngựa không đến kịp." disabled={disabled}
            onChange={(event) => { setReason(event.target.value); setError('') }} />
        </label>
        <small>{date && `Đề xuất ngày ${date.split('-').reverse().join('/')} được gửi kèm lý do. `}{proposal.message.length}/{rescheduleReasonLimit} ký tự</small>
        {proposal.error && <p className="owner-detail-feedback-error" role="alert">{proposal.error}</p>}
        <div className="owner-horse-controls">
          <button type="submit" className="owner-primary-button" disabled={disabled || !proposal.valid}>
            {sending ? 'Đang gửi…' : 'Gửi yêu cầu'}
          </button>
          <button type="button" className="owner-secondary-button" onClick={close} disabled={sending}>Giữ lịch hiện tại</button>
        </div>
      </form>}
      {error && <p className="owner-detail-feedback-error" role="alert">{error}</p>}
    </div>
  )
}
