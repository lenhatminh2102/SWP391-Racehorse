import { useEffect, useState } from 'react'
import { logout } from '../../../../api/authService.js'
import { getOwnerProfile, updateOwnerProfile } from '../../../../api/ownerService.js'
import AccountProfile from '../../account/AccountProfile.jsx'
import PasswordForm from '../../account/PasswordForm.jsx'
import OwnerLayout from '../OwnerLayout.jsx'

const profileFieldClassName = 'tw:grid tw:min-w-0 tw:gap-1.5'
const profileInputClassName = 'tw:min-h-12 tw:w-full tw:min-w-0 tw:rounded-lg tw:border tw:border-[#cdbbaa] tw:bg-(--hm-surface) tw:px-3 tw:py-2 tw:text-(--hm-ink) tw:focus:border-(--hm-copper) tw:disabled:bg-(--hm-paper)'
const profileErrorClassName = 'tw:rounded-lg tw:bg-[#faece8] tw:px-3 tw:py-2 tw:text-[.85rem] tw:text-[#873b2e]'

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
    <section className="tw:min-w-0 tw:overflow-hidden tw:rounded-2xl tw:border tw:border-(--hm-line)
      tw:bg-(--hm-surface) tw:shadow-(--hm-shadow)" aria-labelledby="owner-contact-title">
      <header className="tw:grid tw:gap-2 tw:border-b tw:border-(--hm-line) tw:bg-(--hm-surface) tw:p-[clamp(1rem,2.6vw,1.75rem)]">
        <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
          <h2 id="owner-contact-title" className="tw:font-(family-name:--hm-font-display)
            tw:text-[clamp(1.25rem,2.2vw,1.6rem)] tw:font-[720] tw:leading-tight tw:tracking-[-.035em]">Thông tin chủ ngựa</h2>
          {status.loaded && (
            <span className={`tw:inline-flex tw:rounded-full tw:px-3 tw:py-1 tw:text-xs tw:font-semibold ${status.complete
              ? 'tw:bg-[#e1eee5] tw:text-(--hm-green)'
              : 'tw:bg-[#f5e4c0] tw:text-[#6f4815]'}`}>
              {status.complete ? 'Đủ thông tin' : 'Cần bổ sung'}
            </span>
          )}
        </div>
        <p className="tw:text-[.86rem] tw:text-(--hm-muted)">Thông tin này dùng khi nộp hồ sơ nhập chuồng.</p>
      </header>
      <div className="tw:grid tw:min-w-0 tw:gap-4 tw:p-[clamp(1rem,2.6vw,1.75rem)]">
        {status.loading && <p className="tw:text-(--hm-muted)" role="status">Đang tải hồ sơ chủ ngựa…</p>}
        {!status.loaded && status.error && (
          <div className="tw:grid tw:justify-items-start tw:gap-3">
            <p className={profileErrorClassName} role="alert">{status.error}</p>
            <button className="owner-secondary-button" type="button" onClick={() => {
              setStatus({ loading: true })
              setAttempt((count) => count + 1)
            }}>Tải lại hồ sơ chủ ngựa</button>
          </div>
        )}
        {status.loaded && (
          <form className="tw:grid tw:min-w-0 tw:gap-5" onSubmit={handleSave}>
            <label className={profileFieldClassName}>
              <span className="tw:text-sm tw:font-semibold">Địa chỉ</span>
              <input className={profileInputClassName} required maxLength={255} autoComplete="street-address"
                value={form.address} disabled={status.saving} onChange={(event) => setForm({ ...form, address: event.target.value })} />
            </label>
            <fieldset className="tw:m-0 tw:grid tw:min-w-0 tw:gap-3 tw:border-0 tw:p-0">
              <legend className="tw:mb-2 tw:p-0 tw:text-sm tw:font-semibold">Thông tin định danh</legend>
              <p id="owner-profile-identification" className="tw:text-[.82rem] tw:text-(--hm-muted)">Nhập CCCD hoặc mã số thuế (ít nhất một mục).</p>
              <div className="tw:grid tw:grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] tw:gap-3">
                <label className={profileFieldClassName}>
                  <span className="tw:text-sm tw:font-semibold">CCCD</span>
                  <input className={profileInputClassName} aria-describedby="owner-profile-identification" inputMode="numeric"
                    pattern="[0-9]{12}" maxLength={12} value={form.citizenId} disabled={status.saving}
                    onChange={(event) => setForm({ ...form, citizenId: event.target.value })} />
                </label>
                <label className={profileFieldClassName}>
                  <span className="tw:text-sm tw:font-semibold">Mã số thuế</span>
                  <input className={profileInputClassName} aria-describedby="owner-profile-identification"
                    pattern="[0-9]{10}(-[0-9]{3})?" maxLength={14} value={form.taxCode} disabled={status.saving}
                    onChange={(event) => setForm({ ...form, taxCode: event.target.value })} />
                </label>
              </div>
            </fieldset>
            {status.error && <p className={profileErrorClassName} role="alert">{status.error}</p>}
            {status.message && <p className="tw:rounded-lg tw:bg-[#e1eee5] tw:px-3 tw:py-2 tw:text-[.85rem] tw:text-(--hm-green)" role="status">{status.message}</p>}
            <div className="tw:flex tw:justify-end tw:border-t tw:border-(--hm-line) tw:pt-4">
              <button className="owner-primary-button tw:max-[32rem]:w-full" type="submit" disabled={status.saving}>
                {status.saving ? 'Đang lưu…' : 'Lưu hồ sơ chủ ngựa'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}

export default function OwnerProfile({ user, onChanged }) {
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
      <AccountProfile user={user} name={name} role="Chủ ngựa" signingOut={loggingOut} onSignOut={handleLogout}>
        <div className="tw:grid tw:min-w-0 tw:gap-5"><OwnerContactForm /><PasswordForm onChanged={onChanged} /></div>
      </AccountProfile>
    </OwnerLayout>
  )
}
