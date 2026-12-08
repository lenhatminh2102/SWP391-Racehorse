import { useEffect, useRef, useState } from 'react'
import { getAccessToken } from '../../../api/authService.js'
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

export function RegistrationBadge({ status, admission }) {
  const label = status === 'SUBMITTED'
    ? (admission?.status !== 'SUBMITTED' && admission?.statusLabel) || 'Đang chờ duyệt'
    : horseRegistrationStatuses[status] || 'Chưa cập nhật'
  return <HealthBadge tone={registrationTone[status] || 'pending'}>{label}</HealthBadge>
}

function OwnerHeader({ user, page }) {
  const [noticesOpen, setNoticesOpen] = useState(false)
  const [token] = useState(getAccessToken)
  const actions = useRef(null)
  const name = user.fullName?.trim() || 'Chủ ngựa'
  const parts = name.split(/\s+/)
  const initials = (parts.length > 1 ? parts[0][0] + parts.at(-1)[0] : parts[0].slice(0, 1)).toLocaleUpperCase('vi')

  useEffect(() => {
    if (!noticesOpen) return
    const current = actions.current
    const trigger = current.querySelector('[aria-expanded="true"]')
    function outside(event) {
      if (!current.contains(event.target)) setNoticesOpen(false)
    }
    function escape(event) {
      if (event.key === 'Escape') {
        setNoticesOpen(false)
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
  }, [noticesOpen])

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
          {token && <AdmissionNotifications token={token} role={user.role} open={noticesOpen} toggle={() => setNoticesOpen((open) => !open)} />}
          <a className="owner-account-trigger" href="/owner/profile" aria-label={`Hồ sơ cá nhân · ${name}`} aria-current={page === 'profile' ? 'page' : undefined}>
            <span className="owner-monogram" aria-hidden="true">{initials}</span>
            <span className="owner-account-name">{name}</span>
          </a>
        </div>
      </div>
    </header>
  )
}

export default function OwnerLayout({ user, page, children }) {
  const title = page === 'profile' ? 'Hồ sơ cá nhân' : navigation.find((item) => item.key === page)?.label || 'Ngựa của tôi'
  useEffect(() => { document.title = `${title} | HorseMaster` }, [title])

  return (
    <div className="owner-dashboard owner-site">
      <a className="owner-skip-link" href="#owner-main">Đến nội dung chính</a>
      <OwnerHeader user={user} page={page} />
      <main id="owner-main" className="owner-site-content" tabIndex={-1}>{children}</main>
    </div>
  )
}
