import horseMasterLogo from '../../assets/images/horsemaster-logo.svg'
import { useState } from 'react'
import { getAccessToken, logout as logoutUser } from '../../../api/authService.js'
import AdmissionNotifications from '../../components/common/AdmissionNotifications.jsx'
import { horseRegistrationStatuses } from '../../../api/horseService.js'
import './Dashboard/Dashboard.css'

const navigation = [
  { href: '/owner/dashboard', label: 'Tổng quan', icon: 'grid', key: 'dashboard' },
  { href: '/owner/horses', label: 'Ngựa của tôi', icon: 'horse', key: 'horses' },
  { href: '/owner/health', label: 'Sức khỏe', icon: 'heart', key: 'health' },
]

function Icon({ name }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    heart: <path d="M20.8 8.8c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10A4.8 4.8 0 0 1 12 6.3a4.8 4.8 0 0 1 8.8 2.5Z" />,
    horse: <><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 012 2v14a2 2 0 01-2 2h-6" /></>,
  }

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

export function HealthBadge({ tone, children }) {
  return <span className={`owner-health-badge owner-health-badge-${tone}`}><span />{children}</span>
}

const registrationTone = { APPROVED: 'ready', SUBMITTED: 'watch', REJECTED: 'danger', DRAFT: 'pending' }

export function RegistrationBadge({ status }) {
  return <HealthBadge tone={registrationTone[status] || 'pending'}>{horseRegistrationStatuses[status] || 'Chưa cập nhật'}</HealthBadge>
}

export default function OwnerLayout({ user, page, children, horseCount }) {
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [token] = useState(getAccessToken)

  async function handleLogout() {
    setIsLoggingOut(true)
    try {
      await logoutUser()
    } finally {
      window.location.replace('/')
    }
  }

  return (
    <div className="owner-dashboard">
      <aside className="owner-sidebar">
        <a className="owner-brand" href="/" aria-label="HorseMaster - trang chủ">
          <img className="owner-brand-mark" src={horseMasterLogo} alt="" />
          <span>HorseMaster</span>
        </a>
        <p className="owner-sidebar-label">KHÔNG GIAN CỦA BẠN</p>
        <nav className="owner-side-nav" aria-label="Điều hướng chủ ngựa">
          {navigation.map((item) => (
            <a className={page === item.key ? 'is-active' : ''} href={item.href} key={item.key} aria-current={page === item.key ? 'page' : undefined}>
              <Icon name={item.icon} />{item.label}
              {item.key === 'horses' && horseCount != null && <span className="owner-nav-count">{String(horseCount).padStart(2, '0')}</span>}
            </a>
          ))}
        </nav>
      </aside>

      <main className="owner-main">
        <header className="owner-topbar">
          <div className="owner-breadcrumb"><a href="/owner/dashboard">HorseMaster</a><span>/</span>Khu vực chủ ngựa</div>
          <div className="owner-profile-menu">
            {token && <AdmissionNotifications token={token} role={user.role} />}
            <div className="owner-avatar" aria-hidden="true">{(user?.fullName || 'CN').trim().slice(0, 1).toUpperCase()}</div>
            <div className="owner-profile-text"><strong>{user?.fullName || 'Chủ sở hữu'}</strong><span>Chủ sở hữu Ngựa</span></div>
            <button className="owner-logout" type="button" onClick={handleLogout} disabled={isLoggingOut} aria-label="Đăng xuất" title="Đăng xuất"><Icon name="logout" /></button>
          </div>
        </header>

        <div className="owner-content">
          {children}
          <footer className="owner-footer"><span>HorseMaster · Thông tin dành riêng cho chủ sở hữu</span></footer>
        </div>
      </main>
    </div>
  )
}
