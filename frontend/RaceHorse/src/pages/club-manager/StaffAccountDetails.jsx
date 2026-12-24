import { listStaffWorkload } from '../../../client-api/managerService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { Initials, Panel, QueryFeedback, Status } from './ManagerPanels.jsx'

const workloadGroups = { HEAD_TRAINER: 'trainers', VETERINARIAN: 'vets', GROOM: 'grooms' }

const dateTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
})

function accountTime(value) {
  if (!value) return null
  const time = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : value + '+07:00')
  return Number.isNaN(time.getTime()) ? null : time
}

export function StaffAccountStatus({ account }) {
  const lock = accountTime(account.lockedUntil)
  if (!account.active) return <Status tone="red">Đã vô hiệu hoá</Status>
  if (lock && lock > new Date()) return <Status tone="red">Khoá đăng nhập tạm thời</Status>
  return <Status>Đang hoạt động</Status>
}

function StaffWorkload({ account, load }) {
  const trainer = account.role === 'HEAD_TRAINER'
  return <>
    <strong>{load.load}/{load.limit} {trainer ? 'giáo án' : 'ngựa'}</strong>
    {(trainer || load.full) && <small>
      {trainer && `${load.horses} ngựa phụ trách`}{trainer && load.full && ' · '}{load.full && 'Đã đạt giới hạn'}
    </small>}
  </>
}

export default function StaffAccountDetails({ token, account, actions }) {
  const owner = account.role === 'HORSE_OWNER'
  const workloadGroup = workloadGroups[account.role]
  const workload = useApiQuery(listStaffWorkload, token, { enabled: Boolean(workloadGroup && account.active) })
  const load = workload.data?.[workloadGroup]?.find(entry => entry.id === account.id)
  const created = accountTime(account.createdAt)
  const deactivated = accountTime(account.deactivatedAt)
  const lock = accountTime(account.lockedUntil)
  return <Panel title="Chi tiết tài khoản">
    <div className="mgr-live-content">
      <div className="mgr-person-cell"><Initials name={account.fullName} /><h3>{account.fullName}</h3></div>
      <dl className="mgr-details">
        <div><dt>Vai trò</dt><dd>{account.roleName || account.role}</dd></div>
        <div><dt>Trạng thái</dt><dd><StaffAccountStatus account={account} /></dd></div>
        <div><dt>Email</dt><dd>{account.email || '—'}</dd></div>
        <div><dt>Điện thoại</dt><dd>{account.phone || '—'}</dd></div>
        <div><dt>Xác minh email</dt><dd>{account.emailVerified ? 'Đã xác minh' : 'Chưa xác minh'}</dd></div>
        <div><dt>Yêu cầu đổi mật khẩu</dt><dd>{account.mustChangePassword ? 'Ở lần đăng nhập tiếp theo' : 'Không yêu cầu'}</dd></div>
        {created && <div><dt>Ngày tạo tài khoản</dt><dd>{dateTime.format(created)}</dd></div>}
        {lock && lock > new Date() && <div><dt>Khoá đăng nhập đến</dt><dd>{dateTime.format(lock)}</dd></div>}
        {deactivated && !account.active && <div><dt>Thời điểm vô hiệu hoá</dt><dd>{dateTime.format(deactivated)}</dd></div>}
        {!owner && <>
          <div><dt>Ngày vào làm</dt><dd>{account.hiredDate?.split('-').reverse().join('/') || '—'}</dd></div>
          <div><dt>Chuyên môn</dt><dd>{account.specialty || '—'}</dd></div>
          <div><dt>Kinh nghiệm</dt><dd>{account.experienceYears == null ? '—' : `${account.experienceYears} năm`}</dd></div>
          {(account.role === 'VETERINARIAN' || account.licenseNumber) && <div><dt>Số chứng chỉ hành nghề</dt><dd>{account.licenseNumber || '—'}</dd></div>}
          {load && <div><dt>Tải công việc</dt><dd><StaffWorkload account={account} load={load} /></dd></div>}
        </>}
      </dl>
      <QueryFeedback query={workload} loadingLabel="Đang tải số ngựa và giáo án phụ trách…" />
      <div className="mgr-list-tools">{actions}</div>
    </div>
  </Panel>
}
