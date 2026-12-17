import { useCallback, useState } from 'react'
import { getStaffAccount, getStaffHandover, listStaff, resetStaffPassword, saveStaff, updateStaffStatus, staffGroups } from '../../../api/managerService.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { Initials, ListSearch, PageControls, PageHeading, Panel, QueryFeedback, Status } from './ManagerPanels.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'

function StaffEditor({ token, roles, account, defaultRole, onSaved, onClose }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [action, setAction] = useState('')
  const [role, setRole] = useState(account?.role || defaultRole)
  const isEditing = Boolean(account)
  const handover = useApiQuery(getStaffHandover, token, { id: account?.id, enabled: action === 'deactivate' })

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

  async function confirmAction(event) {
    event.preventDefault()
    if (pending) return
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
    } finally {
      setPending(false)
    }
  }

  if (action) {
    const labels = { deactivate: 'Vô hiệu hoá tài khoản', reactivate: 'Kích hoạt lại tài khoản', 'reset-password': 'Đặt lại mật khẩu' }
    const blocked = action === 'deactivate' && (!handover.data || handover.data.blockers?.length)
    const stalls = handover.data?.stalls ?? []
    return <Panel title={labels[action]} className="mgr-confirm">
      <form className="mgr-live-content mgr-fields" onSubmit={confirmAction}>
        <div className="mgr-person-cell"><Initials name={account.fullName} /><div><b>{account.fullName}</b><br />{account.email}</div></div>
        {action === 'reset-password' && <p>Hệ thống sẽ tạo mật khẩu tạm mới cho tài khoản này.</p>}
        {action === 'deactivate' && <>
          <QueryFeedback query={handover} loadingLabel="Đang kiểm tra công việc bàn giao…" />
          {handover.data?.blockers?.map((blocker) => <p key={blocker} role="alert">{blocker}</p>)}
          {handover.data && (account.role === 'GROOM' ? <>
            <p>{stalls.length} ô chuồng · {handover.data.pendingCareTasks} việc chăm sóc chưa hoàn tất.</p>
            {stalls.length > 0 && <p>Ô cần bàn giao · <strong>{stalls.join(', ')}</strong></p>}
          </> : <p>{handover.data.activeTrainingPlans} giáo án đang chạy · {handover.data.pendingCareTasks} việc chăm sóc chưa hoàn tất.</p>)}
          {handover.data?.handoverRequired && <label>Người nhận bàn giao<select name="handoverToUserId" required defaultValue="">
            <option value="" disabled>Chọn người nhận</option>
            {handover.data.candidates.map((person) => <option key={person.id} value={person.id}>{person.fullName} · {person.email}</option>)}
          </select></label>}
        </>}
        {error && <p className="mgr-form-error" role="alert">{error}</p>}
        <div className="mgr-list-tools mgr-field-actions">
          <button type="submit" className={action === 'deactivate' ? 'mgr-primary-button mgr-danger' : 'mgr-primary-button'} disabled={pending || blocked}>{pending ? 'Đang xử lý…' : labels[action]}</button>
          <button type="button" className="mgr-secondary-button" disabled={pending} onClick={() => { setAction(''); setError('') }}>Quay lại</button>
        </div>
      </form>
    </Panel>
  }

  return (
    <Panel title={isEditing ? 'Chỉnh sửa tài khoản' : 'Thêm nhân sự'}>
      <QueryFeedback query={roles} loadingLabel="Đang tải danh sách vai trò…" />
      <form className="mgr-live-content mgr-fields" onSubmit={save}>
        <h3>Thông tin liên hệ</h3>
        <label>Họ và tên<input name="fullName" defaultValue={account?.fullName} required maxLength={150} /></label>
        <label>Email<input name="email" type="email" defaultValue={account?.email} required maxLength={150} /></label>
        <label>Điện thoại<input name="phone" type="tel" defaultValue={account?.phone} pattern="0[35789][0-9]{8}" required /></label>
        <label>Ngày vào làm<input name="hiredDate" type="date" defaultValue={account?.hiredDate} /></label>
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
        <label>Số năm kinh nghiệm<input name="experienceYears" type="number" min={0} max={60} defaultValue={account?.experienceYears} /></label>
        {error && <p className="mgr-form-error" role="alert">{error}</p>}
        <div className="mgr-list-tools mgr-field-actions">
          <button type="submit" className="mgr-primary-button" disabled={pending || (!isEditing && !roles.data?.length)}>{pending ? 'Đang lưu…' : 'Lưu tài khoản'}</button>
          {isEditing && <button type="button" className="mgr-secondary-button" disabled={pending} onClick={() => { setError(''); setAction(account.active ? 'deactivate' : 'reactivate') }}>{account.active ? 'Vô hiệu hoá tài khoản' : 'Kích hoạt lại tài khoản'}</button>}
          {isEditing && <button type="button" className="mgr-secondary-button" disabled={pending} onClick={() => { setError(''); setAction('reset-password') }}>Đặt lại mật khẩu</button>}
          <button type="button" className="mgr-secondary-button" disabled={pending} onClick={onClose}>Quay lại</button>
        </div>
      </form>
    </Panel>
  )
}

export default function LiveStaffPage({ token, roles }) {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState(null)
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
  const staff = useApiQuery(requestStaff, token, { search, page })
  const staffDetail = useApiQuery(getStaffAccount, token, { id: editor, enabled: editor != null && editor !== 'create' })

  function changeSearch(term) {
    setSearch(term)
    setPage(0)
  }

  function handleSaved(text, password = '') {
    setMessage(text)
    setTemporaryPassword(password)
    setEditor(null)
    staff.reload()
  }

  return (
    <>
      <PageHeading page="staff" action={!editor && !temporaryPassword && (
        <button className="mgr-primary-button" type="button" onClick={() => { setMessage(''); setEditor('create') }}><VetIcon name="plus" />Thêm nhân sự</button>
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
      {editor ? (
        editor === 'create' || staffDetail.data
          ? <StaffEditor token={token} roles={roles} account={staffDetail.data} defaultRole={role === 'GROOM' ? role : ''}
            onSaved={handleSaved} onClose={() => setEditor(null)} />
          : <Panel title="Chi tiết tài khoản">
            <QueryFeedback query={staffDetail} loadingLabel="Đang tải chi tiết tài khoản…" />
            <button className="mgr-secondary-button" type="button" onClick={() => setEditor(null)}>Quay lại</button>
          </Panel>
      ) : (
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
                <option value="inactive">Đã khóa</option>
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
                    <td data-label="Trạng thái"><Status tone={person.active ? 'green' : 'red'}>{person.active ? 'Đang hoạt động' : 'Đã khóa'}</Status></td>
                    <td>{person.role !== 'HORSE_OWNER' && <button className="mgr-small-button" type="button" aria-label={`Chỉnh sửa ${person.fullName}`} onClick={() => { setMessage(''); setEditor(person.id) }}><VetIcon name="edit" />Chỉnh sửa</button>}</td>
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
