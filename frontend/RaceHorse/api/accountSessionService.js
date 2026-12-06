import { apiRequest } from './apiClient.js'
import { getCurrentSession, saveSession } from './sessionStore.js'

export async function changePassword({ currentPassword, newPassword, confirmPassword }) {
  const session = getCurrentSession()
  if (!session) throw new Error('Vui lòng đăng nhập lại.')
  if (new TextEncoder().encode(newPassword).length > 72) {
    throw new Error('Mật khẩu mới tối đa 72 byte UTF-8. Hãy nhập mật khẩu ngắn hơn.')
  }
  const response = await apiRequest('/api/auth/change-password', {
    method: 'POST', token: session.token, body: { currentPassword, newPassword, confirmPassword },
  })
  const token = response?.accessToken
  const expiresAt = Date.parse(response?.expiresAt)
  if (!token || !Number.isFinite(expiresAt) || expiresAt <= Date.now() || response.user?.id == null || !response.user?.role) {
    throw new Error('Hệ thống trả về phiên đăng nhập không hợp lệ.')
  }
  const user = { ...response.user, mustChangePassword: response.mustChangePassword ?? response.user.mustChangePassword }
  saveSession({ token, expiresAt, user })
  return user
}

export async function restoreSession(token, signal) {
  try {
    const user = await apiRequest('/api/auth/me', { token, signal })
    const session = getCurrentSession()
    if (session?.token !== token) return session
    if (user?.id == null || !user?.role) throw new Error('Hệ thống trả về thông tin tài khoản không hợp lệ.')
    return { ...session, user }
  } catch (error) {
    if (error.status !== 401) throw error
    return getCurrentSession()
  }
}
