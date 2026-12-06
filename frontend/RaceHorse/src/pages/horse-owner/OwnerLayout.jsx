import horseMasterLogo from '../../assets/images/horsemaster-logo.svg'
import { useState } from 'react'
import { logout as logoutUser } from '../../../api/authService.js'
import { getOwnerHorses } from '../../../demo/ownerData.js'
import './Dashboard/Dashboard.css'

const navigation = [
  { href: '/owner/dashboard', label: 'Tổng quan', icon: 'grid', key: 'dashboard' },
  { href: '/owner/horses', label: 'Ngựa của tôi', icon: 'horse', key: 'horses' },
  { href: '/owner/health', label: 'Sức khỏe', icon: 'heart', key: 'health' },
  { href: '/owner/schedule', label: 'Lịch huấn luyện', icon: 'calendar', key: 'schedule' },
  { href: '/owner/notes', label: 'Ghi chú', icon: 'note', key: 'notes' },
]

function Icon({ name }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    horse: <><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></>,
    heart: <path d="M20.8 8.8c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10A4.8 4.8 0 0112 6.3a4.8 4.8 0 018.8 2.5Z" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    note: <><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h8" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 012 2v14a2 2 0 01-2 2h-6" /></>,
  }

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

export function HealthBadge({ tone, children }) {
  return <span className={`owner-health-badge owner-health-badge-${tone}`}><span />{children}</span>
}

export default function OwnerLayout({ user, page, children, horseCount }) {
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const displayedHorseCount = Number.isFinite(horseCount) ? horseCount : getOwnerHorses().length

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
              {item.key === 'horses' && <span className="owner-nav-count">{String(displayedHorseCount).padStart(2, '0')}</span>}
            </a>
          ))}
        </nav>
        <div className="owner-sidebar-bottom">
          <div className="owner-club-mark">CLB</div>
          <div><strong>Trung tâm Ngựa Việt</strong><span>Thành viên từ 2024</span></div>
        </div>
      </aside>

      <main className="owner-main">
        <header className="owner-topbar">
          <div className="owner-breadcrumb"><a href="/owner/dashboard">HorseMaster</a><span>/</span>Khu vực chủ ngựa</div>
          <div className="owner-profile-menu">
            <div className="owner-avatar" aria-hidden="true">{(user?.fullName || 'CN').trim().slice(0, 1).toUpperCase()}</div>
            <div className="owner-profile-text"><strong>{user?.fullName || 'Chủ sở hữu'}</strong><span>Chủ sở hữu Ngựa</span></div>
            <button className="owner-logout" type="button" onClick={handleLogout} disabled={isLoggingOut} aria-label="Đăng xuất" title="Đăng xuất"><Icon name="logout" /></button>
          </div>
        </header>

        <div className="owner-content">
          {children}
          <footer className="owner-footer"><span>HorseMaster · Thông tin dành riêng cho chủ sở hữu</span><span>Dữ liệu trình diễn, chưa đồng bộ hệ thống thực tế</span></footer>
        </div>
      </main>
    </div>
  )
}
