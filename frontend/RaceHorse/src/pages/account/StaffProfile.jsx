import { useEffect, useState } from 'react'
import { logout } from '../../../api/authService.js'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import './StaffProfile.css'

export default function StaffProfile({ user }) {
  const [signingOut, setSigningOut] = useState(false)
  const name = user.fullName?.trim() || user.email
  const role = user.roleName || user.role

  useEffect(() => { document.title = 'Hồ sơ cá nhân | HorseMaster' }, [])

  async function signOut() {
    setSigningOut(true)
    try {
      await logout()
    } finally {
      window.location.replace('/')
    }
  }

  return (
    <div className="staff-profile-page">
      <DashboardHeading title="Hồ sơ cá nhân" />
      <section className="staff-profile-card" aria-labelledby="staff-profile-name">
        <header className="staff-profile-header">
          <div className="staff-profile-identity">
            <span className="staff-profile-avatar" aria-hidden="true">
              {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : name?.slice(0, 1).toLocaleUpperCase('vi')}
            </span>
            <div><h2 id="staff-profile-name">{name}</h2><p>{role}</p></div>
          </div>
        </header>
        <dl className="staff-profile-facts">
          <div><dt>Email</dt><dd>{user.email || 'Chưa cập nhật'}</dd></div>
          <div><dt>Số điện thoại</dt><dd>{user.phone || 'Chưa cập nhật'}</dd></div>
        </dl>
        <footer className="staff-profile-actions">
          <button type="button" onClick={signOut} disabled={signingOut}>{signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</button>
        </footer>
      </section>
    </div>
  )
}
