import { apiRequest } from './apiClient.js'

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

export function listOwnerAdmissions({ token, signal }) {
  return apiRequest('/api/admissions/my', { token, signal })
}

export const admissionShiftLabels = {
  MORNING: 'Sáng (08:00–12:00)',
  AFTERNOON: 'Chiều (13:00–17:00)',
}

export function listVetShifts({ id: weekOf, token, signal }) {
  return apiRequest(`/api/vet-shifts?${new URLSearchParams({ weekOf })}`, { token, signal })
}

export function assignAdmissionVet({ id, token, body }) {
  return apiRequest(`${admissionPath(id)}/assigned-vet`, { token, method: 'PUT', body })
}

export async function listAdmissionExamQueue({ token, signal }) {
  // The API orders by appointment date. Gather all pages before sorting by last update.
  const entries = new Map()
  let page = 0
  let totalPages
  do {
    const batch = await apiRequest(`/api/admissions/exam-queue?page=${page}&size=100`, { token, signal })
    for (const entry of batch.items) entries.set(entry.id, entry)
    totalPages = batch.totalPages
    page++
  } while (page < totalPages)

  return [...entries.values()].sort((a, b) =>
    (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '') || b.id - a.id)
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

export function downloadAdmissionDocument(id, documentId, token, signal) {
  return apiRequest(`${admissionPath(id)}/documents/${encodeURIComponent(documentId)}/file`, {
    token, signal, responseType: 'blob',
  })
}

export function saveDocumentDownload(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName || 'giay-to'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
