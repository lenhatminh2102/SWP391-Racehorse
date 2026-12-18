import { apiRequest } from './apiClient.js'

export const horseBreeds = {
  THOROUGHBRED: 'Thoroughbred',
  ARABIAN: 'Arabian',
  ANGLO_ARAB: 'Anglo-Arab',
  QUARTER_HORSE: 'Quarter Horse',
  STANDARDBRED: 'Standardbred',
  APPALOOSA: 'Appaloosa',
  VIETNAMESE_LOCAL: 'Ngựa bản địa Việt Nam',
  CROSSBRED: 'Ngựa lai',
  OTHER: 'Khác',
}

export const horseSexes = { MALE: 'Ngựa đực', FEMALE: 'Ngựa cái', GELDING: 'Ngựa đực đã thiến' }

export const horseRegistrationStatuses = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Đã nộp',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
}

export const horseHealthStatuses = {
  ELIGIBLE: 'Đủ điều kiện',
  MONITORING: 'Cần theo dõi',
  INJURED: 'Chấn thương',
  QUARANTINE: 'Cách ly',
}

export const horseLifeStatuses = {
  PENDING_ADMISSION: 'Chờ nhập trại',
  NOT_ADMITTED: 'Chưa nhập trại',
  ACTIVE: 'Đang hoạt động',
  RETIRED: 'Đã nghỉ',
  SOLD: 'Đã bán',
  WITHDRAWN: 'Đã rút',
  DECEASED: 'Đã chết',
  EXTERNAL: 'Ngoài câu lạc bộ',
}

export const horseDocumentTypes = {
  REGISTRATION_PAPER: 'Giấy đăng ký',
  OWNERSHIP_PROOF: 'Giấy chứng nhận sở hữu',
  VACCINATION_BOOK: 'Sổ tiêm phòng',
  OTHER: 'Giấy tờ khác',
}

export function getHorse({ id, token, signal, cache }) {
  return apiRequest(`/api/horses/${id}`, { token, signal, cache })
}

export function getHorseMedicalHistory({ id, token, signal, page = 0, weightsOnly = false }) {
  return apiRequest(`/api/horses/${id}/medical-history?page=${page}&size=10&weightsOnly=${weightsOnly}`, { token, signal })
}

// Historical results remain visible after a horse leaves the club.
export async function listApprovedHorses({ token, signal }) {
  const horses = []
  let page = 0
  let totalPages = 1
  while (page < totalPages) {
    const query = new URLSearchParams({ registrationStatus: 'APPROVED', page, size: 100 })
    const result = await apiRequest('/api/horses?' + query, { token, signal })
    horses.push(...result.items)
    totalPages = result.totalPages
    page++
  }
  return horses
}

export function getHorseRaceHistory({ id, token, signal }) {
  return apiRequest(`/api/horses/${id}/race-history`, { token, signal })
}

export async function assignHorseStaff({ id, token, body }) {
  try {
    return await apiRequest(`/api/horses/${id}/responsible-staff`, { token, method: 'PUT', body })
  } catch (error) {
    const { trainerId, vetId } = body ?? {}
    if (error.status !== 500 || (trainerId == null && vetId == null)) throw error

    // The assignment can commit before the backend fails to build HorseResponse.
    const horse = await getHorse({ id, token, cache: 'no-store' }).catch(() => null)
    if (horse && (trainerId == null || horse.trainerId === trainerId)
      && (vetId == null || horse.vetId === vetId)) return horse
    throw error
  }
}

export function deleteHorse({ id, token }) {
  return apiRequest(`/api/horses/${id}`, { method: 'DELETE', token })
}

export function deleteHorsePhoto({ id, token }) {
  return apiRequest(`/api/horses/${id}/photo`, { method: 'DELETE', token })
}

export function listHorseDocuments({ id, token, signal }) {
  return apiRequest(`/api/horses/${id}/documents`, { token, signal })
}

export function getHorseReview({ id, token, signal }) {
  return apiRequest(`/api/horses/${id}/review`, { token, signal })
}

export function saveHorseDocument({ id, documentId, docType, file, token }) {
  const body = new FormData()
  body.set('file', file)
  const query = new URLSearchParams({ docType })
  const path = `/api/horses/${id}/documents${documentId == null ? '' : `/${documentId}`}`
  return apiRequest(`${path}?${query}`, {
    method: documentId == null ? 'POST' : 'PUT', body, token,
  })
}

export function deleteHorseDocument({ id, documentId, token }) {
  return apiRequest(`/api/horses/${id}/documents/${documentId}`, { method: 'DELETE', token })
}

export function getUploadLimits({ token, signal }) {
  return apiRequest('/api/upload-limits', { token, signal })
}

/** Các liều cho thuốc của một đơn: giờ uống, đã cho chưa, Groom nào cho. search = prescriptionId. */
export function getMedicationDoses({ id, search: prescriptionId, token, signal }) {
  return apiRequest(`/api/horses/${id}/medication-doses?prescriptionId=${encodeURIComponent(prescriptionId)}`, { token, signal })
}
