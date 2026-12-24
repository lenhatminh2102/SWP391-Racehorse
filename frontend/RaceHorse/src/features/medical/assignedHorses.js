import { listMedicalHorses } from '../../../client-api/medicalRecordsService.js'
import { isAssignedVet } from './medicalRules.js'

// Filter every API page before computing the vet's own counts and pagination.
export async function loadAssignedHorses({ token, signal, id: vetId }) {
  const horses = []
  let pages = 1
  for (let page = 0; page < pages; page++) {
    const data = await listMedicalHorses({ token, signal, page, size: 100 })
    horses.push(...data.items.filter(horse => isAssignedVet(horse, vetId)))
    pages = data.totalPages
  }
  return horses
}

export function searchHorses(horses, search) {
  const term = search.trim().toLocaleLowerCase('vi')
  return horses.filter(horse => !term || [horse.name, horse.code].some(
    value => value?.toLocaleLowerCase('vi').includes(term),
  ))
}
