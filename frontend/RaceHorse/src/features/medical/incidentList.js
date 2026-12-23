import { clinicalDateTime } from './medicalRules.js'

// The API can group urgent reports first, even across page boundaries.
export async function loadNewestIncidents(fetchPage, options) {
  const incidents = new Map()
  let pages = 1
  for (let page = 0; page < pages; page++) {
    const batch = await fetchPage({ ...options, page, size: 100 })
    pages = batch.totalPages
    for (const item of batch.items) incidents.set(item.id, item)
  }
  return [...incidents.values()].sort((a, b) =>
    (clinicalDateTime(b.reportedAt) || 0) - (clinicalDateTime(a.reportedAt) || 0) || b.id - a.id)
}
