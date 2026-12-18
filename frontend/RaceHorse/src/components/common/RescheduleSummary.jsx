import './RescheduleSummary.css'

const labels = {
  PENDING: 'Chờ quản lý xử lý',
  APPROVED: 'Đã chấp thuận',
  DECLINED: 'Đã từ chối',
  CLOSED: 'Đã đóng',
}

const format = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short',
})

function timeLabel(value) {
  const date = new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : value + '+07:00')
  return Number.isFinite(date.getTime()) ? format.format(date) : ''
}

export default function RescheduleSummary({ request, children }) {
  if (!request) return null
  const { status, reason, resolutionReason, requestedAt, resolvedAt } = request
  return (
    <section className="admission-reschedule-summary" aria-label="Yêu cầu đổi lịch khám">
      <div>
        <strong>Yêu cầu đổi lịch khám</strong>
        <span role="status" data-status={status}>{labels[status] || 'Đang cập nhật'}</span>
      </div>
      <p><b>Lý do</b> · {reason}</p>
      {resolutionReason && <p><b>Phản hồi của CLB</b> · {resolutionReason}</p>}
      {status === 'PENDING' && <p>Lịch khám hiện tại vẫn có hiệu lực cho đến khi CLB xác nhận lịch mới.</p>}
      {status === 'DECLINED' && <p>CLB giữ nguyên lịch khám hiện tại.</p>}
      {requestedAt && <small>Đã gửi lúc {timeLabel(requestedAt)}{resolvedAt && ` · Xử lý lúc ${timeLabel(resolvedAt)}`}</small>}
      {children}
    </section>
  )
}
