import horseMasterLogo from '../assets/images/horsemaster-logo.svg'
import { useEffect, useState } from 'react'
import { logout } from '../../api/authService.js'
import { getUnreadNotificationCount, listNotifications, markNotificationRead } from '../../api/notificationService.js'
import { VetIcon, VetPagination } from '../components/ui/VetControls.jsx'
import AdmissionExams from '../pages/veterinarian/AdmissionExams/AdmissionExams.jsx'
import { medicalPaths } from '../routes/workspaceRoutes.js'
import './VetLayout.css'

function Notifications({ token, open, toggle }) {
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [unread, setUnread] = useState(null)
  const [readError, setReadError] = useState('')
  const [marking, setMarking] = useState(false)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getUnreadNotificationCount({ token, signal: controller.signal })
      .then(({ count }) => {
        if (!controller.signal.aborted) setUnread(count)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [token, refresh])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    listNotifications({ page: page - 1, size: 4, token, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ data, page })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ error: error.message, page })
      })
    return () => controller.abort()
  }, [open, page, token, refresh])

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
    <div className="vet-menu">
      <button className="vet-header-button vet-bell" type="button" aria-label={unread == null ? 'Thông báo' : `Thông báo (${unread} chưa đọc)`} aria-expanded={open} onClick={() => {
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
        <section className="vet-popover vet-notices" aria-label="Thông báo nhập chuồng">
          <div className="vet-notices-heading"><h2>Thông báo</h2></div>
          {!visible && <p role="status">Đang tải thông báo…</p>}
          {visible?.error && <p role="alert">{visible.error}</p>}
          {readError && <p role="alert">{readError}</p>}
          {visible?.data && (visible.data.items.length === 0 ? <p>Chưa có thông báo.</p> : (
            <ul>{visible.data.items.map((notice) => (
              <li className="vet-live-notice" data-unread={!notice.read} key={notice.id}>
                <strong>{notice.title}</strong>
                <span>{notice.content}</span>
                {!notice.read && <button className="vet-text-button" type="button" onClick={() => markRead(notice)} disabled={marking}>Đánh dấu đã đọc</button>}
              </li>
            ))}</ul>
          ))}
          {visible?.data?.totalPages > 1 && <VetPagination label="Phân trang thông báo" page={page} totalPages={visible.data.totalPages} onPage={setPage} />}
        </section>
      )}
    </div>
  )
}

function VetHeader({ user, token }) {
  const [openMenu, setOpenMenu] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  function toggle(menu) {
    setOpenMenu((current) => current === menu ? '' : menu)
  }

  async function signOut() {
    setLoggingOut(true)
    try {
      await logout()
    } finally {
      window.location.replace('/')
    }
  }

  return (
    <header className="vet-topbar">
      <div className="vet-topbar-inner">
        <a className="vet-brand" href={medicalPaths.dashboard} aria-label="HorseMaster, tổng quan bác sĩ thú y">
          <img className="vet-brand-mark" src={horseMasterLogo} alt="" />
          HorseMaster
        </a>
        <nav className="vet-nav" aria-label="Điều hướng bác sĩ thú y">
          <a href={medicalPaths.dashboard} aria-current="page">Khám nhập chuồng</a>
        </nav>
        <div className="vet-account" onKeyDown={(event) => {
          if (event.key === 'Escape' && openMenu) {
            event.currentTarget.querySelector('[aria-expanded="true"]')?.focus()
            setOpenMenu('')
          }
        }}>
          <Notifications token={token} open={openMenu === 'notifications'} toggle={() => toggle('notifications')} />
          <div className="vet-menu">
            <button className="vet-header-button vet-profile" type="button" aria-label="Tài khoản bác sĩ thú y" aria-expanded={openMenu === 'profile'} onClick={() => toggle('profile')}>
              <span className="vet-avatar" aria-hidden="true">TY</span>
              <span className="vet-profile-text"><strong>Bác sĩ thú y</strong><small>Khu chăm sóc ngựa</small></span>
              <VetIcon name="chevronDown" />
            </button>
            {openMenu === 'profile' && (
              <section className="vet-popover vet-profile-popover" aria-label="Tài khoản">
                <strong>{user?.fullName || 'Bác sĩ thú y'}</strong>
                <a href="/">Về trang chủ</a>
                <button className="vet-button" type="button" onClick={signOut} disabled={loggingOut}><VetIcon name="logout" /> Đăng xuất</button>
              </section>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

export default function VetLayout({ user, session }) {
  return (
    <div className="vet-app">
      <a className="vet-skip" href="#vet-main">Đến nội dung chính</a>
      <VetHeader user={user} token={session.token} />
      <main className="vet-content" id="vet-main" tabIndex={-1}>
        <AdmissionExams session={session} />
        <footer className="vet-footer"><span>HorseMaster / Khu bác sĩ thú y</span></footer>
      </main>
    </div>
  )
}
