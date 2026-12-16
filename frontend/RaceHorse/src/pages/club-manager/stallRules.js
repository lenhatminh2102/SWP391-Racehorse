import { getOwnerToday } from '../horse-owner/horseDates.js'

export const stallStatuses = {
  AVAILABLE: 'Trống',
  RESERVED: 'Đã giữ chỗ',
  OCCUPIED: 'Có ngựa',
  MAINTENANCE: 'Bảo trì',
  CLOSED: 'Đóng',
  UNAVAILABLE: 'Chưa thể xếp',
}

export function groomLabel(stall) {
  return stall.groomId == null ? 'Chưa phân công' : stall.groomName || `Groom #${stall.groomId}`
}

export function filterStalls(stalls, { groomId = 'all', areaId = '', status = '', search = '' }) {
  const term = search.trim().toLocaleLowerCase('vi')
  return stalls.filter((stall) => (!areaId || String(stall.area.id) === areaId)
    && (!status || stall.status === status)
    && (groomId === 'all' || (groomId === 'unassigned' ? stall.groomId == null : stall.groomId === groomId))
    && [stall.code, stall.horse?.name, stall.horse?.code, stall.groomName]
      .some((value) => value?.toLocaleLowerCase('vi').includes(term)))
}

export function canAdmit(dossier, today = getOwnerToday()) {
  const eligibleStatus = dossier?.status === 'SCHEDULED'
    || (dossier?.status === 'WAITING_STALL' && dossier.queue?.reason === 'NO_STAFF')
  return eligibleStatus && dossier.papersChecked === true && dossier.exam?.approvedForAdmission === true
    && Boolean(dossier.arrivalDate && dossier.arrivalDate <= today)
    && dossier.horse?.lifeStatus !== 'ACTIVE' && !dossier.horse?.stallCode
}

export function stallChoices(stalls, dossier) {
  return stalls.filter((stall) => stall.active && !stall.horse && !stall.area.medicineStore
    && (stall.status === 'AVAILABLE'
      || (stall.status === 'RESERVED' && stall.id === dossier?.reservedStall?.id)))
}
