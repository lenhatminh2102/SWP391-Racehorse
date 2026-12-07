import { apiRequest } from './httpClient.js'

export const AUTH_SESSION_KEY = 'racehorse.auth.session'
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000

let currentSession = null

function getSessionStorage() {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function removeStoredSession() {
  try {
    getSessionStorage()?.removeItem(AUTH_SESSION_KEY)
  } catch {
    // Keep the in-memory session usable when browser storage is unavailable.
  }
}

function readStoredSession() {
  const storage = getSessionStorage()
  if (!storage) return currentSession?.expiresAt > Date.now() ? currentSession : null

  try {
    const stored = JSON.parse(storage.getItem(AUTH_SESSION_KEY) || 'null')
    if (!stored?.token || !stored.user || !Number.isFinite(stored.expiresAt) || stored.expiresAt <= Date.now()) {
      removeStoredSession()
      return null
    }
    return { token: stored.token, user: stored.user, expiresAt: stored.expiresAt }
  } catch {
    removeStoredSession()
    return null
  }
}

function saveSession(response) {
  const user = response?.user
  if (!response?.accessToken || !user?.id || !user?.role) {
    throw new Error('BE trả về dữ liệu đăng nhập không hợp lệ.')
  }

  const parsedExpiry = response.expiresAt ? Date.parse(response.expiresAt) : NaN
  currentSession = {
    token: response.accessToken,
    user,
    expiresAt: Number.isFinite(parsedExpiry) ? parsedExpiry : Date.now() + SESSION_TTL_MS,
  }

  try {
    getSessionStorage()?.setItem(AUTH_SESSION_KEY, JSON.stringify(currentSession))
  } catch {
    // Login can still be used for this tab if sessionStorage is blocked.
  }
  return { ...user }
}

export function getCurrentUser() {
  currentSession = readStoredSession()
  return currentSession ? { ...currentSession.user } : null
}

export function getAccessToken() {
  currentSession = readStoredSession()
  return currentSession?.token || null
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
  return saveSession(response)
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
  if (response?.accessToken) return { user: saveSession(response) }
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
    currentSession = null
    removeStoredSession()
  }
}
