import { apiRequest } from './apiClient.js'

const treatmentQueuePath = '/api/treatment/queue'

export function getMonitoringPlan({ id, token, signal }) {
  return apiRequest(`/api/horses/${encodeURIComponent(id)}/monitoring-plan`, { token, signal })
}

export function getCheckWeek({ id, token, signal, search: weekOf }) {
  return apiRequest(`/api/horses/${encodeURIComponent(id)}/injury-checks?${new URLSearchParams({ weekOf })}`, { token, signal })
}

export function saveCheckTemplate({ id, token, body }) {
  return apiRequest(`/api/horses/${encodeURIComponent(id)}/injury-checks/plans`, { token, method: 'POST', body })
}

export function saveInjuryCheck({ id, token, body, planId, checkDate, shift, supplemental = false, clearance = false }) {
  const query = new URLSearchParams()
  if (planId) query.set('planId', planId)
  if (checkDate) query.set('checkDate', checkDate)
  if (shift) query.set('shift', shift)
  const path = `/api/horses/${encodeURIComponent(id)}/injury-checks` + (clearance ? '/clearance' : supplemental ? '/supplements' : '')
  return apiRequest(query.size ? path + '?' + query : path, { token, method: 'POST', body })
}

export function listMedicalHorses({ token, signal, id: healthStatus, search, page = 0, size = 10 }) {
  const query = new URLSearchParams({ status: 'ACTIVE', page, size })
  if (healthStatus) query.set('healthStatus', healthStatus)
  if (search) query.set('search', search)
  return apiRequest(`/api/horses?${query}`, { token, signal })
}

export async function listTreatmentQueue({ token, signal }) {
  // The queue is also the source of truth for whether a horse has an open follow-up.
  const first = await apiRequest(`${treatmentQueuePath}?page=0&size=100`, { token, signal })
  const items = [...first.items]
  for (let page = 1; page < first.totalPages; page += 1) {
    const batch = await apiRequest(`${treatmentQueuePath}?page=${page}&size=100`, { token, signal })
    items.push(...batch.items)
  }
  return items
}

export function getRoutineExamSchedule({ token, signal }) {
  return apiRequest('/api/routine-exams/schedule', { token, signal })
}

export function getRoutineReminders({ token, signal }) {
  return apiRequest('/api/routine-exams/reminders', { token, signal })
}

function listExams(path, { id, token, signal, page = 0, size = 5 }) {
  return apiRequest(`/api/horses/${encodeURIComponent(id)}/${path}?page=${page}&size=${size}`, { token, signal })
}

export function listRoutineExams(options) {
  return listExams('routine-exams', options)
}

export function listTreatmentExams(options) {
  return listExams('treatment-exams', options)
}

function recordExam(path, { id, token, body }) {
  return apiRequest(`/api/horses/${encodeURIComponent(id)}/${path}`, { method: 'POST', token, body })
}

export function recordRoutineExam(options) {
  return recordExam('routine-exams', options)
}

export function recordTreatmentExam(options) {
  return recordExam('treatment-exams', options)
}

export function listInjuryLocations({ token, signal }) {
  return apiRequest('/api/treatment/injury-locations', { token, signal })
}

export function getHealthMap({ token, signal }) {
  return apiRequest('/api/treatment/health-map', { token, signal })
}

export function updateMedicalRecord({ id, token, body }) {
  return apiRequest(`/api/medical-records/${encodeURIComponent(id)}`, { token, body, method: 'PATCH' })
}

export function addMedicalNote({ id, token, body }) {
  return apiRequest(`/api/medical-records/${encodeURIComponent(id)}/notes`, { token, body, method: 'POST' })
}
