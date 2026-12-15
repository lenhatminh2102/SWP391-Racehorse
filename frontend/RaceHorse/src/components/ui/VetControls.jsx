import { useEffect, useId, useRef, useState } from 'react'

const icons = {
  activity: <path d="M2 12h5l3-8 4 16 3-8h5" />,
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></>,
  chevronLeft: <path d="m15 18-6-6 6-6" />,
  chevronRight: <path d="m9 18 6-6-6-6" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  vaccine: <><path d="m18 2 4 4M17 7l-6-6m3 3-3 3m5 5 4-4M11 7l6 6-8 8-6-6Zm-6 10-3 5m7-9 2 2m0-4 2 2" /></>,
  deworm: <><path d="M4.7 4.7a4.6 4.6 0 0 1 6.5 0l8.1 8.1a4.6 4.6 0 0 1-6.5 6.5l-8.1-8.1a4.6 4.6 0 0 1 0-6.5Z" /><path d="m8.9 15.1 6.2-6.2" /></>,
  farrier: <path d="M7.2 3H4.5C3.1 6.9 3 10 3 12a9 9 0 0 0 18 0c0-2-.1-5.1-1.5-9h-2.7c1 4 1 6.8 1 8.5a5.8 5.8 0 0 1-11.6 0c0-1.7 0-4.5 1-8.5Z" />,
  bell: <path d="M17 8a5 5 0 1 0-10 0c0 6-3 7-3 9h16c0-2-3-3-3-9Zm-7 12h4" />,
  check: <path d="m5 12 4 4 10-10" />,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3" /></>,
  unlock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 7-2.6M12 14v3" /></>,
  clipboard: <><rect x="8" y="2" width="8" height="5" rx="1" /><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M8 12h8m-8 5h8" /></>,
  edit: <><path d="m15 5 4 4M4 20l4-.7L21 6l-4-4L4.7 16Z" /></>,
  horse: <><path d="M4 19c2-1 3-3 3-6L6 9l3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2m4 2 2-3 3 1-1 4M10 11h.01" /></>,
  cross: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  arrowRight: <path d="M4 12h16m-6-6 6 6-6 6" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  phone: <path d="M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a13 13 0 0 1-7-7l2-2-2-5Z" />,
  logout: <><path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
}

export function VetIcon({ name }) {
  return (
    <svg className="vet-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {icons[name]}
    </svg>
  )
}

export function VetDialog({ title, onClose, children }) {
  const dialog = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog ref={dialog} className="vet-dialog" aria-labelledby={titleId} onCancel={(event) => {
      event.stopPropagation()
      event.preventDefault()
      onClose()
    }}>
      <div className="vet-dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <button className="vet-button vet-icon-button" type="button" aria-label="Đóng" onClick={onClose}><VetIcon name="close" /></button>
      </div>
      {children}
    </dialog>
  )
}

export function VetPagination({ page, totalPages, onPage, label = 'Phân trang' }) {
  return (
    <nav className="vet-pagination" aria-label={label}>
      <button type="button" className="vet-button vet-icon-button" disabled={page <= 1} aria-label="Trang trước" onClick={() => onPage(page - 1)}><VetIcon name="chevronLeft" /></button>
      <span aria-live="polite">Trang {page} / {totalPages}</span>
      <button type="button" className="vet-button vet-icon-button" disabled={page >= totalPages} aria-label="Trang sau" onClick={() => onPage(page + 1)}><VetIcon name="chevronRight" /></button>
    </nav>
  )
}

export function VetDeleteDialog({ title, description, onClose, onConfirm }) {
  const [failed, setFailed] = useState(false)
  return (
    <VetDialog title={title} onClose={onClose}>
      <form onSubmit={(event) => {
        event.preventDefault()
        if (onConfirm()) onClose()
        else setFailed(true)
      }}>
        <p>{description}</p>
        {failed && <p className="vet-message vet-error" role="alert">Không xóa được bản ghi. Kiểm tra dữ liệu liên quan rồi thử lại.</p>}
        <div className="vet-actions">
          <button type="button" className="vet-button" autoFocus onClick={onClose}>Hủy</button>
          <button type="submit" className="vet-button vet-danger-button">Xác nhận xóa</button>
        </div>
      </form>
    </VetDialog>
  )
}
