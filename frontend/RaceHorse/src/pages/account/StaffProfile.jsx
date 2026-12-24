import { useEffect, useState } from 'react'
import { logout } from '../../../client-api/authService.js'
import AccountProfile from './AccountProfile.jsx'
import './StaffProfile.css'

const staffRoles = {
  CLUB_MANAGER: 'Quản lý câu lạc bộ',
  VETERINARIAN: 'Bác sĩ thú y',
  HEAD_TRAINER: 'Huấn luyện viên trưởng',
  GROOM: 'Nhân viên chăm ngựa',
}

export default function StaffProfile({ user }) {
  const [signingOut, setSigningOut] = useState(false)
  const name = user.fullName?.trim() || user.email
  const role = staffRoles[user.role] || user.roleName || user.role

  useEffect(() => { document.title = 'Hồ sơ cá nhân | HorseMaster' }, [])

  async function signOut() {
    setSigningOut(true)
    try {
      await logout()
    } catch {
      // The session is cleared locally even if the server cannot be reached.
    }
    window.location.replace('/')
  }

  return <AccountProfile user={user} name={name} role={role} signingOut={signingOut} onSignOut={signOut} />
}
