import { useState } from 'react'
import { listStaff, saveStaff, updateStaffStatus } from '../../../api/managerService.js'
import { ListSearch, PageControls, PageHeading, Panel, QueryFeedback, Status } from './ManagerPanels.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'

function StaffEditor({ token, roles, account, onSaved, onClose }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const isEditing = Boolean(account)

  async function save(event) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    const fullName = fields.get('fullName').trim()
    if (!fullName) {
      setError('Nhập họ tên nhân viên.')
      return
    }
    const body = { fullName, phone: fields.get('phone').trim() || null, role: fields.get('role') }
    if (!isEditing) body.email = fields.get('email').trim()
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

  async function toggleStatus() {
    setPending(true)
    setError('')
    try {
      const result = await updateStaffStatus({ token, id: account.id, active: !account.active })
      onSaved(result.active ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <Panel title={isEditing ? 'Chỉnh sửa tài khoản' : 'Thêm nhân sự'}>
      <QueryFeedback query={roles} loadingLabel="Đang tải danh sách vai trò…" />
      <form className="mgr-live-content mgr-fields" onSubmit={save}>
        <label>Họ và tên<input name="fullName" defaultValue={account?.fullName} required maxLength={150} /></label>
        <label>Email<input name="email" type="email" defaultValue={account?.email} required maxLength={255} readOnly={isEditing} /></label>
        <label>Điện thoại<input name="phone" type="tel" defaultValue={account?.phone} /></label>
        <label>Vai trò
          <select name="role" defaultValue={account?.role || ''} required disabled={!roles.data?.length}>
            {!isEditing && <option value="" disabled>Chọn vai trò</option>}
            {account?.role && !roles.data?.some((role) => role.code === account.role) && (
              <option value={account.role}>{account.roleName || account.role}</option>
            )}
            {roles.data?.map((role) => <option value={role.code} key={role.code}>{role.name}</option>)}
          </select>
        </label>
        {error && <p className="mgr-form-error" role="alert">{error}</p>}
        <div className="mgr-list-tools mgr-field-actions">
          <button type="submit" className="mgr-primary-button" disabled={pending || !roles.data?.length}>{pending ? 'Đang lưu…' : 'Lưu tài khoản'}</button>
          {isEditing && <button type="button" className="mgr-secondary-button" disabled={pending} onClick={toggleStatus}>{account.active ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}</button>}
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
  const staff = useApiQuery(listStaff, token, { search, page })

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
        <button className="mgr-primary-button" type="button" onClick={() => { setMessage(''); setEditor('create') }}>Thêm nhân sự</button>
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
        <StaffEditor token={token} roles={roles} account={editor === 'create' ? null : editor} onSaved={handleSaved} onClose={() => setEditor(null)} />
      ) : (
        <Panel title="Danh sách nhân sự" subtitle={staff.data ? `${staff.data.totalItems} tài khoản` : undefined} action={<ListSearch label="Tìm tên, email hoặc số điện thoại" value={search} onSearch={changeSearch} />}>
          <QueryFeedback query={staff} loadingLabel="Đang tải danh sách nhân sự…" />
          {staff.data?.items.length === 0 && <p className="mgr-empty">Không tìm thấy nhân sự.</p>}
          {staff.data?.items.length > 0 && (
            <div className="mgr-table-wrap">
              <table className="mgr-table">
                <thead><tr><th>NHÂN SỰ</th><th>VAI TRÒ</th><th>ĐIỆN THOẠI</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
                <tbody>{staff.data.items.map((person) => (
                  <tr key={person.id}>
                    <td><b>{person.fullName}</b><small>{person.email}</small></td>
                    <td>{person.roleName || person.role}</td>
                    <td>{person.phone || '—'}</td>
                    <td><Status tone={person.active ? 'green' : 'red'}>{person.active ? 'Đang hoạt động' : 'Đã khóa'}</Status></td>
                    <td><button className="mgr-small-button" type="button" aria-label={`Chỉnh sửa ${person.fullName}`} onClick={() => { setMessage(''); setEditor(person) }}>Chỉnh sửa</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {staff.data && <PageControls data={staff.data} page={page} onPage={setPage} />}
        </Panel>
      )}
    </>
  )
}
