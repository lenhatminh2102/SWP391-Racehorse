import { apiRequest } from './apiClient.js'
import { filterDutyNotices } from '../src/features/medical/incidentNotices.js'

const path = '/api/incidents'

export function listIncidents({ token, signal, page = 0, size = 10, search: status }) {
  const query = new URLSearchParams({ page, size })
  if (status) query.set('status', status)
  return apiRequest(`${path}?${query}`, { token, signal })
}

export function listTrainerAlerts({ token, signal, page, size, search }) {
  const query = new URLSearchParams({ page, size })
  if (search) query.set('status', search)
  return apiRequest(path + '/trainer-alerts?' + query, { token, signal })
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

export async function listDutyNotifications({ token, signal, id: vetId }) {
  const notices = []
  let pages = 1
  for (let page = 0; page < pages; page++) {
    const data = await apiRequest(`${path}/notifications?page=${page}&size=100`, { token, signal })
    notices.push(...data.items)
    pages = data.totalPages
  }
  const items = await filterDutyNotices(notices, vetId, async id => {
    try {
      return await getIncident({ id, token, signal })
    } catch (error) {
      if ([403, 404].includes(error.status)) return null
      throw error
    }
  })
  const ids = new Set(items.map(item => item.id))
  return { items: items.slice(0, 5), totalItems: items.length, hidden: new Set(notices.filter(n => !ids.has(n.id)).map(n => n.id)) }
}

export function reportHorseCondition({ token, body }) {
  return apiRequest(`${path}/condition-reports`, { token, body, method: 'POST' })
}

export function updateIncident({ id, token, action, body }) {
  return apiRequest(`${path}/${encodeURIComponent(id)}/${action}`, { token, body, method: 'POST' })
}
