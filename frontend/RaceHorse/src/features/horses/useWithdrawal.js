import { apiRequest } from '../../../client-api/httpClient.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'

function pendingRequests({ token, id, page, signal }) {
  const params = new URLSearchParams({ status: 'PENDING', page, size: 20 })
  if (id != null) params.set('horseId', id)
  return apiRequest('/api/horse-withdrawal-requests?' + params, { token, signal })
}

export function useWithdrawal(token, id, page = 0, enabled = true) {
  return useApiQuery(pendingRequests, token, { id, page, enabled, showPageLoading: false })
}
