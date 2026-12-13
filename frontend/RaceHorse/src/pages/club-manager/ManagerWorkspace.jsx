import { listStaffRoles } from '../../../api/managerService.js'
import { ManagerIcon } from '../../layouts/ManagerLayout.jsx'
import LiveHorsesPage from './LiveHorsesPage.jsx'
import LiveStaffPage from './LiveStaffPage.jsx'
import ManagerDashboard from './ManagerDashboard.jsx'
import VetShiftSchedule from './VetShiftSchedule.jsx'
import StableBoard from './StableBoard.jsx'
import { PageHeading, Panel, QueryFeedback } from './ManagerPanels.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import './ManagerWorkspace.css'

const unavailable = {
  inventory: {
    icon: 'box',
    title: 'Chưa có số liệu tồn kho',
    description: 'Bạn có thể xem số ô đang sử dụng theo khu chuồng để chuẩn bị vật tư chăm sóc.',
    href: '/manager/stalls',
    action: 'Xem chuồng trại',
  },
  finance: {
    icon: 'chart',
    title: 'Chưa có báo cáo thu chi',
    description: 'Dữ liệu tài chính chưa được kết nối. Các chỉ số vận hành của câu lạc bộ vẫn có trong mục Tổng quan.',
    href: '/manager/dashboard',
    action: 'Xem tổng quan',
  },
  audit: {
    icon: 'list',
    title: 'Chưa thể tra cứu lịch sử thay đổi',
    description: 'Nhật ký hệ thống chưa được kết nối. Bạn vẫn có thể kiểm tra vai trò và trạng thái hiện tại của từng tài khoản.',
    href: '/manager/staff',
    action: 'Xem nhân sự',
  },
}

const roleIcons = { CLUB_MANAGER: 'shield', GROOM: 'horse', VETERINARIAN: 'heart', HEAD_TRAINER: 'activity' }

export default function ManagerWorkspace({ page, session, initialHorseId, initialAdmissionId }) {
  const { token } = session
  const roles = useApiQuery(listStaffRoles, token, { enabled: page === 'staff' || page === 'access' })

  if (page === 'dashboard') return <ManagerDashboard token={token} />
  if (page === 'horses') return <LiveHorsesPage token={token} initialHorseId={initialHorseId} initialAdmissionId={initialAdmissionId} />
  if (page === 'stalls') return <StableBoard token={token} />
  if (page === 'staff') return <LiveStaffPage token={token} roles={roles} />
  if (page === 'vet-shifts') return <VetShiftSchedule token={token} />
  if (page === 'access') {
    return (
      <>
        <PageHeading page={page} action={<a className="mgr-primary-button" href="/manager/staff"><ManagerIcon name="users" />Quản lý nhân sự</a>} />
        <Panel title="Vai trò có thể cấp" subtitle={roles.data && `${roles.data.length} vai trò`}>
          <QueryFeedback query={roles} loadingLabel="Đang tải danh sách vai trò…" />
          {roles.data?.length === 0 && <p className="mgr-empty">Chưa có vai trò để phân.</p>}
          {roles.data?.length > 0 && (
            <ul className="mgr-role-grid">
              {roles.data.map((role) => (
                <li className="mgr-role-card tw:flex tw:items-center tw:gap-3.5 tw:rounded-2xl tw:p-4" key={role.code}>
                  <span className="mgr-role-icon"><ManagerIcon name={roleIcons[role.code] || 'users'} /></span>
                  <div><h3>{role.name}</h3><small>{role.code}</small></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </>
    )
  }

  const info = unavailable[page]
  return (
    <>
      <PageHeading page={page} />
      <section className="mgr-panel mgr-unavailable tw:grid tw:justify-items-center tw:gap-3 tw:text-center">
        <span className="mgr-role-icon"><ManagerIcon name={info.icon} /></span>
        <h2>{info.title}</h2>
        <p>{info.description}</p>
        <a className="mgr-secondary-button" href={info.href}>{info.action}</a>
      </section>
    </>
  )
}
