import { apiRequest } from './apiClient.js'

export function listStaff({ token, signal, search, page, size }) {
  const query = new URLSearchParams()
  if (search) query.set('search', search)
  if (page !== undefined) query.set('page', page)
  if (size !== undefined) query.set('size', size)
  return apiRequest(`/api/staff?${query}`, { token, signal })
}

export function listStaffRoles({ token, signal }) {
  return apiRequest('/api/staff/roles', { token, signal })
}

export function saveStaff({ token, id, body }) {
  return id == null
    ? apiRequest('/api/staff', { token, method: 'POST', body })
    : apiRequest(`/api/staff/${id}`, { token, method: 'PUT', body })
}

export function updateStaffStatus({ token, id, active }) {
  return apiRequest(`/api/staff/${id}/status`, { token, method: 'PATCH', body: { active } })
}

export function listHorseStalls({ token, signal }) {
  return apiRequest('/api/horses/available-stalls', { token, signal })
}

export function reviewHorse({ token, id, action, body }) {
  return apiRequest(`/api/horses/${id}/${action}`, { token, method: 'POST', body })
}
