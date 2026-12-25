import { apiRequest } from './apiClient.js'

const templatesPath = '/api/training-templates'
const plansPath = '/api/training-plans'
const sessionsPath = '/api/training-sessions'
const cancelRequestsPath = '/api/training-session-cancel-requests'
const alertsPath = '/api/threshold-alerts'

function readList(path, filters, options) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value != null && value !== '') query.set(key, value)
  }
  return apiRequest(query.size ? `${path}?${query}` : path, options)
}

export function getTrainingRules({ token, signal }) {
  return apiRequest('/api/training/rules', { token, signal })
}

export function previewTrainingAssignee({ token, signal, id, search }) {
  return readList(sessionsPath + '/assignee-preview', { horseId: id, date: search }, { token, signal })
}

export function listTrainingPlans({ token, signal, horseId, trainerId, phase, status, page, size }) {
  return readList(plansPath, { horseId, trainerId, phase, status, page, size }, { token, signal })
}

export function getTrainingPlan({ id, token, signal }) {
  return apiRequest(`${plansPath}/${encodeURIComponent(id)}`, { token, signal })
}

export function createTrainingPlan({ token, signal, body }) {
  return apiRequest(plansPath, { method: 'POST', token, signal, body })
}

export function updateTrainingPlan({ id, token, signal, body }) {
  return apiRequest(`${plansPath}/${encodeURIComponent(id)}`, { method: 'PUT', token, signal, body })
}

export function closeTrainingPlan({ id, token, signal }) {
  return apiRequest(`${plansPath}/${encodeURIComponent(id)}/close`, { method: 'PUT', token, signal })
}

export function listTrainingTemplates({ token, signal, servicePackage }) {
  return readList(templatesPath, { servicePackage }, { token, signal })
}

export function createTrainingTemplate({ token, signal, body }) {
  return apiRequest(templatesPath, { method: 'POST', token, signal, body })
}

export function updateTrainingTemplate({ id, token, signal, body }) {
  return apiRequest(`${templatesPath}/${encodeURIComponent(id)}`, { method: 'PUT', token, signal, body })
}

export function listUncoveredHorses({ token, signal }) {
  return apiRequest(`${plansPath}/uncovered-horses`, { token, signal })
}

export function listTrainingSessions({ token, signal, date }) {
  return readList(sessionsPath, { date }, { token, signal })
}

export function listPendingTrainingVitals({ token, signal }) {
  return apiRequest(`${sessionsPath}/pending-vitals`, { token, signal })
}

export function listClubTrainingHorses({ token, signal, search, page, size }) {
  return readList('/api/horses', { status: 'ACTIVE', registrationStatus: 'APPROVED', search, page, size }, { token, signal })
}

export async function listAllClubTrainingHorses({ token, signal }) {
  const options = { token, signal, size: 100 }
  const first = await listClubTrainingHorses({ ...options, page: 0 })
  const horses = [...first.items]
  for (let page = 1; page < first.totalPages; page += 1) {
    const result = await listClubTrainingHorses({ ...options, page })
    horses.push(...result.items)
  }
  return horses
}

export function listOwnerTrainingSessions({ token, signal, id, page = 0, size = 20 }) {
  return readList('/api/owner/horses/' + encodeURIComponent(id) + '/training-sessions', { page, size }, { token, signal })
}

export function getTrainingSession({ id, token, signal }) {
  return apiRequest(`${sessionsPath}/${encodeURIComponent(id)}`, { token, signal })
}

export function createTrainingSession({ planId, token, signal, body }) {
  return apiRequest(`${plansPath}/${encodeURIComponent(planId)}/sessions`, { method: 'POST', token, signal, body })
}

export function updateTrainingSession({ id, token, signal, body }) {
  return apiRequest(`${sessionsPath}/${encodeURIComponent(id)}`, { method: 'PUT', token, signal, body })
}

export function listTrainingCancelRequests({ token, signal, search }) {
  return readList(cancelRequestsPath, { status: search }, { token, signal })
}

export function requestTrainingCancellation({ id, token, signal, body }) {
  return apiRequest(`${sessionsPath}/${encodeURIComponent(id)}/cancel-requests`, { method: 'POST', token, signal, body })
}

export function approveTrainingCancellation({ id, token, signal, body }) {
  return apiRequest(`${cancelRequestsPath}/${encodeURIComponent(id)}/approve`, { method: 'POST', token, signal, body })
}

export function rejectTrainingCancellation({ id, token, signal, body }) {
  return apiRequest(`${cancelRequestsPath}/${encodeURIComponent(id)}/reject`, { method: 'POST', token, signal, body })
}

export function startTrainingSession({ id, token, signal }) {
  return apiRequest(`${sessionsPath}/${encodeURIComponent(id)}/start`, { method: 'POST', token, signal })
}

export function completeTrainingSession({ id, token, signal, body }) {
  return apiRequest(`${sessionsPath}/${encodeURIComponent(id)}/complete`, { method: 'POST', token, signal, body })
}

export function startSimulationRun({ id, token, signal }) {
  return apiRequest(`${sessionsPath}/${encodeURIComponent(id)}/simulation/runs`, { method: 'POST', token, signal })
}

export function saveSimulationBatch({ id, token, signal, body }) {
  return apiRequest(`${sessionsPath}/${encodeURIComponent(id)}/simulation`, { method: 'PUT', token, signal, body })
}

export function getTrainingSimulation({ id, token, signal, runId }) {
  return readList(`${sessionsPath}/${encodeURIComponent(id)}/simulation`, { runId }, { token, signal })
}

export function listHorseSimulations({ id, token, signal, from, to, page, size }) {
  return readList(`/api/horses/${encodeURIComponent(id)}/training-simulations`, { from, to, page, size }, { token, signal })
}

export function evaluateTrainingSession({ id, token, signal, body }) {
  return apiRequest(`${sessionsPath}/${encodeURIComponent(id)}/evaluate`, { method: 'POST', token, signal, body })
}

export function cancelTrainingSession({ id, token, signal, body }) {
  return apiRequest(`${sessionsPath}/${encodeURIComponent(id)}/cancel`, { method: 'POST', token, signal, body })
}

export function recordTrainingVitals({ sessionId, token, signal, body }) {
  return apiRequest(`${sessionsPath}/${encodeURIComponent(sessionId)}/vital-signs`, { method: 'POST', token, signal, body })
}

export function listThresholdAlerts({ token, signal, horseId, handled, page, size }) {
  return readList(alertsPath, { horseId, handled, page, size }, { token, signal })
}

export function handleThresholdAlert({ id, token, signal }) {
  return apiRequest(`${alertsPath}/${encodeURIComponent(id)}/handle`, { method: 'PUT', token, signal })
}

export function getTrainingDashboard({ token, signal }) {
  return apiRequest('/api/training/dashboard', { token, signal })
}

export function getHorseFitness({ id, token, signal }) {
  return apiRequest(`/api/horses/${encodeURIComponent(id)}/fitness`, { token, signal })
}

/** Báo cáo tuần của ngựa; `search` là một ngày bất kỳ trong tuần (yyyy-MM-dd), bỏ trống là tuần này. */
export function getWeeklyReport({ token, signal, id, search }) {
  const query = search ? '?' + new URLSearchParams({ weekOf: search }) : ''
  return apiRequest('/api/horses/' + encodeURIComponent(id) + '/weekly-report' + query, { token, signal })
}

function deleteResource(path) {
  return ({ token, signal, id }) => apiRequest(path + '/' + encodeURIComponent(id), { method: 'DELETE', token, signal })
}

export const deleteTrainingTemplate = deleteResource(templatesPath)
export const deleteTrainingPlan = deleteResource(plansPath)
export const deleteTrainingSession = deleteResource(sessionsPath)
export const deleteThresholdAlert = deleteResource(alertsPath)
export const deleteDietPlan = deleteResource('/api/diet-plans')

export function listAlertReadings({ token, signal, id }) {
  return readList(alertsPath + '/readings', { horseId: id }, { token, signal })
}

export function createThresholdAlert({ token, signal, body }) {
  return apiRequest(alertsPath, { method: 'POST', token, signal, body })
}

export function updateThresholdAlert({ token, signal, id, body }) {
  return apiRequest(alertsPath + '/' + encodeURIComponent(id), { method: 'PUT', token, signal, body })
}
