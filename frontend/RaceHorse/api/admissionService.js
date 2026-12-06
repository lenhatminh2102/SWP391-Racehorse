import { apiRequest } from './apiClient.js'

function admissionPath(id) {
  return `/api/admissions/${encodeURIComponent(id)}`
}

export function getAdmissionExamQueue(page, options) {
  return apiRequest(`/api/admissions/exam-queue?page=${page}&size=20`, options)
}

export function getAdmission(id, options) {
  return apiRequest(admissionPath(id), options)
}

export function checkAdmissionPapers({ token, id, body }) {
  return apiRequest(`${admissionPath(id)}/papers-check`, { token, method: 'POST', body })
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
