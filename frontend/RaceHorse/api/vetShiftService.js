import { apiRequest } from './apiClient.js'
import { listStaff } from './managerService.js'

export { listVetShifts } from './admissionService.js'

const shiftsPath = '/api/vet-shifts'
const holidaysPath = '/api/club-holidays'

export function saveVetShift({ id, body, token }) {
  return id == null
    ? apiRequest(shiftsPath, { method: 'POST', body, token })
    : apiRequest(`${shiftsPath}/${encodeURIComponent(id)}`, { method: 'PUT', body, token })
}

export function deleteVetShift({ id, token }) {
  return apiRequest(`${shiftsPath}/${encodeURIComponent(id)}`, { method: 'DELETE', token })
}

export function generateVetWeek({ weekOf, token }) {
  return apiRequest(`${shiftsPath}/generate-week?${new URLSearchParams({ weekOf })}`, { method: 'POST', token })
}

export function listClubHolidays({ token, signal }) {
  return apiRequest(holidaysPath, { token, signal })
}

export function saveClubHoliday({ date, name, token }) {
  return apiRequest(`${holidaysPath}/${encodeURIComponent(date)}`, { method: 'PUT', body: { name }, token })
}

export function deleteClubHoliday({ date, token }) {
  return apiRequest(`${holidaysPath}/${encodeURIComponent(date)}`, { method: 'DELETE', token })
}

export async function listScheduledVetOptions({ token, signal }) {
  const query = { token, signal, role: 'VETERINARIAN', active: true, size: 100 }
  const firstPage = await listStaff({ ...query, page: 0 })
  const veterinarians = [...firstPage.items]
  for (let page = 1; page < firstPage.totalPages; page++) {
    const nextPage = await listStaff({ ...query, page })
    veterinarians.push(...nextPage.items)
  }
  return veterinarians
}
