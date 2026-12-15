import { apiRequest } from './apiClient.js'

const path = '/api/incidents'

export function listIncidents({ token, signal, page = 0, size = 10, search: status }) {
  const query = new URLSearchParams({ page, size })
  if (status) query.set('status', status)
  return apiRequest(`${path}?${query}`, { token, signal })
}

export function listReportableHorses(options) {
  return apiRequest(`${path}/reportable-horses`, options)
}

export function getIncident({ id, token, signal }) {
  return apiRequest(`${path}/${encodeURIComponent(id)}`, { token, signal })
}

export function reportIncident({ token, body }) {
  return apiRequest(body instanceof FormData ? path : `${path}/condition-reports`, { token, body, method: 'POST' })
}

export function listIncidentNotifications({ token, signal }) {
  return apiRequest(`${path}/notifications?page=0&size=5`, { token, signal })
}

export function reportHorseCondition({ token, body }) {
  return apiRequest(`${path}/condition-reports`, { token, body, method: 'POST' })
}

export function updateIncident({ id, token, action, body }) {
  return apiRequest(`${path}/${encodeURIComponent(id)}/${action}`, { token, body, method: 'POST' })
}
