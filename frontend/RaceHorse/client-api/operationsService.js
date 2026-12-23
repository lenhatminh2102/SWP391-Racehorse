import { apiRequest } from './apiClient.js'
import { getHorseCosts } from './medicalInventoryService.js'

export async function getMonthlyCosts({ id: horseIds, search, token, signal }) {
  // The API accepts one horse per request. Limit concurrent reads for large clubs.
  const reports = []
  const batchSize = 5
  for (let i = 0; i < horseIds.length; i += batchSize) {
    const batch = horseIds.slice(i, i + batchSize)
    reports.push(...await Promise.all(batch.map(id => getHorseCosts({ id, search, token, signal }))))
  }
  return {
    horseName: reports.length === 1 ? reports[0].horseName : undefined,
    total: reports.reduce((sum, report) => sum + Number(report.total), 0),
    entries: reports.flatMap(report => report.entries.map(entry => ({ ...entry, horseName: report.horseName })))
      .sort((a, b) => a.costDate.localeCompare(b.costDate) || a.id - b.id),
  }
}

export function readOperations({ id: path, token, signal }) {
  return apiRequest('/api/' + path, { token, signal })
}

/** Every care task of a horse in a date range. A month can span several pages of the care log. */
export async function readCareLog({ id: path, token, signal }) {
  const items = []
  for (let page = 0, total = 1; page < total; page++) {
    const data = await readOperations({ id: path + '&size=100&page=' + page, token, signal })
    items.push(...data.items)
    total = data.totalPages
  }
  return items
}

export function saveOperation(token, path, method, body) {
  return apiRequest('/api/' + path, { token, method, body })
}
