import { apiRequest } from './apiClient.js'

const preventiveCarePath = '/api/preventive-care'
const dailyChecksPath = id => `/api/horses/${id}/daily-health-checks`

export function getDailySheets({ token, signal }) {
  return apiRequest('/api/groom/daily-health-checks', { token, signal })
}

export function getDailyHistory({ token, signal, id, page }) {
  return apiRequest(`${dailyChecksPath(id)}?page=${page}&size=20`, { token, signal })
}

export function saveDailyCheck({ token, id, body }) {
  return apiRequest(dailyChecksPath(id), { token, method: 'POST', body })
}

export function getCareTemplate({ token, signal }) {
  return apiRequest(`${preventiveCarePath}/template`, { token, signal })
}

export function saveCareTemplate({ token, body }) {
  return apiRequest(`${preventiveCarePath}/template`, { method: 'PUT', token, body })
}

export function getCareMonitoring({ token, signal }) {
  return apiRequest(`${preventiveCarePath}/monitoring`, { token, signal })
}

function carePath(id) {
  return `${preventiveCarePath}/${encodeURIComponent(id)}`
}

export function listPreventiveCare({ token, signal, horseId, status }) {
  const query = new URLSearchParams()
  if (horseId != null) query.set('horseId', horseId)
  if (status) query.set('status', status)
  return apiRequest(query.size ? `${preventiveCarePath}?${query}` : preventiveCarePath, { token, signal })
}

export function createPreventiveCare({ token, body }) {
  return apiRequest(preventiveCarePath, { method: 'POST', token, body })
}

export function updatePreventiveCare({ id, token, body }) {
  return apiRequest(carePath(id), { method: 'PUT', token, body })
}

export function completePreventiveCare({ id, token }) {
  return apiRequest(`${carePath(id)}/complete`, { method: 'POST', token })
}

export function cancelPreventiveCare({ id, token }) {
  return apiRequest(`${carePath(id)}/cancel`, { method: 'POST', token })
}
