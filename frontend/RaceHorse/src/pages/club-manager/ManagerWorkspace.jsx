import { listManagerHorses, listStaff, listStaffRoles } from '../../../api/managerService.js'
import { ManagerIcon } from '../../layouts/ManagerLayout.jsx'
import LiveHorsesPage from './LiveHorsesPage.jsx'
import LiveStaffPage from './LiveStaffPage.jsx'
import VetShiftSchedule from './VetShiftSchedule.jsx'
import { PageHeading, Panel, QueryFeedback, StatCard } from './ManagerPanels.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import './ManagerWorkspace.css'

function LiveDashboard({ token, user }) {
  const horses = useApiQuery(listManagerHorses, token)
  const staff = useApiQuery(listStaff, token, { size: 1 })
  return (
    <>
      <PageHeading page="dashboard" user={user} />
      <div className="mgr-stat-grid mgr-stat-grid-three">
        <StatCard icon="horse" label="Hồ sơ ngựa" value={horses.data?.length ?? '—'} foot={<a className="mgr-link" href="/manager/horses">Xem đàn ngựa</a>} />
        <StatCard icon="users" label="Tài khoản nhân sự" value={staff.data?.totalItems ?? '—'} foot={<a className="mgr-link" href="/manager/staff">Xem nhân sự</a>} tone="green" />
      </div>
      <QueryFeedback query={horses} loadingLabel="Đang tải số hồ sơ ngựa…" />
      <QueryFeedback query={staff} loadingLabel="Đang tải số tài khoản nhân sự…" />
    </>
  )
}

export default function ManagerWorkspace({ page, session, user, initialHorseId, initialAdmissionId }) {
  const { token } = session
  const roles = useApiQuery(listStaffRoles, token, { enabled: page === 'staff' || page === 'access' })

  if (page === 'dashboard') return <LiveDashboard token={token} user={user} />
  if (page === 'horses') return <LiveHorsesPage token={token} initialHorseId={initialHorseId} initialAdmissionId={initialAdmissionId} />
  if (page === 'staff') return <LiveStaffPage token={token} roles={roles} />
  if (page === 'vet-shifts') return <VetShiftSchedule token={token} />
  if (page === 'access') {
    return (
      <>
        <PageHeading page={page} />
        <Panel title="Vai trò có thể cấp cho nhân viên">
          <QueryFeedback query={roles} loadingLabel="Đang tải danh sách vai trò…" />
          {roles.data?.length === 0 && <p className="mgr-empty">Chưa có vai trò để phân.</p>}
        </Panel>
        {roles.data?.length > 0 && (
          <div className="mgr-role-grid">
            {roles.data.map((role) => (
              <article className="mgr-role-card" key={role.code}>
                <div className="mgr-role-top"><span className="mgr-role-icon"><ManagerIcon name="users" /></span></div>
                <h2>{role.name}</h2>
                <p>{role.code}</p>
              </article>
            ))}
          </div>
        )}
      </>
    )
  }

  return (
    <>
      <PageHeading page={page} />
      <Panel title="Chưa có dữ liệu">
        <p className="mgr-empty">API hiện tại chưa cung cấp dữ liệu cho màn hình này.</p>
      </Panel>
    </>
  )
}
