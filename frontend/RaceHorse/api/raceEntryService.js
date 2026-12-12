import { apiRequest } from './apiClient.js'

export function listHorseRaceEntries({ id, token, signal, page = 0 }) {
  const query = new URLSearchParams({ horseId: id, page, size: 10 })
  return apiRequest(`/api/race-entries?${query}`, { token, signal })
}

export function getRaceEntry({ id, token, signal }) {
  return apiRequest(`/api/race-entries/${encodeURIComponent(id)}`, { token, signal })
}
