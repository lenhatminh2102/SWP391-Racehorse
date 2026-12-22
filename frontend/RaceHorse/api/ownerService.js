import { calculateHorseAge } from '../src/pages/horse-owner/horseDates.js'
import { getHorse, getHorseReview, listHorseDocuments } from './horseService.js'
import { changeAdmission, listOwnerAdmissions } from './admissionService.js'
import { getAccessToken } from './authService.js'
import { apiRequest } from './httpClient.js'
import { canAmendOwnerHorse, isAdmittedOwnerHorse, latestOwnerAdmissions, toSaveHorseRequest } from './horseForm.js'
import { hasRegistrationDocument, registrationDocumentRequired } from './ownerRegistrationDocuments.js'

export { toSaveHorseRequest } from './horseForm.js'

const breedLabels = {
  THOROUGHBRED: 'Thoroughbred',
  ARABIAN: 'Arabian',
  QUARTER_HORSE: 'Quarter Horse',
  ANGLO_ARAB: 'Anglo-Arab',
  STANDARDBRED: 'Standardbred',
  APPALOOSA: 'Appaloosa',
  VIETNAMESE_LOCAL: 'Ngựa nội',
  CROSSBRED: 'Ngựa lai',
  OTHER: 'Khác',
}

const healthLabels = {
  ELIGIBLE: { status: 'Sẵn sàng huấn luyện', tone: 'ready', note: 'Đủ điều kiện theo đánh giá sức khỏe hiện tại.' },
  MONITORING: { status: 'Cần theo dõi', tone: 'watch', note: 'Câu lạc bộ đang theo dõi tình trạng sức khỏe.' },
  INJURED: { status: 'Đang điều trị', tone: 'injured', note: 'Liên hệ câu lạc bộ để biết thêm thông tin điều trị.' },
  QUARANTINE: { status: 'Cách ly theo dõi', tone: 'injured', note: 'Ngựa đang được cách ly theo hướng dẫn chuyên môn.' },
}

function mapRegistrationStatus(horse) {
  if (horse.registrationStatus === 'DRAFT') return { status: 'Bản nháp', tone: 'pending' }
  if (horse.registrationStatus === 'SUBMITTED') return { status: 'Chờ câu lạc bộ duyệt', tone: 'pending' }
  if (horse.registrationStatus === 'REJECTED') return { status: 'Cần bổ sung hồ sơ', tone: 'pending' }
  return healthLabels[horse.healthStatus] || { status: 'Chưa cập nhật sức khỏe', tone: 'watch' }
}

export function mapOwnerHorse(horse) {
  const health = healthLabels[horse.healthStatus]
  const registration = mapRegistrationStatus(horse)
  const age = calculateHorseAge(horse.birthDate || '')
  return {
    apiId: horse.id,
    id: horse.code || `HR-${String(horse.id).padStart(4, '0')}`,
    name: horse.name,
    photo: horse.photoUrl || '',
    breed: breedLabels[horse.breed] || horse.breed || 'Chưa cập nhật',
    breedCode: horse.breed || 'OTHER',
    dateOfBirth: horse.birthDate || '',
    age: age === null ? 'Chưa cập nhật' : `${age} tuổi`,
    gender: horse.sex === 'MALE' ? 'Ngựa đực' : horse.sex === 'GELDING' ? 'Ngựa thiến' : 'Ngựa cái',
    sexCode: horse.sex || 'FEMALE',
    color: horse.color || '',
    height: null,
    weight: horse.weightKg === null || horse.weightKg === undefined ? null : Number(horse.weightKg),
    status: horse.registrationStatus === 'APPROVED' ? (health?.status || registration.status) : registration.status,
    tone: horse.registrationStatus === 'APPROVED' ? (health?.tone || registration.tone) : registration.tone,
    registrationStatus: horse.registrationStatus ?? null,
    healthStatus: horse.healthStatus || null,
    reviewReason: horse.reviewReason || '',
    microchipId: horse.microchipId ?? null,
    registrationNo: horse.registrationNo ?? null,
    sireId: horse.sireId ?? null,
    damId: horse.damId ?? null,
    ownerId: horse.ownerId ?? null,
    ownerName: horse.ownerName ?? null,
    stallId: horse.stallId ?? null,
    stallCode: horse.stallCode ?? null,
    stableAreaName: horse.stableAreaName ?? null,
    servicePackage: horse.servicePackage,
    trainingLocked: horse.trainingLocked ?? null,
    lifeStatus: horse.lifeStatus,
    change: horse.createdAt ? new Intl.DateTimeFormat('vi-VN').format(new Date(horse.createdAt)) : 'Đã đồng bộ từ BE',
    note: horse.reviewReason || horse.declaredMedicalHistory || health?.note || 'Thông tin được đồng bộ từ hồ sơ câu lạc bộ.',
  }
}

export async function listOwnerHorses({ token = getAccessToken(), signal, registrationStatus } = {}) {
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')

  const all = []
  let page = 0
  let totalPages = 1
  while (page < totalPages && page < 100) {
    const query = new URLSearchParams({ page: String(page), size: '50' })
    if (registrationStatus) query.set('registrationStatus', registrationStatus)
    const response = await apiRequest(`/api/horses?${query}`, { token, signal })
    const items = Array.isArray(response) ? response : response?.items || []
    all.push(...items)
    totalPages = Number.isFinite(response?.totalPages) ? response.totalPages : 1
    page += 1
  }
  return all.map(mapOwnerHorse)
}

export async function listOwnerClubHorses({ token, signal }) {
  const [horses, dossiers] = await Promise.all([
    listOwnerHorses({ token, signal }),
    listOwnerAdmissions({ token, signal }),
  ])
  const latest = latestOwnerAdmissions(dossiers)
  return horses.filter((horse) => isAdmittedOwnerHorse(horse, latest.get(horse.apiId)))
}

export async function getOwnerProfile() {
  const token = getAccessToken()
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
  return apiRequest('/api/owner/profile', { token })
}

export async function updateOwnerProfile(profile) {
  const token = getAccessToken()
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
  return apiRequest('/api/owner/profile', { method: 'PUT', token, body: profile })
}

export async function createOwnerHorse(form) {
  const token = getAccessToken()
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
  const response = await apiRequest('/api/horses', { method: 'POST', token, body: toSaveHorseRequest(form) })
  return response
}

export async function updateOwnerHorse(id, form) {
  const token = getAccessToken()
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
  return apiRequest(`/api/horses/${id}`, { method: 'PUT', token, body: toSaveHorseRequest(form) })
}

export async function uploadOwnerHorsePhoto(id, file) {
  const token = getAccessToken()
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
  const body = new FormData()
  body.append('file', file)
  return apiRequest(`/api/horses/${id}/photo`, { method: 'PUT', token, body })
}

export async function getEditableOwnerHorse(id, token, user) {
  const [horse, admission] = await Promise.all([getHorse({ id, token }), getHorseReview({ id, token })])
  if (!canAmendOwnerHorse(horse, user, admission)) throw new Error('Chỉ có thể sửa hồ sơ bản nháp, bị trả lại hoặc bị từ chối.')
  return { horse, admission }
}

export async function submitOwnerHorse(id, admissionId, version) {
  const token = getAccessToken()
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
  const documents = await listHorseDocuments({ id, token })
  if (!hasRegistrationDocument(documents, admissionId)) throw new Error(registrationDocumentRequired)
  if (!version) throw new Error('Cần xác nhận cam kết trước khi nộp.')
  const body = { confirmed: true, version }
  if (admissionId != null) return changeAdmission({ id: admissionId, token, action: 'submit', body })
  const profile = await getOwnerProfile()
  if (!profile.complete) throw new Error('Bổ sung địa chỉ và CCCD hoặc mã số thuế trong hồ sơ chủ ngựa trước khi nộp.')
  return apiRequest(`/api/horses/${id}/submit`, { method: 'POST', token, body })
}

