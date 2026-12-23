import { readMedicalId } from '../../routes/workspaceRoutes.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { readOperations } from '../../../client-api/operationsService.js'
import { listApprovedHorses } from '../../../client-api/horseService.js'
import { listAllClubTrainingHorses } from '../../../client-api/trainingService.js'

export function linkedId(key) {
  return readMedicalId(new URLSearchParams(window.location.search).get(key))
}

export function useResource(token, path) {
  return useApiQuery(readOperations, token, { id: path, enabled: Boolean(path) })
}

export function useApprovedHorses(token, enabled = true) {
  return useApiQuery(listApprovedHorses, token, { enabled })
}

export function useHorses(token, enabled = true) {
  return useApiQuery(listAllClubTrainingHorses, token, { enabled })
}

export const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
export function dateLabel(value) {
  if (!value) return '—'
  return value.slice(0, 10).split('-').reverse().join('/') + (value.length > 10 ? ' · ' + value.slice(11, 16) : '')
}
