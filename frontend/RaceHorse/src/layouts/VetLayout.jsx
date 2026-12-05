import horseMasterLogo from '../assets/images/horsemaster-logo.svg'
import { useEffect, useState } from 'react'
import { logout } from '../../api/authService.js'
import { getOwnerToday, OWNER_HORSES_STORAGE_KEY } from '../../demo/ownerData.js'
import { careTypes, formatVetDate, getVetData, getVetHorses, getVetNotifications, saveVetData, vetStorageKey } from '../../demo/vetData.js'
import { VetIcon, VetPagination } from '../components/ui/VetControls.jsx'
import HerdHealth from '../pages/veterinarian/HerdHealth/HerdHealth.jsx'
import HealthRecords from '../pages/veterinarian/MedicalRecords/HealthRecords.jsx'
import CareSchedule from '../pages/veterinarian/PreventiveCare/CareSchedule.jsx'
import Prescriptions from '../pages/veterinarian/Treatments/Prescriptions.jsx'
import { medicalPaths } from '../routes/workspaceRoutes.js'
import { paginateVet } from '../utils/vetPagination.js'
import './VetLayout.css'

const pages = {
  dashboard: { label: 'Tổng quan', Content: HerdHealth },
  health: { label: 'Hồ sơ sức khỏe', Content: HealthRecords },
  care: { label: 'Lịch chăm sóc', Content: CareSchedule },
  prescriptions: { label: 'Đơn thuốc', Content: Prescriptions },
}

const noticeLabels = { overdue: 'Quá hạn', today: 'Đến hạn hôm nay', upcoming: 'Sắp đến hạn' }

function VetHeader({ user, page, notices, horses, markRead }) {
  const [openMenu, setOpenMenu] = useState('')
  const [noticePage, setNoticePage] = useState(1)
  const [loggingOut, setLoggingOut] = useState(false)
  const unread = notices.filter((notice) => !notice.read)
  const { items: visibleNotices, page: currentNoticePage, totalPages: noticePages } = paginateVet(notices, noticePage, 4)

  function toggle(menu) {
    if (menu === 'notifications') setNoticePage(1)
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
          {Object.entries(pages).map(([key, item]) => (
            <a href={medicalPaths[key]} key={key} aria-current={page === key ? 'page' : undefined}>{item.label}</a>
          ))}
        </nav>
        <div className="vet-account" onKeyDown={(event) => {
          if (event.key === 'Escape' && openMenu) {
            event.currentTarget.querySelector('[aria-expanded="true"]')?.focus()
            setOpenMenu('')
          }
        }}>
          <div className="vet-menu">
            <button className="vet-header-button vet-bell" type="button" aria-label={`Thông báo (${unread.length} chưa đọc)`} aria-expanded={openMenu === 'notifications'} onClick={() => toggle('notifications')}>
              <VetIcon name="bell" />
              {unread.length > 0 && <span aria-hidden="true">{unread.length}</span>}
            </button>
            {openMenu === 'notifications' && (
              <section className="vet-popover vet-notices" aria-label="Thông báo chăm sóc">
                <div className="vet-notices-heading">
                  <h2>Thông báo chăm sóc</h2>
                  {unread.length > 0 && <button className="vet-text-button" type="button" onClick={() => markRead(unread)}>Đánh dấu đã đọc</button>}
                </div>
                {notices.length === 0 ? <p>Chưa có thông báo chăm sóc.</p> : (
                  <ul>{visibleNotices.map((notice) => {
                    const horse = horses.find((item) => item.id === notice.horseId)
                    return (
                      <li key={notice.key}>
                        <a data-unread={!notice.read} href={`${medicalPaths.care}?day=${notice.dueDate}`} onClick={() => markRead([notice])}>
                          <strong>{careTypes[notice.type]} / {horse?.name || notice.horseId}</strong>
                          <span>{noticeLabels[notice.status]}, {formatVetDate(notice.dueDate)}</span>
                        </a>
                      </li>
                    )
                  })}</ul>
                )}
                {notices.length > 0 && <VetPagination label="Phân trang thông báo" page={currentNoticePage} totalPages={noticePages} onPage={setNoticePage} />}
              </section>
            )}
          </div>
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

export default function VetLayout({ user, page }) {
  const [today, setToday] = useState(getOwnerToday)
  const [data, setData] = useState(getVetData)
  const [error, setError] = useState('')
  const { Content } = pages[page]
  const horses = getVetHorses(data)

  useEffect(() => {
    getVetData(getOwnerToday(), true)

    function refresh() {
      const date = getOwnerToday()
      setToday(date)
      setData(getVetData(date))
    }

    function syncStorage(event) {
      if (!event.key || [vetStorageKey, OWNER_HORSES_STORAGE_KEY].includes(event.key)) refresh()
    }

    const clock = window.setInterval(() => setToday(getOwnerToday()), 60_000)
    window.addEventListener('storage', syncStorage)
    window.addEventListener('pageshow', refresh)
    return () => {
      window.clearInterval(clock)
      window.removeEventListener('storage', syncStorage)
      window.removeEventListener('pageshow', refresh)
    }
  }, [])

  function update(transform) {
    const previous = getVetData(today)
    const next = transform(previous)
    if (next === previous) return true
    if (!saveVetData(next)) {
      setError('Không lưu được thay đổi. Hãy bật lưu trữ trong trình duyệt rồi thử lại.')
      return false
    }

    setData(next)
    setError('')
    return true
  }

  function markRead(notices) {
    update((previous) => ({
      ...previous,
      readNotices: {
        ...Object.fromEntries(Object.entries(previous.readNotices).filter(([key]) => key.endsWith(`:${today}`))),
        ...Object.fromEntries(notices.map((notice) => [notice.key, true])),
      },
    }))
  }

  return (
    <div className="vet-app">
      <a className="vet-skip" href="#vet-main">Đến nội dung chính</a>
      <VetHeader user={user} page={page} horses={horses} notices={getVetNotifications(data, today)} markRead={markRead} />
      <main className="vet-content" id="vet-main" tabIndex={-1}>
        {error && <p className="vet-message vet-error" role="alert">{error}</p>}
        <Content key={page} data={data} horses={horses} update={update} today={today} />
        <footer className="vet-footer"><span>Dữ liệu demo</span><span>HorseMaster / Khu bác sĩ thú y</span></footer>
      </main>
    </div>
  )
}
