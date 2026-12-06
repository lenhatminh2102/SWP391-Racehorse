import { apiRequest } from './apiClient.js'

export function getUnreadNotificationCount(options) {
  return apiRequest('/api/notifications/unread-count', options)
}

export function listNotifications({ page, size, ...options }) {
  const query = new URLSearchParams({ page, size })
  return apiRequest(`/api/notifications?${query}`, options)
}

export function markNotificationRead(id, token) {
  return apiRequest(`/api/notifications/${id}/read`, { method: 'POST', token })
}
