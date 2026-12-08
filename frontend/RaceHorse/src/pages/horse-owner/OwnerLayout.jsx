import { useEffect, useRef, useState } from 'react'
import { getAccessToken, logout } from '../../../api/authService.js'
import { horseRegistrationStatuses } from '../../../api/horseService.js'
import horseMasterLogo from '../../assets/images/horsemaster-logo.svg'
import AdmissionNotifications from '../../components/common/AdmissionNotifications.jsx'
import './OwnerControls.css'
import './OwnerLayout.css'

const navigation = [
  { key: 'home', href: '/', label: 'Trang chủ' },
  { key: 'horses', href: '/owner/horses', label: 'Ngựa của tôi' },
  { key: 'health', href: '/owner/health', label: 'Sức khỏe' },
  { key: 'training', href: '/owner/training', label: 'Huấn luyện' },
]

export function HealthBadge({ tone, children }) {
  return <span className={`owner-health-badge owner-health-badge-${tone}`}><span />{children}</span>
}

const registrationTone = { APPROVED: 'ready', SUBMITTED: 'watch', REJECTED: 'danger', DRAFT: 'pending' }

export function RegistrationBadge({ status }) {
  return <HealthBadge tone={registrationTone[status] || 'pending'}>{horseRegistrationStatuses[status] || 'Chưa cập nhật'}</HealthBadge>
}

function OwnerHeader({ user, page }) {
  const [menu, setMenu] = useState(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [token] = useState(getAccessToken)
  const actions = useRef(null)
  const parts = (user.fullName || 'Chủ ngựa').trim().split(/\s+/)
  const initials = (parts.length > 1 ? parts[0][0] + parts.at(-1)[0] : parts[0].slice(0, 1)).toLocaleUpperCase('vi')

  useEffect(() => {
    if (!menu) return
    const current = actions.current
    const trigger = current.querySelector('[aria-expanded="true"]')
    function outside(event) {
      if (!current.contains(event.target)) setMenu(null)
    }
    function escape(event) {
      if (event.key === 'Escape') {
        setMenu(null)
        trigger?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [menu])

  async function handleLogout() {
    setIsLoggingOut(true)
    try {
      await logout()
    } finally {
      window.location.replace('/')
    }
  }

  return (
    <header className="owner-site-header">
      <div className="owner-masthead">
        <a href="/" className="owner-wordmark" aria-label="HorseMaster, trang chủ">
          <img src={horseMasterLogo} width="38" height="38" alt="" />
          <span translate="no">HorseMaster</span>
        </a>
        <nav className="owner-site-nav" aria-label="Điều hướng chủ ngựa">
          {navigation.map((item) => (
            <a key={item.key} href={item.href} aria-current={page === item.key ? 'page' : undefined}>{item.label}</a>
          ))}
        </nav>
        <div ref={actions} className="owner-account-actions">
          {token && <AdmissionNotifications token={token} role={user.role} open={menu === 'notifications'} toggle={() => setMenu(menu === 'notifications' ? null : 'notifications')} />}
          <button className="owner-account-trigger" type="button" aria-expanded={menu === 'account'} aria-label={`Tài khoản của ${user.fullName || 'chủ ngựa'}`} onClick={() => setMenu(menu === 'account' ? null : 'account')}>
            <span className="owner-monogram" aria-hidden="true">{initials}</span>
            <span className="owner-account-name">{user.fullName || 'Chủ ngựa'}</span>
            <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" /></svg>
          </button>
          {menu === 'account' && <div className="owner-account-popover">
            <a href="/owner/horses?profile=1">Hồ sơ chủ ngựa</a>
            <button type="button" disabled={isLoggingOut} onClick={handleLogout}>{isLoggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</button>
          </div>}
        </div>
      </div>
    </header>
  )
}

export default function OwnerLayout({ user, page, children }) {
  const title = navigation.find((item) => item.key === page)?.label || 'Ngựa của tôi'
  useEffect(() => { document.title = `${title} | HorseMaster` }, [title])

  return (
    <div className="owner-dashboard owner-site">
      <a className="owner-skip-link" href="#owner-main">Đến nội dung chính</a>
      <OwnerHeader user={user} page={page} />
      <main id="owner-main" className="owner-site-content" tabIndex={-1}>{children}</main>
      <footer className="owner-site-footer">
        <span translate="no">HorseMaster</span>
        <a href="/">Về trang chủ</a>
      </footer>
    </div>
  )
}
