export const medicalPaths = {
  dashboard: '/medical',
  health: '/medical/health',
  care: '/medical/care',
  prescriptions: '/medical/prescriptions',
  locks: '/medical/training-locks',
}

const workspacePaths = {
  CLUB_MANAGER: '/manager/dashboard',
  HORSE_OWNER: '/owner/dashboard',
  VETERINARIAN: medicalPaths.dashboard,
}

const medicalPages = new Map(Object.entries(medicalPaths).map(([page, path]) => [path, page]))

export function getWorkspacePath(role) {
  return Object.hasOwn(workspacePaths, role) ? workspacePaths[role] : null
}

export function getMedicalPage(path) {
  return medicalPages.get(path)
}

export function getMedicalHorseId(path) {
  return /^\/medical\/horses\/(RH-\d+)$/.exec(path)?.[1]
}

export function getLoginDestination(role, requested) {
  if (role === 'VETERINARIAN' && requested) {
    const path = requested.split('?')[0].replace(/\/$/, '')
    if (getMedicalPage(path) || getMedicalHorseId(path)) return requested
  }

  return getWorkspacePath(role)
}
