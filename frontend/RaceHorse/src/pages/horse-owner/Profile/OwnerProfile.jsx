import { useEffect, useState } from 'react'
import { logout } from '../../../../api/authService.js'
import { getOwnerProfile, updateOwnerProfile } from '../../../../api/ownerService.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import OwnerLayout from '../OwnerLayout.jsx'
import './OwnerProfile.css'

function OwnerContactForm() {
  const [form, setForm] = useState({ address: '', citizenId: '', taxCode: '' })
  const [status, setStatus] = useState({ loading: true })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getOwnerProfile().then((profile) => {
      if (controller.signal.aborted) return
      setForm({
        address: profile.address ?? '',
        citizenId: profile.citizenId ?? '',
        taxCode: profile.taxCode ?? '',
      })
      setStatus({ loaded: true, complete: profile.complete })
    }).catch((error) => {
      if (!controller.signal.aborted) setStatus({ error: error.message })
    })
    return () => controller.abort()
  }, [attempt])

  async function handleSave(event) {
    event.preventDefault()
    setStatus({ ...status, saving: true, error: '', message: '' })
    try {
      const body = {
        address: form.address.trim(),
        citizenId: form.citizenId.trim(),
        taxCode: form.taxCode.trim(),
      }
      if (!body.address) throw new Error('Vui lòng nhập địa chỉ.')
      if (!body.citizenId && !body.taxCode) throw new Error('Vui lòng nhập số CCCD hoặc mã số thuế.')
      const profile = await updateOwnerProfile(body)
      setStatus({ loaded: true, complete: profile.complete, message: 'Đã lưu hồ sơ chủ ngựa.' })
    } catch (error) {
      setStatus({ ...status, saving: false, error: error.message, message: '' })
    }
  }

  return (
    <section className="owner-section owner-profile-panel" aria-labelledby="owner-contact-title">
      <div className="owner-section-heading"><h2 id="owner-contact-title">Thông tin chủ ngựa</h2></div>
      {status.loading && <p role="status">Đang tải hồ sơ chủ ngựa…</p>}
      {!status.loaded && status.error && <>
        <p className="owner-form-error" role="alert">{status.error}</p>
        <button className="owner-secondary-button owner-profile-retry" type="button" onClick={() => {
          setStatus({ loading: true })
          setAttempt((count) => count + 1)
        }}>Tải lại hồ sơ chủ ngựa</button>
      </>}
      {status.loaded && (
        <form className="owner-horse-form owner-profile-form" onSubmit={handleSave}>
          <p className="owner-form-field-wide owner-profile-help">{status.complete ? 'Hồ sơ chủ ngựa đã đủ thông tin để nộp hồ sơ ngựa.' : 'Bổ sung thông tin để nộp hồ sơ ngựa.'}</p>
          <label className="owner-form-field owner-form-field-wide">
            <span>Địa chỉ</span>
            <input required maxLength={255} autoComplete="street-address" value={form.address} disabled={status.saving} onChange={(event) => setForm({ ...form, address: event.target.value })} />
          </label>
          <p id="owner-profile-identification" className="owner-form-field-wide owner-profile-help">Nhập ít nhất một trong hai thông tin là CCCD hoặc mã số thuế.</p>
          <label className="owner-form-field">
            <span>CCCD</span>
            <input aria-describedby="owner-profile-identification" inputMode="numeric" pattern="[0-9]{12}" maxLength={12} value={form.citizenId} disabled={status.saving} onChange={(event) => setForm({ ...form, citizenId: event.target.value })} />
          </label>
          <label className="owner-form-field">
            <span>Mã số thuế</span>
            <input aria-describedby="owner-profile-identification" pattern="[0-9]{10}(-[0-9]{3})?" maxLength={14} value={form.taxCode} disabled={status.saving} onChange={(event) => setForm({ ...form, taxCode: event.target.value })} />
          </label>
          {status.error && <p className="owner-form-error" role="alert">{status.error}</p>}
          {status.message && <p className="owner-form-field-wide owner-profile-saved" role="status">{status.message}</p>}
          <div className="owner-profile-actions">
            <button className="owner-primary-button" type="submit" disabled={status.saving}>{status.saving ? 'Đang lưu…' : 'Lưu hồ sơ chủ ngựa'}</button>
          </div>
        </form>
      )}
    </section>
  )
}

export default function OwnerProfile({ user }) {
  const [loggingOut, setLoggingOut] = useState(false)
  const name = user?.fullName?.trim() || 'Chủ ngựa'

  async function handleLogout() {
    setLoggingOut(true)
    await logout().catch(() => {
      // Logout clears the local session even when the server is unreachable.
    })
    window.location.replace('/')
  }

  return (
    <OwnerLayout user={user} page="profile">
      <div className="owner-profile-page">
        <DashboardHeading title="Hồ sơ cá nhân" />
        <section className="owner-section owner-profile-panel owner-profile-account" aria-labelledby="owner-account-name">
          <header className="owner-profile-account-heading">
            <div className="owner-profile-identity">
              <span className="owner-monogram" aria-hidden="true">{name.slice(0, 1).toLocaleUpperCase('vi')}</span>
              <div><h2 id="owner-account-name">{name}</h2><p>Chủ ngựa</p></div>
            </div>
            <button className="owner-secondary-button owner-profile-logout" type="button" onClick={handleLogout} disabled={loggingOut}>{loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</button>
          </header>
          <dl className="owner-profile-account-facts">
            <div><dt>Email</dt><dd>{user?.email || 'Chưa cập nhật'}</dd></div>
            <div><dt>Số điện thoại</dt><dd>{user?.phone || 'Chưa cập nhật'}</dd></div>
          </dl>
        </section>
        <OwnerContactForm />
      </div>
    </OwnerLayout>
  )
}
