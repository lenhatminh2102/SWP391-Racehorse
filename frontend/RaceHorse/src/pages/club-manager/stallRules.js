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

export function submittedReviewActions(dossier) {
  if (dossier?.status !== 'SUBMITTED') return []
  return dossier.dossierApproved
    ? ['schedule', 'wait', 'return', 'reject']
    : ['approve-dossier', 'return', 'reject']
}

export function canCheckOriginals(dossier, today = getOwnerToday()) {
  return dossier?.status === 'SCHEDULED' && !dossier.papersChecked && !dossier.exam
    && Boolean(dossier.arrivalDate && dossier.arrivalDate <= today && dossier.shiftType && dossier.assignedVetId)
}

export function rosterReviewStep(dossier, today = getOwnerToday()) {
  if (dossier?.status === 'SUBMITTED') {
    return dossier.dossierApproved
      ? { status: 'Chờ hẹn khám', button: 'Hẹn khám', icon: 'calendar', action: 'schedule' }
      : { status: 'Chờ duyệt hồ sơ', button: 'Duyệt hồ sơ', icon: 'clipboard', action: 'approve-dossier' }
  }
  if (dossier?.status === 'WAITING_STALL') {
    return { status: dossier.statusLabel, button: 'Xử lý hàng chờ', icon: 'clipboard' }
  }
  if (dossier?.status === 'SCHEDULED') {
    if (dossier.papersChecked) return { status: 'Đã duyệt giấy tờ', button: 'Xem tiến độ', icon: 'clipboard' }
    if (dossier.rescheduleRequest?.status === 'PENDING') {
      return { status: 'Chờ đổi lịch', button: 'Xử lý đổi lịch', icon: 'calendar' }
    }
    if (canCheckOriginals(dossier, today)) {
      return { status: 'Chờ đối chiếu bản gốc', button: 'Duyệt giấy tờ', icon: 'check', action: 'papers-check' }
    }
    return { status: dossier.assignedVetId ? 'Đã hẹn khám' : 'Chờ phân công bác sĩ', button: 'Xem lịch hẹn', icon: 'calendar' }
  }
  return { button: 'Xét hồ sơ', icon: 'clipboard' }
}

export function admissionProgressLabel(dossier) {
  if (dossier.status === 'SUBMITTED') return dossier.dossierApproved ? 'Đã duyệt hồ sơ · Chờ hẹn khám' : 'Chờ duyệt hồ sơ'
  if (dossier.status !== 'SCHEDULED') return dossier.statusLabel
  if (dossier.exam?.approvedForAdmission === true) return 'Đủ điều kiện nhập chuồng'
  if (dossier.exam?.approvedForAdmission === false) return 'Không đủ điều kiện nhập chuồng'
  if (dossier.exam) return 'Chờ bác sĩ kết luận'
  if (!dossier.assignedVetId && !dossier.assignedVetName) return 'Chờ phân công bác sĩ'
  return dossier.papersChecked ? 'Chờ bác sĩ khám' : 'Đã hẹn khám · Chờ đối chiếu giấy tờ gốc'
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
