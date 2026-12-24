import { clearReads } from './sharedClient.js'

export const AUTH_SESSION_KEY = 'racehorse.auth.session'
export const SESSION_INVALIDATED_EVENT = 'racehorse:session-invalidated'

function readStoredSession() {
  try {
    return JSON.parse(window.localStorage.getItem(AUTH_SESSION_KEY) || 'null')
  } catch {
    return null
  }
}

export function getCurrentSession() {
  const stored = readStoredSession()
  if (!stored) return null
  const { token, expiresAt } = stored
  if (typeof token !== 'string' || !token || !Number.isFinite(expiresAt) || Date.now() >= expiresAt) {
    window.localStorage.removeItem(AUTH_SESSION_KEY)
    return null
  }
  return { token, expiresAt }
}

export function saveSession({ token, expiresAt }) {
  if (!token || !Number.isFinite(expiresAt) || Date.now() >= expiresAt) {
    throw new Error('Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
  }
  try {
    clearReads()
    window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ token, expiresAt }))
  } catch {
    throw new Error('Vui lòng bật lưu trữ của trình duyệt để đăng nhập.')
  }
}

export function invalidateSession(token) {
  if (!token || readStoredSession()?.token !== token) return
  window.localStorage.removeItem(AUTH_SESSION_KEY)
  clearReads()
  window.dispatchEvent(new Event(SESSION_INVALIDATED_EVENT))
}
