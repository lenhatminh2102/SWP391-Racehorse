import { AUTH_SESSION_KEY, getAccessToken } from './authService.js'

export const SESSION_INVALIDATED_EVENT = 'racehorse:session-invalidated'

function getSessionStorage() {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function readStoredSession(storage) {
  try {
    return JSON.parse(storage?.getItem(AUTH_SESSION_KEY) || 'null')
  } catch {
    return undefined
  }
}

export function getCurrentSession() {
  const token = getAccessToken()
  return token ? { token } : null
}

export function saveSession({ token, expiresAt, user }) {
  const storage = getSessionStorage()
  if (!storage) throw new Error('Vui lòng bật lưu trữ của trình duyệt để đăng nhập.')
  storage.setItem(AUTH_SESSION_KEY, JSON.stringify({ token, expiresAt, user }))
}

export function invalidateSession(token) {
  if (!token) return
  const storage = getSessionStorage()
  if (readStoredSession(storage)?.token !== token) return
  storage.removeItem(AUTH_SESSION_KEY)
  window.dispatchEvent(new Event(SESSION_INVALIDATED_EVENT))
}
