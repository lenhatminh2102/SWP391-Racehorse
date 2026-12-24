import { apiRequest } from './apiClient.js'

const path = '/api/settings/medical-care'

export function getMedicalSettings({ token, signal }) {
  return apiRequest(path, { token, signal })
}

export function saveMedicalSettings({ token, body }) {
  return apiRequest(path, { token, method: 'PUT', body })
}
