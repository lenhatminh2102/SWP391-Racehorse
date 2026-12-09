import { apiRequest } from './apiClient.js'
import { listOwnerHorses } from './ownerService.js'

export async function listManagerHorses({ token, signal }) {
  const statuses = ['SUBMITTED', 'APPROVED', 'REJECTED']
  const batches = await Promise.all(statuses.map((registrationStatus) => listOwnerHorses({ token, signal, registrationStatus })))
  return batches.flat().filter((horse) => horse.registrationStatus !== 'DRAFT')
    .sort((first, second) => second.apiId - first.apiId)
}

export function listStaff({ token, signal, search, page, size, role, active }) {
  const query = new URLSearchParams()
  if (search) query.set('q', search)
  if (role) query.set('role', role)
  if (active !== undefined) query.set('active', active)
  if (page !== undefined) query.set('page', page)
  if (size !== undefined) query.set('size', size)
  return apiRequest(`/api/staff-accounts?${query}`, { token, signal })
}

export function listStaffRoles({ token, signal }) {
  return apiRequest('/api/staff-accounts/roles', { token, signal })
}

export function getStaffAccount({ id, token, signal }) {
  return apiRequest(`/api/staff-accounts/${id}`, { token, signal })
}

export function saveStaff({ token, id, body }) {
  return id == null
    ? apiRequest('/api/staff-accounts', { token, method: 'POST', body })
    : apiRequest(`/api/staff-accounts/${id}`, { token, method: 'PUT', body })
}

export function updateStaffStatus({ token, id, active, handoverToUserId }) {
  return apiRequest(`/api/staff-accounts/${id}/${active ? 'reactivate' : 'deactivate'}`, {
    token, method: 'POST', body: active ? undefined : { handoverToUserId },
  })
}

export function getStaffHandover({ token, id, signal }) {
  return apiRequest(`/api/staff-accounts/${id}/handover`, { token, signal })
}

export function resetStaffPassword({ token, id }) {
  return apiRequest(`/api/staff-accounts/${id}/reset-password`, { token, method: 'POST' })
}

export function listStaffWorkload({ token, signal }) {
  return apiRequest('/api/staff-accounts/workload', { token, signal })
}

export function listHorseStalls({ token, signal }) {
  return apiRequest('/api/stalls/available', { token, signal })
}

export function listManagedStalls({ token, signal }) {
  return apiRequest('/api/stalls', { token, signal })
}

export function listManagerAdmissions({ token, signal, status, size = 3 }) {
  const query = new URLSearchParams({ status, size })
  return apiRequest(`/api/admissions?${query}`, { token, signal })
}

export function reviewHorse({ token, id, action, body }) {
  return apiRequest(`/api/horses/${id}/${action}`, { token, method: 'POST', body })
}
