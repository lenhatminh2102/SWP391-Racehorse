import { DEMO_PASSWORD, DEMO_USERS } from '../demo/accounts.js'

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

function createToken() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function clearStoredSession() {
  getSessionStorage()?.removeItem(AUTH_SESSION_KEY)
}

function readStoredSession() {
  const storage = getSessionStorage()
  if (!storage) return null

  try {
    const stored = JSON.parse(storage.getItem(AUTH_SESSION_KEY) || 'null')
    if (!stored?.token || !stored?.userId || !Number.isFinite(stored.expiresAt) || stored.expiresAt <= Date.now()) {
      clearStoredSession()
      return null
    }

    const user = DEMO_USERS.find((account) => account.id === stored.userId)
    if (!user) {
      clearStoredSession()
      return null
    }

    return { token: stored.token, user, expiresAt: stored.expiresAt }
  } catch {
    clearStoredSession()
    return null
  }
}

function saveSession(session) {
  getSessionStorage()?.setItem(AUTH_SESSION_KEY, JSON.stringify({
    token: session.token,
    userId: session.user.id,
    expiresAt: session.expiresAt,
  }))
}

export function getCurrentUser() {
  currentSession = readStoredSession()
  return currentSession ? { ...currentSession.user } : null
}

export async function login({ email, password } = {}) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''

  if (!normalizedEmail || typeof password !== 'string' || !password) {
    throw new Error('Vui lòng nhập email và mật khẩu.')
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Địa chỉ email không hợp lệ.')
  }

  const user = DEMO_USERS.find((account) => account.email === normalizedEmail)
  if (!user || password !== DEMO_PASSWORD) {
    throw new Error('Email hoặc mật khẩu không đúng.')
  }

  currentSession = {
    token: createToken(),
    user: { ...user },
    expiresAt: Date.now() + SESSION_TTL_MS,
  }
  saveSession(currentSession)
  return { ...currentSession.user }
}

export async function logout() {
  currentSession = null
  clearStoredSession()
}
