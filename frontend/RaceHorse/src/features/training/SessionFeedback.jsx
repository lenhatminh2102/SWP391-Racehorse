const statusLabels = { PLANNED: 'Đã lên lịch', BLOCKED: 'Tạm chặn', IN_PROGRESS: 'Đang thực hiện', DONE: 'Đã hoàn thành', CANCELED: 'Đã hủy', MISSED: 'Bỏ lỡ' }

export function QueryFeedback({ query, loadingText, errorText }) {
  if (query.loading && query.data == null) return <p className="training-session-feedback" role="status">{loadingText}</p>
  if (!query.error) return null
  return (
    <div className="training-session-feedback">
      <p className="training-error" role="alert">{errorText || query.error.message}</p>
      <button type="button" className="training-button" onClick={query.reload}>Thử lại</button>
    </div>
  )
}

export function SessionStatus({ session }) {
  return <span className="training-session-status" data-status={session.status}>{session.statusName || statusLabels[session.status]}</span>
}

export function OwnerPagination({ page, setPage, totalPages = 0 }) {
  if (!page && totalPages <= 1) return null
  return (
    <nav className="training-row-actions" aria-label="Phân trang buổi tập">
      <button className="training-button" type="button" disabled={!page} onClick={() => setPage(page - 1)}>Trước</button>
      <span>Trang {page + 1}{totalPages ? ' / ' + totalPages : ''}</span>
      <button className="training-button" type="button" disabled={page + 1 >= totalPages} onClick={() => setPage(page + 1)}>Sau</button>
    </nav>
  )
}
