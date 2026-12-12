import { apiRequest } from './apiClient.js'

const preventiveCarePath = '/api/preventive-care'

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
