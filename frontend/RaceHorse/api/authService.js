import { apiRequest } from './httpClient.js'
import { getCurrentSession, invalidateSession, saveSession } from './sessionStore.js'

function saveLogin(response) {
  if (!response?.user?.id || !response.user.role) {
    throw new Error('BE trả về dữ liệu đăng nhập không hợp lệ.')
  }
  saveSession({ token: response.accessToken, expiresAt: Date.parse(response.expiresAt) })
  return response.user
}

export function getAccessToken() {
  return getCurrentSession()?.token ?? null
}

export async function login({ email, password } = {}) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (!normalizedEmail || typeof password !== 'string' || !password) {
    throw new Error('Vui lòng nhập email và mật khẩu.')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Địa chỉ email không hợp lệ.')
  }

  const response = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email: normalizedEmail, password },
  })
  return saveLogin(response)
}

export async function registerOwner({ fullName, email, phone, password, confirmPassword } = {}) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (!fullName?.trim() || !normalizedEmail || !phone?.trim() || !password || !confirmPassword) {
    throw new Error('Vui lòng điền đầy đủ họ tên, email, số điện thoại và mật khẩu.')
  }
  if (password !== confirmPassword) throw new Error('Mật khẩu xác nhận chưa khớp.')

  const response = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: { fullName: fullName.trim(), email: normalizedEmail, phone: phone.trim(), password, confirmPassword },
  })
  if (response?.accessToken) return { user: saveLogin(response) }
  return { email: normalizedEmail }
}

export function requestAuthCode(action, body) {
  return apiRequest('/api/auth/' + action, { method: 'POST', body })
}

export async function logout() {
  const token = getAccessToken()
  try {
    if (token) await apiRequest('/api/auth/logout', { method: 'POST', token })
  } finally {
    invalidateSession(token)
  }
}
