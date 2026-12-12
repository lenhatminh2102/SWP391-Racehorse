import { apiRequest } from './apiClient.js'

export function updateTrainingLock({ id, locked, reason, token }) {
  const path = `/api/horses/${encodeURIComponent(id)}/training-lock`
  return apiRequest(locked ? path : `${path}/lift`, { method: 'POST', token, body: { reason } })
}

export function getTrainingLockHistory({ id, token, signal }) {
  return apiRequest(`/api/horses/${encodeURIComponent(id)}/training-lock`, { token, signal })
}
