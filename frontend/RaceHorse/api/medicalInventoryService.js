import { apiRequest } from './apiClient.js'

export async function listMedicines({ token, signal }) {
  const [supplies, stocks] = await Promise.all([
    apiRequest('/api/supplies?category=MEDICINE', { token, signal }),
    apiRequest('/api/supplies/stocks', { token, signal }),
  ])
  return supplies.filter((supply) => supply.active).map((supply) => ({
    ...supply,
    quantity: stocks.filter((stock) => stock.supplyId === supply.id)
      .reduce((sum, stock) => sum + Number(stock.quantity), 0),
  }))
}

export function getHorseCosts({ id, search: month, token, signal }) {
  const query = new URLSearchParams({ month })
  return apiRequest(`/api/horses/${encodeURIComponent(id)}/costs?${query}`, { token, signal })
}
