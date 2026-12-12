import { getOwnerToday } from '../horse-owner/horseDates.js'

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
