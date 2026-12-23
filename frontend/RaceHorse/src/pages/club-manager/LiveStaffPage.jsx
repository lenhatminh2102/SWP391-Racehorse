import { lazy, Suspense, useCallback, useState } from 'react'
import { getStaffAccount, getStaffHandover, listStaff, resetStaffPassword, saveStaff, updateStaffStatus, staffGroups } from '../../../client-api/managerService.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { vietnamToday } from '../../features/schedule/schedule.js'
import { Initials, ListSearch, PageControls, PageHeading, Panel, QueryFeedback } from './ManagerPanels.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import StaffAccountDetails, { StaffAccountStatus } from './StaffAccountDetails.jsx'

const StaffSchedule = lazy(() => import('../../features/schedule/StaffSchedule.jsx'))

const accountActionLabels = {
  deactivate: 'Vô hiệu hoá tài khoản',
  reactivate: 'Kích hoạt lại tài khoản',
  'reset-password': 'Đặt lại mật khẩu',
}

function accountStatusAction(account) {
  return account.active ? 'deactivate' : 'reactivate'
}

function HandoverSummary({ preview, role }) {
  switch (role) {
    case 'HORSE_OWNER':
      return <p>Ngựa đang ở CLB hoặc chờ nhập chuồng: {preview.ownerHorsesInCare}.</p>
    case 'HEAD_TRAINER':
      return <div>
        <p>{preview.activeTrainingPlans} giáo án đang chạy · {preview.trainerHorses.length} ngựa huấn luyện.</p>
        {preview.trainerHorses.length > 0 && <p>Ngựa cần bàn giao: <strong>{preview.trainerHorses.join(', ')}</strong></p>}
      </div>
    case 'VETERINARIAN':
      return <div>
        <p>{preview.vetHorses.length} ngựa đang theo dõi sức khoẻ.</p>
        {preview.vetHorses.length > 0 && <p>Ngựa cần bàn giao: <strong>{preview.vetHorses.join(', ')}</strong></p>}
      </div>
    case 'GROOM':
      return <div>
        <p>{preview.stalls.length} ô chuồng · {preview.pendingCareTasks} việc chăm sóc chưa hoàn tất.</p>
        {preview.stalls.length > 0 && <p>Ô cần bàn giao: <strong>{preview.stalls.join(', ')}</strong></p>}
      </div>
    default:
      return null
  }
}

function StaffAccountAction({ token, account, action, onSaved, onCancel }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const owner = account.role === 'HORSE_OWNER'
  const deactivating = action === 'deactivate'
  const handover = useApiQuery(getStaffHandover, token, { id: account.id, enabled: deactivating })
  const preview = handover.data
  const needsHandover = !owner && preview?.handoverRequired
  const missingRecipient = needsHandover && preview.candidates.length === 0
  const blocked = deactivating && (!preview || preview.blockers.length > 0 || missingRecipient)

  async function confirmAction(event) {
    event.preventDefault()
    if (pending || blocked) return
    const handoverToUserId = Number(new FormData(event.currentTarget).get('handoverToUserId')) || null
    setPending(true)
    setError('')
    try {
      if (action === 'reset-password') {
        const result = await resetStaffPassword({ token, id: account.id })
        onSaved('Đã đặt lại mật khẩu.', result.temporaryPassword)
      } else {
        const result = await updateStaffStatus({ token, id: account.id, active: action === 'reactivate', handoverToUserId })
        onSaved(result.active ? 'Đã kích hoạt lại tài khoản.' : 'Đã vô hiệu hoá tài khoản.')
      }
    } catch (requestError) {
      setError(requestError.message)
      if (deactivating && requestError.status === 409) handover.reload()
    } finally {
      setPending(false)
    }
  }

  return <Panel title={accountActionLabels[action]} className="mgr-confirm">
    <form className="mgr-live-content mgr-fields" onSubmit={confirmAction}>
      <div className="mgr-person-cell"><Initials name={account.fullName} /><div><b>{account.fullName}</b><br />{account.email}</div></div>
      {action === 'reset-password' && <p>Hệ thống sẽ tạo mật khẩu tạm mới cho tài khoản này.</p>}
      {owner && action === 'reactivate' && <p>Chủ ngựa có thể đăng nhập lại sau khi bạn xác nhận.</p>}
      {deactivating && <>
        <QueryFeedback query={handover} loadingLabel={owner ? 'Đang kiểm tra điều kiện vô hiệu hoá…' : 'Đang kiểm tra công việc bàn giao…'} />
        {preview?.blockers.map(blocker => <p key={blocker} role="alert">{blocker}</p>)}
        {preview && <HandoverSummary preview={preview} role={account.role} />}
        {owner && preview && !blocked && <p>Phiên đăng nhập của chủ ngựa sẽ kết thúc sau khi bạn xác nhận.</p>}
        {missingRecipient && <p role="alert">Cần một người cùng vai trò đang hoạt động để nhận bàn giao.</p>}
        {needsHandover && !blocked && <label>Người nhận bàn giao<select name="handoverToUserId" required defaultValue="" disabled={pending}>
          <option value="" disabled>Chọn người nhận</option>
          {preview.candidates.map((person) => <option key={person.id} value={person.id}>{person.fullName} · {person.email}</option>)}
        </select></label>}
      </>}
      {error && <p className="mgr-form-error" role="alert">{error}</p>}
      <div className="mgr-list-tools mgr-field-actions">
        <button type="submit" className={deactivating ? 'mgr-primary-button mgr-danger' : 'mgr-primary-button'} disabled={pending || blocked}>{pending ? 'Đang xử lý…' : accountActionLabels[action]}</button>
        <button type="button" className="mgr-secondary-button" disabled={pending} onClick={onCancel}>Quay lại</button>
      </div>
    </form>
  </Panel>
}

function StaffEditor({ token, roles, account, defaultRole, viewerId, onSaved, onClose }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [action, setAction] = useState('')
  const [role, setRole] = useState(account?.role || defaultRole)
  const isEditing = Boolean(account)
  const ownAccount = isEditing && account.id === viewerId

  async function save(event) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    const fullName = fields.get('fullName').trim()
    if (!fullName) {
      setError('Nhập họ tên nhân viên.')
      return
    }
    const body = {
      fullName, phone: fields.get('phone').trim(), email: fields.get('email').trim(),
      licenseNumber: fields.get('licenseNumber')?.trim() || null,
      specialty: fields.get('specialty').trim() || null,
      experienceYears: fields.get('experienceYears') === '' ? null : Number(fields.get('experienceYears')),
      hiredDate: fields.get('hiredDate') || null,
    }
    if (!isEditing) body.role = role
    setPending(true)
    setError('')
    try {
      const result = await saveStaff({ token, id: account?.id, body })
      onSaved(isEditing ? 'Đã lưu thông tin nhân viên.' : 'Đã tạo tài khoản nhân viên.', result.temporaryPassword)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  if (action) return <StaffAccountAction token={token} account={account} action={action} onSaved={onSaved} onCancel={() => { setAction(''); setError('') }} />

  return (
    <Panel title={isEditing ? 'Chỉnh sửa tài khoản' : 'Thêm nhân sự'}>
      <QueryFeedback query={roles} loadingLabel="Đang tải danh sách vai trò…" />
      <form className="mgr-live-content mgr-fields" onSubmit={save}>
        <h3>Thông tin liên hệ</h3>
        <label>Họ và tên<input name="fullName" defaultValue={account?.fullName} required maxLength={150} /></label>
        <label>Email<input name="email" type="email" defaultValue={account?.email} required maxLength={150} /></label>
        <label>Điện thoại<input name="phone" type="tel" defaultValue={account?.phone} pattern="0[35789][0-9]{8}" required /></label>
        <label>Ngày vào làm<input name="hiredDate" type="date" max={vietnamToday()} defaultValue={account?.hiredDate} /></label>
        <h3>Vai trò và chuyên môn</h3>
        <label>Vai trò
          <select name="role" value={role} onChange={(event) => setRole(event.target.value)} required disabled={isEditing || !roles.data?.length}>
            {!isEditing && <option value="" disabled>Chọn vai trò</option>}
            {account?.role && !roles.data?.some((role) => role.code === account.role) && (
              <option value={account.role}>{account.roleName || account.role}</option>
            )}
            {roles.data?.map((role) => <option value={role.code} key={role.code}>{role.name}</option>)}
          </select>
        </label>
        {role === 'VETERINARIAN' && <label>Số chứng chỉ hành nghề<input name="licenseNumber" maxLength={30} required defaultValue={account?.licenseNumber} /></label>}
        <label>Chuyên môn<input name="specialty" maxLength={100} defaultValue={account?.specialty} /></label>
        <label>Số năm kinh nghiệm<input name="experienceYears" type="number" min={0} max={60} step={1} defaultValue={account?.experienceYears} /></label>
        {error && <p className="mgr-form-error" role="alert">{error}</p>}
        {ownAccount && <p>Dùng mục Hồ sơ cá nhân để đổi mật khẩu của bạn.</p>}
        {isEditing && !account.active && <p>Kích hoạt lại tài khoản trước khi đặt lại mật khẩu.</p>}
        <div className="mgr-list-tools mgr-field-actions">
          <button type="submit" className="mgr-primary-button" disabled={pending || (!isEditing && !roles.data?.length)}>{pending ? 'Đang lưu…' : 'Lưu tài khoản'}</button>
          {isEditing && !ownAccount && <button type="button" className="mgr-secondary-button" disabled={pending} onClick={() => { setError(''); setAction(accountStatusAction(account)) }}>{accountActionLabels[accountStatusAction(account)]}</button>}
          {isEditing && !ownAccount && <button type="button" className="mgr-secondary-button" disabled={pending || !account.active} onClick={() => { setError(''); setAction('reset-password') }}>Đặt lại mật khẩu</button>}
          <button type="button" className="mgr-secondary-button" disabled={pending} onClick={onClose}>Quay lại</button>
        </div>
      </form>
    </Panel>
  )
}

export default function LiveStaffPage({ token, roles, viewerId }) {
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(20)
  const [search, setSearch] = useState('')
  const [selection, setSelection] = useState(null)
  const [message, setMessage] = useState('')
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [role, setRole] = useState(() => new URLSearchParams(window.location.search).get('role') === 'GROOM' ? 'GROOM' : '')
  const [status, setStatus] = useState('')
  const [group, setGroup] = useState('staff')
  const requestStaff = useCallback((options) => listStaff({
    ...options,
    group,
    role: group === 'staff' ? role : undefined,
    active: status === '' ? undefined : status === 'active',
  }), [group, role, status])
  const staffRoles = roles.data?.filter((item) => item.code !== 'CLUB_MANAGER' && item.code !== 'HORSE_OWNER')

  function changeGroup(next) {
    setGroup(next)
    setRole('')
    setPage(0)
  }
  const staff = useApiQuery(requestStaff, token, { search, page, size })
  const staffDetail = useApiQuery(getStaffAccount, token, { id: selection?.id, enabled: selection?.id != null })

  function changeSearch(term) {
    setSearch(term)
    setPage(0)
  }

  function handleSaved(text, password = '') {
    setMessage(text)
    setTemporaryPassword(password)
    setSelection(null)
    if (page > 0 && staff.data?.items.length === 1) setPage(page - 1)
    staff.reload()
  }

  function openAccount(id, mode) {
    setMessage('')
    setSelection({ id, mode })
  }

  function closeAccount() {
    setSelection(null)
  }

  const account = staffDetail.data
  const mode = selection?.mode
  const owner = account?.role === 'HORSE_OWNER'
  const hasSchedule = account?.role === 'VETERINARIAN' || account?.role === 'GROOM'

  return (
    <>
      <PageHeading page="staff" action={!selection && !temporaryPassword && (
        <button className="mgr-primary-button" type="button" onClick={() => openAccount(null, 'create')}><VetIcon name="plus" />Thêm nhân sự</button>
      )} />
      {message && <p className="mgr-live-message" role="status">{message}</p>}
      {temporaryPassword && (
        <Panel title="Mật khẩu tạm">
          <div className="mgr-live-content">
            <p><code>{temporaryPassword}</code></p>
            <p>Gửi mật khẩu cho nhân viên. Hệ thống yêu cầu đổi mật khẩu ở lần đăng nhập đầu.</p>
            <button className="mgr-secondary-button" type="button" onClick={() => setTemporaryPassword('')}>Đã lưu mật khẩu</button>
          </div>
        </Panel>
      )}
      {mode === 'create' && <StaffEditor token={token} roles={roles} defaultRole={role === 'GROOM' ? role : ''}
        viewerId={viewerId} onSaved={handleSaved} onClose={closeAccount} />}
      {selection?.id != null && !account && <Panel title="Chi tiết tài khoản">
        <div className="mgr-live-content">
          <QueryFeedback query={staffDetail} loadingLabel="Đang tải chi tiết tài khoản…" />
          <button className="mgr-secondary-button" type="button" onClick={closeAccount}>Quay lại</button>
        </div>
      </Panel>}
      {account && mode === 'detail' && <StaffAccountDetails token={token} account={account} actions={<>
        {owner
          ? <button className="mgr-primary-button" type="button" onClick={() => openAccount(account.id, 'status')}>{accountActionLabels[accountStatusAction(account)]}</button>
          : <button className="mgr-primary-button" type="button" onClick={() => openAccount(account.id, 'edit')}>Chỉnh sửa</button>}
        {hasSchedule && <button className="mgr-secondary-button" type="button" onClick={() => openAccount(account.id, 'schedule')}>Xem lịch cá nhân</button>}
        <button className="mgr-secondary-button" type="button" onClick={closeAccount}>Quay lại danh sách</button>
      </>} />}
      {account && mode === 'edit' && <StaffEditor token={token} roles={roles} account={account}
        viewerId={viewerId} onSaved={handleSaved} onClose={closeAccount} />}
      {account && mode === 'status' && <StaffAccountAction key={account.id} token={token} account={account}
        action={accountStatusAction(account)} onSaved={handleSaved} onCancel={closeAccount} />}
      {account && mode === 'schedule' && <Panel title={account.fullName}
        action={<button className="mgr-secondary-button" type="button" onClick={() => openAccount(account.id, 'detail')}>Về chi tiết tài khoản</button>}>
        <div className="mgr-live-content mgr-staff-schedule">
          <Suspense fallback={<p role="status">Đang tải lịch cá nhân…</p>}>
            <StaffSchedule key={account.id} user={account} token={token} staffId={account.id} />
          </Suspense>
        </div>
      </Panel>}
      {!selection && (
        <>
        <div className="mgr-switcher" role="group" aria-label="Nhóm tài khoản">
          {Object.entries(staffGroups).map(([key, label]) =>
            <button type="button" key={key} aria-pressed={group === key} onClick={() => changeGroup(key)}>{label}</button>)}
        </div>
        <Panel className="mgr-records" title={'Danh sách ' + staffGroups[group].toLowerCase()} subtitle={staff.data ? `${staff.data.totalItems} tài khoản` : undefined} action={<ListSearch label="Tìm tên, email hoặc số điện thoại" value={search} onSearch={changeSearch} />}>
          <div className="mgr-filters">
            {group === 'staff' && <label>Vai trò
              <select aria-label="Lọc theo vai trò" value={role} onChange={(event) => { setRole(event.target.value); setPage(0) }}>
                <option value="">Tất cả vai trò</option>
                {staffRoles?.map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}
              </select>
            </label>}
            <label>Trạng thái
              <select aria-label="Lọc theo trạng thái tài khoản" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0) }}>
                <option value="">Tất cả trạng thái</option>
                <option value="active">Đang hoạt động</option>
                <option value="inactive">Đã vô hiệu hoá</option>
              </select>
            </label>
            <label>Số dòng mỗi trang
              <select value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(0) }}>
                {[20, 50, 100].map(limit => <option key={limit} value={limit}>{limit}</option>)}
              </select>
            </label>
            {(role || status || search) && <button className="mgr-link" type="button" onClick={() => { setRole(''); setStatus(''); changeSearch('') }}><VetIcon name="close" />Xóa lọc</button>}
          </div>
          <QueryFeedback query={roles} loadingLabel="Đang tải vai trò…" />
          <QueryFeedback query={staff} loadingLabel="Đang tải danh sách nhân sự…" />
          {staff.data?.items.length === 0 && <p className="mgr-empty">Không tìm thấy tài khoản.</p>}
          {staff.data?.items.length > 0 && (
            <div className="mgr-table-wrap">
              <table className="mgr-table">
                <thead><tr><th>Nhân sự</th><th>Vai trò</th><th>Điện thoại</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                <tbody>{staff.data.items.map((person) => (
                  <tr key={person.id}>
                    <td><div className="mgr-person-cell"><Initials name={person.fullName} /><div><b>{person.fullName}</b><small>{person.email}</small></div></div></td>
                    <td data-label="Vai trò">{person.roleName || person.role}</td>
                    <td data-label="Điện thoại">{person.phone || '—'}</td>
                    <td data-label="Trạng thái"><StaffAccountStatus account={person} /></td>
                    <td><div className="mgr-list-tools mgr-staff-actions">
                      <button className="mgr-small-button" type="button" aria-label={`Xem chi tiết ${person.fullName}`} onClick={() => openAccount(person.id, 'detail')}>Xem chi tiết</button>
                      {person.role === 'HORSE_OWNER' ? (
                      <button className="mgr-small-button" type="button" onClick={() => openAccount(person.id, 'status')}
                        aria-label={`${accountActionLabels[accountStatusAction(person)]} ${person.fullName}`}>
                        {accountActionLabels[accountStatusAction(person)]}
                      </button>
                    ) : <button className="mgr-small-button" type="button" aria-label={`Chỉnh sửa ${person.fullName}`} onClick={() => openAccount(person.id, 'edit')}>Chỉnh sửa</button>}
                    </div></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {staff.data && <PageControls data={staff.data} page={page} onPage={setPage} />}
        </Panel>
        </>
      )}
    </>
  )
}
