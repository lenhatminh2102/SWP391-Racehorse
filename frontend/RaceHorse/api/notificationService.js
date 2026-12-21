import { apiRequest } from './apiClient.js'
import { listDutyNotifications } from './incidentService.js'

export function getUnreadNotificationCount(options) {
  return apiRequest('/api/notifications/unread-count', options)
}

export function listNotifications({ page, size, ...options }) {
  const query = new URLSearchParams({ page, size })
  return apiRequest(`/api/notifications?${query}`, options)
}

export async function vetBell({ token, signal, vetId, page, open }) {
  const options = { token, signal }
  const { count } = await getUnreadNotificationCount(options)
  const hidden = count ? (await listDutyNotifications({ ...options, id: vetId })).hidden : new Set()
  const unread = Math.max(0, count - hidden.size)
  if (!open) return { unread }
  const size = 4
  if (!hidden.size) return { unread, data: await listNotifications({ ...options, page, size }) }
  // Fetch enough rows to fill the requested page even when older broadcasts are hidden.
  const items = []
  let data
  for (let index = 0; items.length < (page + 1) * size; index++) {
    data = await listNotifications({ ...options, page: index, size: 50 })
    items.push(...data.items.filter(item => !hidden.has(item.id)))
    if (index + 1 >= data.totalPages) break
  }
  const totalItems = Math.max(0, data.totalItems - hidden.size)
  return { unread, data: { items: items.slice(page * size, (page + 1) * size), totalItems, totalPages: Math.ceil(totalItems / size) } }
}

export function markNotificationRead(id, token) {
  return apiRequest(`/api/notifications/${id}/read`, { method: 'POST', token })
}
