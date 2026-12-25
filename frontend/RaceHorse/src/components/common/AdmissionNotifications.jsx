import { useEffect, useId, useRef, useState } from 'react'
import { getUnreadNotificationCount, listNotifications, markNotificationRead, vetBell } from '../../../client-api/notificationService.js'
import { getAdmissionRoute, getMedicalNotificationPath } from '../../routes/workspaceRoutes.js'
import { trainingNotificationPath } from '../../features/training/trainingRules.js'
import { VetIcon, VetPagination } from '../ui/VetControls.jsx'
import '../../layouts/VetLayout.css'
import './OwnerNotifications.css'

export default function AdmissionNotifications({ token, role, vetId, open: controlledOpen, toggle: controlledToggle }) {
  const [localOpen, setLocalOpen] = useState(false)
  const open = controlledOpen ?? localOpen
  const toggle = controlledToggle ?? (() => setLocalOpen((value) => !value))
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [unread, setUnread] = useState(null)
  const [readError, setReadError] = useState('')
  const [marking, setMarking] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const panelId = useId()
  const menu = useRef(null)
  const trigger = useRef(null)

  useEffect(() => {
    if (!['GROOM', 'VETERINARIAN', 'HEAD_TRAINER'].includes(role)) return
    const refreshList = () => setRefresh((value) => value + 1)
    const timer = window.setInterval(refreshList, 30000)
    window.addEventListener('medical-notification-read', refreshList)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('medical-notification-read', refreshList)
    }
  }, [role])

  useEffect(() => {
    if (!open || controlledOpen !== undefined) return
    function dismissOutside(event) {
      if (!menu.current?.contains(event.target)) setLocalOpen(false)
    }
    function onKeyDown(event) {
      if (event.key !== 'Escape') return
      setLocalOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('focusin', dismissOutside)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('focusin', dismissOutside)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, controlledOpen])

  useEffect(() => {
    if (role === 'VETERINARIAN') return
    const controller = new AbortController()
    getUnreadNotificationCount({ token, signal: controller.signal })
      .then(({ count }) => {
        if (!controller.signal.aborted) setUnread(count)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [token, refresh, role])

  useEffect(() => {
    const vet = role === 'VETERINARIAN'
    if (!open && !vet) return
    const controller = new AbortController()
    const options = { page: page - 1, token, signal: controller.signal }
    const request = vet ? vetBell({ ...options, vetId, open })
      : listNotifications({ ...options, size: 4 }).then(data => ({ data }))
    request.then(({ unread, data }) => {
        if (controller.signal.aborted) return
        if (vet) setUnread(unread)
        if (open) setResult({ data, page })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ error: error.message, page })
      })
    return () => controller.abort()
  }, [open, page, token, refresh, role, vetId])

  async function markRead(notice) {
    setReadError('')
    setMarking(true)
    try {
      await markNotificationRead(notice.id, token)
      setResult(null)
      setRefresh((previous) => previous + 1)
    } catch (error) {
      setReadError(error.message)
    } finally {
      setMarking(false)
    }
  }

  const visible = result?.page === page ? result : null
  return (
    <div className="vet-menu admission-notification-menu" data-owner={role === 'HORSE_OWNER' || undefined} ref={menu}>
      <button ref={trigger} className="vet-header-button vet-bell" type="button" aria-label={unread == null ? 'Thông báo' : `Thông báo (${unread} chưa đọc)`} aria-controls={open ? panelId : undefined} aria-expanded={open} onClick={() => {
        if (!open) setRefresh((previous) => previous + 1)
        setResult(null)
        setReadError('')
        setPage(1)
        toggle()
      }}>
        <VetIcon name="bell" />
        {unread > 0 && <span aria-hidden="true">{unread}</span>}
      </button>
      {open && (
        <section id={panelId} className="vet-popover vet-notices" aria-label="Thông báo">
          <div className="vet-notices-heading"><h2>Thông báo</h2></div>
          {!visible && <p role="status">Đang tải thông báo…</p>}
          {visible?.error && <div><p role="alert">{visible.error}</p><button type="button" className="vet-text-button" onClick={() => { setResult(null); setRefresh((value) => value + 1) }}>Thử lại</button></div>}
          {readError && <p role="alert">{readError}</p>}
          {visible?.data && (visible.data.items.length === 0 ? <p>Chưa có thông báo.</p> : (
            <ul>{visible.data.items.map((notice) => {
              const trainingPath = trainingNotificationPath(notice.link, role)
              const medicalPath = getMedicalNotificationPath(notice.link, role, notice.read ? null : notice.id)
              return (
                <li className="vet-live-notice" data-unread={!notice.read} key={notice.id}>
                  <strong>{notice.title}</strong>
                  <span>{notice.content}</span>
                  {getAdmissionRoute(notice.link)?.role === role && <a className="admission-notification-link" href={notice.link} onClick={toggle}>Mở hồ sơ</a>}
                  {trainingPath && <a className="admission-notification-link" href={trainingPath} onClick={toggle}>Mở huấn luyện</a>}
                  {medicalPath && <a className="admission-notification-link" href={medicalPath} onClick={toggle}>{medicalPath.includes('?incidentId=') ? 'Mở báo cáo' : 'Xem chi tiết'}</a>}
                  {!notice.read && <button className="vet-text-button" type="button" onClick={() => markRead(notice)} disabled={marking}>Đánh dấu đã đọc</button>}
                </li>
              )
            })}</ul>
          ))}
          {visible?.data?.totalPages > 1 && <VetPagination label="Phân trang thông báo" page={page} totalPages={visible.data.totalPages} onPage={setPage} />}
        </section>
      )}
    </div>
  )
}
