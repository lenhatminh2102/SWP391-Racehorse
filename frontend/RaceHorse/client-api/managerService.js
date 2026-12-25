import { getAdmission } from './admissionService.js'
import { apiRequest } from './apiClient.js'
import { listOwnerHorses } from './ownerService.js'

export async function listManagerHorses({ token, signal }) {
  // Manager visibility is filtered by the server, including exclusion of drafts.
  const horses = await listOwnerHorses({ token, signal })
  return horses.filter((horse) => horse.registrationStatus !== 'DRAFT')
    .sort((first, second) => second.apiId - first.apiId)
}

export function dashboardHorses({ token, signal }) {
  return apiRequest('/api/horses?status=ACTIVE&size=1', { token, signal })
}

export const staffGroups = { staff: 'Nhân viên', managers: 'Quản lý', owners: 'Chủ ngựa' }

export function listStaff({ token, signal, search, page, size, role, active, group }) {
  const query = new URLSearchParams()
  if (search) query.set('q', search)
  if (group) query.set('group', group)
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

export async function listManagedStalls({ token, signal }) {
  // The availability endpoint also checks open assignments without a visible occupant.
  const [stalls, free] = await Promise.all([
    apiRequest('/api/stalls', { token, signal }),
    listHorseStalls({ token, signal }),
  ])
  const freeIds = new Set(free.map((stall) => stall.id))
  return stalls.filter((stall) => !stall.area.medicineStore).map((stall) => {
    if (stall.horse) return { ...stall, status: 'OCCUPIED' }
    if (!stall.active && stall.status !== 'MAINTENANCE') return { ...stall, status: 'CLOSED' }
    if (stall.status === 'AVAILABLE' && !freeIds.has(stall.id)) return { ...stall, status: 'UNAVAILABLE' }
    return stall
  })
}

export function updateStallStatus({ token, id, status }) {
  return apiRequest(`/api/stalls/${encodeURIComponent(id)}/status`, { token, method: 'PATCH', body: { status } })
}

export async function assignStallGroom({ token, stall, groomId }) {
  if (!Number.isSafeInteger(groomId) || groomId <= 0 || groomId === stall.groomId) {
    throw new Error('Vui lòng chọn Groom mới cho ô chuồng.')
  }
  // PUT also writes the code and area. Check for changes since the manager opened the board.
  const query = new URLSearchParams({ areaId: stall.area.id })
  const areaStalls = await apiRequest(`/api/stalls?${query}`, { token })
  const current = areaStalls.find((item) => item.id === stall.id)
  if (!current || current.code !== stall.code || current.area.id !== stall.area.id
    || current.groomId !== stall.groomId || current.horse?.id !== stall.horse?.id) {
    const error = new Error(`Ô ${stall.code} đã thay đổi. Vui lòng kiểm tra lại trước khi phân công.`)
    error.status = 409
    throw error
  }
  return apiRequest(`/api/stalls/${encodeURIComponent(stall.id)}`, {
    token, method: 'PUT', body: { code: current.code, areaId: current.area.id, groomId },
  })
}

export async function listCheckedAdmissions({ token, signal }) {
  const query = new URLSearchParams({ status: 'SCHEDULED', size: 100 })
  query.append('status', 'WAITING_STALL')
  const checked = []
  let totalPages = 1
  for (let page = 0; page < totalPages; page += 1) {
    query.set('page', page)
    const result = await apiRequest(`/api/admissions?${query}`, { token, signal })
    // Summaries omit the exam and can omit the reason for waiting.
    const candidates = result.items.filter((item) => item.papersChecked && !item.horse.stallCode && item.horse.lifeStatus !== 'ACTIVE')
    for (let start = 0; start < candidates.length; start += 5) {
      const batch = candidates.slice(start, start + 5)
      checked.push(...await Promise.all(batch.map(({ id }) => getAdmission(id, { token, signal }))))
    }
    totalPages = result.totalPages
  }
  return checked
}

export function listStableAreas({ token, signal }) {
  return apiRequest('/api/stable-areas', { token, signal })
}

export function listStallAssignments({ token, signal, id }) {
  return apiRequest(`/api/horses/${encodeURIComponent(id)}/stall-assignments`, { token, signal })
}

export function assignHorseToStall({ token, id, stallId, reason }) {
  return apiRequest(`/api/horses/${encodeURIComponent(id)}/stall-assignments`, {
    token, method: 'POST', body: { stallId, reason },
  })
}

export function listManagerAdmissions({ token, signal, status, size = 3, page }) {
  const query = new URLSearchParams({ status, size })
  if (page != null) query.set('page', page)
  return apiRequest(`/api/admissions?${query}`, { token, signal })
}

// Lấy trạng thái theo trang để danh sách ngựa không phải gọi riêng từng hồ sơ.
export async function listOpenAdmissionsByHorse({ token, signal }) {
  const byHorse = new Map()
  let page = 0
  let totalPages = 1
  while (page < totalPages) {
    const result = await listManagerAdmissions({
      token, signal, status: 'SUBMITTED,WAITING_STALL,SCHEDULED', size: 100, page,
    })
    for (const dossier of result.items) {
      const id = dossier.horse.id
      if (!byHorse.has(id) || byHorse.get(id).id < dossier.id) byHorse.set(id, dossier)
    }
    totalPages = result.totalPages ?? 1
    page++
  }
  return byHorse
}

export function reviewHorse({ token, id, action, body }) {
  return apiRequest(`/api/horses/${id}/${action}`, { token, method: 'POST', body })
}
