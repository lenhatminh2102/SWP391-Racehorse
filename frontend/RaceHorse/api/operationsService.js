import { apiRequest } from './apiClient.js'

export function readOperations({ id: path, token, signal }) {
  return apiRequest('/api/' + path, { token, signal })
}

export function saveOperation(token, path, method, body) {
  return apiRequest('/api/' + path, { token, method, body })
}
