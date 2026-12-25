import { useEffect, useRef, useState } from 'react'
import { getAccessToken } from '../../../client-api/authService.js'
import { getOwnerRegistrationStatus } from '../../../client-api/horseForm.js'
import { horseRegistrationStatuses } from '../../../client-api/horseService.js'
import DashboardShell from '../../layouts/DashboardShell.jsx'
import AdmissionNotifications from '../../components/common/AdmissionNotifications.jsx'
import { ownerClubHorsesPath } from '../../routes/workspaceRoutes.js'
import './OwnerControls.css'
import './OwnerLayout.css'

const home = '/owner/dashboard'
const navigation = [
  { key: 'overview', href: home, label: 'Tổng quan', icon: 'dashboard' },
  { key: 'horses', href: '/owner/horses', label: 'Ngựa của tôi', icon: 'horse' },
  { key: 'club-horses', href: ownerClubHorsesPath, label: 'Ngựa trong CLB', icon: 'farrier' },
  { key: 'health', href: '/owner/health', label: 'Sức khỏe', icon: 'cross' },
  { key: 'care', href: '/owner/care', label: 'Chăm sóc hằng ngày', icon: 'clipboard' },
  { key: 'training', href: '/owner/training', label: 'Huấn luyện', icon: 'calendar' },
  { key: 'races', href: '/owner/races', label: 'Giải đua', icon: 'horse' },
  { key: 'package-fees', href: '/owner/package-fees', label: 'Thanh toán', icon: 'clipboard' },
  { key: 'profile', href: '/owner/profile', label: 'Hồ sơ cá nhân', icon: 'clipboard' },
]

export function HealthBadge({ tone, children }) {
  return <span className={`owner-health-badge owner-health-badge-${tone}`}><span />{children}</span>
}

const registrationTone = { APPROVED: 'ready', SUBMITTED: 'watch', REJECTED: 'danger', DRAFT: 'pending' }

export function RegistrationBadge({ status, admission }) {
  const registrationStatus = getOwnerRegistrationStatus(status, admission)
  const label = admission?.status === 'RETURNED' ? 'Cần bổ sung hồ sơ'
    : admission?.status === 'CANCELLED' ? admission.statusLabel || 'Đã hủy'
    : registrationStatus === 'SUBMITTED'
    ? ((admission?.status !== 'SUBMITTED' || admission.dossierApproved) && admission?.statusLabel) || 'Đang chờ duyệt'
    : horseRegistrationStatuses[registrationStatus] || 'Chưa cập nhật'
  return <HealthBadge tone={registrationTone[registrationStatus] || 'pending'}>{label}</HealthBadge>
}

function OwnerAccount({ user, page }) {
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
    <div ref={actions} className="owner-account-actions">
      {token && <AdmissionNotifications token={token} role={user.role} open={noticesOpen} toggle={() => setNoticesOpen((open) => !open)} />}
      <a className="owner-account-trigger" href="/owner/profile" aria-label={`Hồ sơ cá nhân · ${name}`} aria-current={page === 'profile' ? 'page' : undefined}>
        <span className="owner-monogram" aria-hidden="true">{initials}</span>
        <span className="owner-account-name">{name}</span>
      </a>
    </div>
  )
}

export default function OwnerLayout({ user, page, children }) {
  const title = page === 'profile' ? 'Hồ sơ cá nhân'
    : navigation.flatMap((item) => [item, ...(item.children ?? [])]).find((item) => item.key === page)?.label || 'Ngựa của tôi'
  useEffect(() => { document.title = `${title} | HorseMaster` }, [title])

  return (
    <DashboardShell className="owner-dashboard owner-site" role="Chủ ngựa" home={home} navigation={navigation} page={page === 'finance' ? 'package-fees' : page}
      mainId="owner-main" actions={<OwnerAccount user={user} page={page} />}>
      {children}
    </DashboardShell>
  )
}
