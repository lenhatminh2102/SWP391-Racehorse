import { lazy, useEffect, useRef, useState } from 'react'
import StaffProfile from '../pages/account/StaffProfile.jsx'
import AdmissionNotifications from '../components/common/AdmissionNotifications.jsx'
import TrainingWorkspace from '../features/training/TrainingWorkspace.jsx'
import VetDashboard from '../pages/veterinarian/Dashboard/VetDashboard.jsx'
import DashboardShell from './DashboardShell.jsx'
import AdmissionExams from '../pages/veterinarian/AdmissionExams/AdmissionExams.jsx'
import { medicalPaths } from '../routes/workspaceRoutes.js'
import './VetLayout.css'

const IncidentWorkspace = lazy(() => import('../features/medical/IncidentWorkspace.jsx'))
const MedicalWorkspace = lazy(() => import('../pages/veterinarian/MedicalRecords/MedicalWorkspace.jsx'))
const CareSchedule = lazy(() => import('../pages/veterinarian/PreventiveCare/CareSchedule.jsx'))
const TrainingLockWorkspace = lazy(() => import('../pages/veterinarian/TrainingLocks/TrainingLockWorkspace.jsx'))

const navigation = [
  { key: 'schedule', href: '/medical/schedule', label: 'Thời khóa biểu', icon: 'calendar' },
  { key: 'dashboard', href: medicalPaths.dashboard, label: 'Tổng quan', icon: 'dashboard' },
  { key: 'admissions', href: medicalPaths.admissions, label: 'Khám nhập chuồng', icon: 'clipboard' },
  { key: 'incidents', href: medicalPaths.incidents, label: 'Hộp thư sự cố', icon: 'bell' },
  { key: 'health', href: medicalPaths.health, label: 'Khám và điều trị', icon: 'cross' },
  { key: 'care', href: medicalPaths.care, label: 'Chăm sóc dự phòng', icon: 'vaccine' },
  { key: 'daily', href: '/medical/daily', label: 'Chăm sóc và dinh dưỡng', icon: 'clipboard' },
  { key: 'inventory', href: '/medical/inventory', label: 'Kho thuốc', icon: 'farrier' },
  { key: 'races', href: '/medical/races', label: 'Giải đua', icon: 'horse' },
  { key: 'locks', href: medicalPaths.locks, label: 'Khóa huấn luyện', icon: 'lock' },
  { key: 'training', href: medicalPaths.training, label: 'Sinh hiệu sau tập', icon: 'activity' },
]

function VetAccount({ user, token, page }) {
  const [openMenu, setOpenMenu] = useState('')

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

  return (
    <div className="vet-account" ref={account} onKeyDown={(event) => {
      if (event.key === 'Escape' && openMenu) {
        event.currentTarget.querySelector('[aria-expanded="true"]')?.focus()
        setOpenMenu('')
      }
    }}>
      <AdmissionNotifications key={user.id} vetId={user.id} token={token} role={user.role} open={openMenu === 'notifications'} toggle={() => toggle('notifications')} />
      <a className="account-profile-link" href={medicalPaths.profile} aria-label={`Hồ sơ cá nhân · ${name}`} aria-current={page === 'profile' ? 'page' : undefined}>
        <span className="vet-avatar" aria-hidden="true">{initials}</span>
        <strong className="vet-profile-text">{name}</strong>
      </a>
    </div>
  )
}

export default function VetLayout({ children, user, session, page = 'dashboard', admissionId, horseId }) {
  const title = page === 'profile' ? 'Hồ sơ cá nhân' : navigation.find((item) => item.key === page)?.label
  useEffect(() => { document.title = `${title} | HorseMaster Thú y` }, [title])

  return (
    <DashboardShell className="vet-app" role="Bác sĩ thú y" home={medicalPaths.dashboard} navigation={navigation} page={page}
      mainId="vet-main" actions={<VetAccount user={user} token={session.token} page={page} />}>
      {children}
      {page === 'dashboard' && <VetDashboard token={session.token} vetId={user.id} />}
      {page === 'admissions' && <AdmissionExams session={session} admissionId={admissionId} />}
      {page === 'profile' && <StaffProfile user={user} />}
      {page === 'training' && <TrainingWorkspace user={user} token={session.token} />}
      {page === 'incidents' && <IncidentWorkspace user={user} token={session.token} />}
      {page === 'health' && <MedicalWorkspace user={user} token={session.token} horseId={horseId} />}
      {page === 'care' && <CareSchedule key={user.id} token={session.token} vetId={user.id} />}
      {page === 'locks' && <TrainingLockWorkspace key={user.id} vetId={user.id} token={session.token} horseId={horseId} />}
    </DashboardShell>
  )
}
