import { apiRequest } from './apiClient.js'
import { getHorseReview } from './horseService.js'

export function isEditableAdmission(admission) {
  return admission?.status === 'DRAFT' || admission?.status === 'RETURNED'
}

function admissionPath(id) {
  return `/api/admissions/${encodeURIComponent(id)}`
}

export function saveAdmission({ id, body, token }) {
  return apiRequest(id == null ? '/api/admissions' : admissionPath(id), {
    method: id == null ? 'POST' : 'PUT', body, token,
  })
}

export function uploadAdmissionDocument({ id, docType, file, token }) {
  const body = new FormData()
  body.set('file', file)
  const query = new URLSearchParams({ docType })
  return apiRequest(`${admissionPath(id)}/documents?${query}`, { method: 'POST', body, token })
}

export function deleteAdmissionDocument({ id, documentId, token }) {
  return apiRequest(`${admissionPath(id)}/documents/${encodeURIComponent(documentId)}`, { method: 'DELETE', token })
}

export function listWaitingAdmissions({ token, signal }) {
  return apiRequest('/api/admissions/waiting', { token, signal })
}

export function changeAdmission({ id, action, body, token }) {
  return apiRequest(`${admissionPath(id)}/${action}`, { token, method: 'POST', body })
}

export async function getOwnerHorseAdmission({ id, token, signal }) {
  const dossiers = await apiRequest('/api/admissions/my', { token, signal })
  const dossier = dossiers.find((entry) => entry.horse.id === id)
  return dossier ? getAdmission(dossier.id, { token, signal }) : undefined
}

export async function getManagerHorseAdmission({ id, token, signal }) {
  const scheduled = await getHorseReview({ id, token, signal })
  if (scheduled) return scheduled

  const query = new URLSearchParams([['status', 'SUBMITTED'], ['status', 'WAITING_STALL'], ['size', '100']])
  let latest
  let page = 0
  let totalPages
  do {
    query.set('page', page)
    const data = await apiRequest(`/api/admissions?${query}`, { token, signal })
    for (const entry of data.items) {
      if (entry.horse.id === id && (!latest || entry.id > latest.id)) latest = entry
    }
    totalPages = data.totalPages
    page += 1
  } while (page < totalPages)
  return latest ? getAdmission(latest.id, { token, signal }) : undefined
}

export function getAdmissionExamQueue(page, options) {
  return apiRequest(`/api/admissions/exam-queue?page=${page}&size=20`, options)
}

export function getAdmission(id, options) {
  return apiRequest(admissionPath(id), options)
}

export function checkAdmissionPapers({ token, id, body }) {
  return changeAdmission({ token, id, body, action: 'papers-check' })
}

export function recordAdmissionExam(id, body, token) {
  return apiRequest(`${admissionPath(id)}/exam`, { method: 'POST', body, token })
}

export function decideAdmissionExam(id, approvedForAdmission, token) {
  return apiRequest(`${admissionPath(id)}/exam-decision`, {
    method: 'POST', body: { approvedForAdmission }, token,
  })
}

export function downloadAdmissionDocument(id, documentId, token) {
  return apiRequest(`${admissionPath(id)}/documents/${encodeURIComponent(documentId)}/file`, {
    token, responseType: 'blob',
  })
}

export async function saveAdmissionDownload(admissionId, documentId, fileName, token) {
  const blob = await downloadAdmissionDocument(admissionId, documentId, token)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName || 'giay-to'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
