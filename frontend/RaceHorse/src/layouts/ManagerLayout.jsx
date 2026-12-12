import horseMasterLogo from '../assets/images/horsemaster-logo.svg'
import { useEffect, useRef, useState } from 'react'
import { getStaffProfilePath } from '../routes/workspaceRoutes.js'
import AdmissionNotifications from '../components/common/AdmissionNotifications.jsx'
import './ManagerLayout.css'

const sections = [
  {
    title: 'Câu lạc bộ',
    links: [
      { id: 'dashboard', href: '/manager/dashboard', label: 'Tổng quan', icon: 'grid' },
      { id: 'horses', href: '/manager/horses', label: 'Đàn ngựa', icon: 'horse' },
      { id: 'stalls', href: '/manager/stalls', label: 'Chuồng trại', icon: 'box' },
      { id: 'training', href: '/manager/training', label: 'Huấn luyện', icon: 'activity' },
      { id: 'health', href: '/manager/health', label: 'Giám sát sức khỏe', icon: 'heart' },
      { id: 'incidents', href: '/manager/incidents', label: 'Sự cố chuồng trại', icon: 'list' },
      { id: 'vet-shifts', href: '/manager/vet-shifts', label: 'Lịch trực thú y', icon: 'calendar' },
    ],
  },
  {
    title: 'Quản trị',
    links: [
      { id: 'staff', href: '/manager/staff', label: 'Nhân sự', icon: 'users' },
      { id: 'access', href: '/manager/access', label: 'Phân quyền', icon: 'shield' },
    ],
  },
]

function Icon({ name }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    horse: <><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></>,
    heart: <path d="M20.8 8.8c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10A4.8 4.8 0 0 1 12 6.3a4.8 4.8 0 0 1 8.8 2.5Z" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    box: <><path d="m21 8-9-5-9 5v8l9 5 9-5z" /><path d="m3.3 7.7 8.7 5 8.7-5M12 22V13" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
    chart: <><path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-5 5" /></>,
    list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

export { Icon as ManagerIcon }

export default function ManagerLayout({ user, token, page, children }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuTrigger = useRef(null)
  const menuClose = useRef(null)
  const name = user.fullName?.trim() || user.roleName || 'Quản lý'
  const currentPage = sections.flatMap((section) => section.links).find((link) => link.id === page)?.label
  const currentTitle = page === 'profile' ? 'Hồ sơ cá nhân' : currentPage || 'Quản lý câu lạc bộ'

  useEffect(() => {
    if (menuOpen) menuClose.current?.focus()
  }, [menuOpen])

  function closeMenu() {
    setMenuOpen(false)
    menuTrigger.current?.focus()
  }

  return (
    <div className="manager-app">
      <a className="manager-skip" href="#manager-main">Đến nội dung chính</a>
      <aside
        id="manager-sidebar"
        className={`manager-sidebar${menuOpen ? ' is-open' : ''}`}
        onKeyDown={(event) => {
          if (menuOpen && event.key === 'Escape') closeMenu()
        }}
      >
        <div className="manager-sidebar-head">
          <a className="manager-brand" href="/manager/dashboard">
            <img className="manager-brand-mark" src={horseMasterLogo} alt="" width="38" height="38" />
            <b translate="no">HorseMaster</b>
          </a>
          <button className="manager-drawer-close" ref={menuClose} type="button" aria-label="Đóng điều hướng" onClick={closeMenu}>
            <Icon name="close" />
          </button>
        </div>
        <nav className="manager-nav" aria-label="Điều hướng quản lý">
          {sections.map((section) => (
            <div className="manager-nav-group" key={section.title}>
              <p className="manager-nav-caption">{section.title}</p>
              {section.links.map((item) => (
                <a href={item.href} key={item.id} aria-current={page === item.id ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
                  <Icon name={item.icon} /><span>{item.label}</span>
                </a>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <main className="manager-main" id="manager-main" tabIndex={-1}>
        <header className="manager-topbar">
          <button className="manager-menu-toggle" ref={menuTrigger} type="button" aria-label="Mở điều hướng" aria-expanded={menuOpen}
            aria-controls="manager-sidebar" onClick={() => setMenuOpen(true)}><Icon name="menu" /></button>
          <div className="manager-crumb">
            <a href="/manager/dashboard">Quản lý câu lạc bộ</a>
            <span className="manager-crumb-divider" aria-hidden="true">/</span>
            <span className="manager-crumb-role">{currentTitle}</span>
          </div>
          <div className="manager-account">
            {token && <AdmissionNotifications token={token} role={user.role} />}
            <a className="account-profile-link" href={getStaffProfilePath(user.role)} aria-label={`Hồ sơ cá nhân · ${name}`} aria-current={page === 'profile' ? 'page' : undefined}>
              <span className="manager-avatar" aria-hidden="true">{name.slice(0, 1).toLocaleUpperCase('vi')}</span>
              <span className="manager-account-copy"><b>{name}</b><small>{user.roleName}</small></span>
            </a>
          </div>
        </header>
        <div className="manager-content">{children}</div>
      </main>
      {menuOpen && <button className="manager-scrim" type="button" tabIndex={-1} aria-label="Đóng điều hướng" onClick={closeMenu} />}
    </div>
  )
}
