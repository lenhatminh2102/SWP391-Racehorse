import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'

export const rescheduleReasonLimit = 500

export function canRequestReschedule(dossier, user, horse) {
  return user?.role === 'HORSE_OWNER' && user.id != null
    && (dossier?.owner?.id ?? horse?.ownerId) === user.id
    && dossier?.id != null && dossier.status === 'SCHEDULED' && Boolean(dossier.arrivalDate)
    && !dossier.exam && dossier.rescheduleRequest?.status !== 'PENDING'
}

export function rescheduleProposal(reason, requestedDate, arrivalDate, today = getOwnerToday()) {
  const detail = reason.trim()
  // The request API accepts only a reason. A suggested date is part of the message, not a booking.
  const message = requestedDate
    ? `Tôi muốn đổi lịch sang ngày ${requestedDate.split('-').reverse().join('/')}.\n${detail}`
    : detail
  let error = ''
  if (requestedDate) {
    const date = new Date(`${requestedDate}T00:00:00Z`)
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== requestedDate || requestedDate < today) {
      error = 'Chọn ngày khám từ hôm nay trở đi.'
    } else if (requestedDate === arrivalDate) {
      error = 'Chọn ngày khác với ngày hẹn hiện tại.'
    } else if (date.getUTCDay() === 0) {
      error = 'Chủ nhật không có ca khám. Vui lòng chọn ngày khác.'
    }
  }
  if (!error && message.length > rescheduleReasonLimit) error = 'Rút ngắn lý do để nội dung gửi không quá 500 ký tự.'
  return { message, error, valid: Boolean(detail) && !error }
}
