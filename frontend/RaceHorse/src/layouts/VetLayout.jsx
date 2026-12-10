import { useEffect, useRef, useState } from 'react'
import { logout } from '../../api/authService.js'
import AdmissionNotifications from '../components/common/AdmissionNotifications.jsx'
import TrainingWorkspace from '../features/training/TrainingWorkspace.jsx'
import VetDashboard from '../pages/veterinarian/Dashboard/VetDashboard.jsx'
import DashboardShell from './DashboardShell.jsx'
import { VetIcon } from '../components/ui/VetControls.jsx'
import AdmissionExams from '../pages/veterinarian/AdmissionExams/AdmissionExams.jsx'
import { medicalPaths } from '../routes/workspaceRoutes.js'
import './VetLayout.css'

const navigation = [
  { key: 'dashboard', href: medicalPaths.dashboard, label: 'Tổng quan', icon: 'dashboard' },
  { key: 'admissions', href: medicalPaths.admissions, label: 'Khám nhập chuồng', icon: 'clipboard' },
  { key: 'training', href: medicalPaths.training, label: 'Sinh hiệu sau tập', icon: 'activity' },
]

function VetAccount({ user, token }) {
  const [openMenu, setOpenMenu] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  const account = useRef(null)
  const name = user.fullName?.trim() || 'Bác sĩ thú y'
  const initials = name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toLocaleUpperCase('vi')

  useEffect(() => {
    if (!openMenu) return
    function closeOutside(event) {
      if (!account.current?.contains(event.target)) setOpenMenu('')
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
    }
  }, [openMenu])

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
    <div className="vet-account" ref={account} onKeyDown={(event) => {
      if (event.key === 'Escape' && openMenu) {
        event.currentTarget.querySelector('[aria-expanded="true"]')?.focus()
        setOpenMenu('')
      }
    }}>
      <AdmissionNotifications token={token} role={user.role} open={openMenu === 'notifications'} toggle={() => toggle('notifications')} />
      <div className="vet-menu">
        <button className="vet-header-button vet-profile" type="button" aria-label="Tài khoản bác sĩ thú y" aria-expanded={openMenu === 'profile'} onClick={() => toggle('profile')}>
          <span className="vet-avatar" aria-hidden="true">{initials}</span>
          <strong className="vet-profile-text">{name}</strong>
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
  )
}

export default function VetLayout({ user, session, page = 'dashboard', admissionId }) {
  const title = navigation.find((item) => item.key === page)?.label
  useEffect(() => { document.title = `${title} | HorseMaster Thú y` }, [title])

  return (
    <DashboardShell className="vet-app" role="Bác sĩ thú y" home={medicalPaths.dashboard} navigation={navigation} page={page}
      mainId="vet-main" actions={<VetAccount user={user} token={session.token} />}>
      {page === 'dashboard' && <VetDashboard token={session.token} />}
      {page === 'admissions' && <AdmissionExams session={session} admissionId={admissionId} />}
      {page === 'training' && <TrainingWorkspace user={user} token={session.token} />}
    </DashboardShell>
  )
}
