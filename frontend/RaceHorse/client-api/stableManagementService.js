import { listStaff } from './managerService.js'
import { saveOperation } from './operationsService.js'

export async function listActiveGrooms({ token, signal }) {
  const options = { token, signal, role: 'GROOM', active: true, size: 100 }
  const first = await listStaff({ ...options, page: 0 })
  const grooms = [...first.items]
  for (let page = 1; page < first.totalPages; page += 1) {
    const data = await listStaff({ ...options, page })
    grooms.push(...data.items)
  }
  return grooms
}

export function saveStall({ token, id, body }) {
  return id == null
    ? saveOperation(token, 'stalls', 'POST', body)
    : saveOperation(token, `stalls/${encodeURIComponent(id)}`, 'PUT', body)
}

export function saveStableArea({ token, id, body }) {
  return id == null
    ? saveOperation(token, 'stable-areas', 'POST', body)
    : saveOperation(token, `stable-areas/${encodeURIComponent(id)}`, 'PUT', body)
}
