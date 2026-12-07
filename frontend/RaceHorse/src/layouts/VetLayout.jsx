import horseMasterLogo from '../assets/images/horsemaster-logo.svg'
import { useState } from 'react'
import { logout } from '../../api/authService.js'
import AdmissionNotifications from '../components/common/AdmissionNotifications.jsx'
import { VetIcon } from '../components/ui/VetControls.jsx'
import AdmissionExams from '../pages/veterinarian/AdmissionExams/AdmissionExams.jsx'
import { medicalPaths } from '../routes/workspaceRoutes.js'
import './VetLayout.css'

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
          <AdmissionNotifications token={token} role={user.role} open={openMenu === 'notifications'} toggle={() => toggle('notifications')} />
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

export default function VetLayout({ user, session, admissionId }) {
  return (
    <div className="vet-app">
      <a className="vet-skip" href="#vet-main">Đến nội dung chính</a>
      <VetHeader user={user} token={session.token} />
      <main className="vet-content" id="vet-main" tabIndex={-1}>
        <AdmissionExams session={session} admissionId={admissionId} />
        <footer className="vet-footer"><span>HorseMaster / Khu bác sĩ thú y</span></footer>
      </main>
    </div>
  )
}
