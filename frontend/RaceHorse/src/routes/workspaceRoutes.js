export const medicalPaths = {
  dashboard: '/medical',
  admissions: '/medical/admissions',
  training: '/medical/training',
  profile: '/medical/profile',
  health: '/medical/health',
  care: '/medical/care',
  prescriptions: '/medical/prescriptions',
  locks: '/medical/training-locks',
}

export const ownerClubHorsesPath = '/owner/club-horses'

const workspacePaths = {
  CLUB_MANAGER: '/manager/dashboard',
  HORSE_OWNER: '/owner/dashboard',
  VETERINARIAN: medicalPaths.dashboard,
  HEAD_TRAINER: '/training',
  GROOM: '/groom/profile',
}

const staffProfilePaths = {
  CLUB_MANAGER: '/manager/profile',
  VETERINARIAN: medicalPaths.profile,
  HEAD_TRAINER: '/training/profile',
  GROOM: workspacePaths.GROOM,
}

export function getStaffProfilePath(role) {
  return Object.hasOwn(staffProfilePaths, role) ? staffProfilePaths[role] : null
}

export function getStaffProfileRole(path) {
  return Object.keys(staffProfilePaths).find((role) => staffProfilePaths[role] === path) ?? null
}

const trainingRoles = new Map([
  ['/training', 'HEAD_TRAINER'],
  ['/owner/training', 'HORSE_OWNER'],
  ['/manager/training', 'CLUB_MANAGER'],
])

export function getTrainingRole(path) {
  return trainingRoles.get(path) ?? null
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

const admissionPaths = {
  CLUB_MANAGER: '/manager/admissions',
  HORSE_OWNER: '/owner/dossiers',
  VETERINARIAN: '/vet/admission-exams',
}

export function getAdmissionRoute(path) {
  if (typeof path !== 'string') return null
  const separator = path.lastIndexOf('/')
  const prefix = path.slice(0, separator)
  const value = path.slice(separator + 1)
  if (!/^[1-9]\d*$/.test(value)) return null
  const id = Number(value)
  const role = Object.keys(admissionPaths).find((key) => admissionPaths[key] === prefix)
  return role && Number.isSafeInteger(id) ? { role, id } : null
}

export function getLoginDestination(role, requested) {
  if (requested) {
    const path = requested.split('?')[0].replace(/\/$/, '')
    if (role && getAdmissionRoute(path)?.role === role) return requested
    if (role && getTrainingRole(path) === role) return requested
    if (role && getStaffProfileRole(path) === role) return requested
    if (role === 'VETERINARIAN' && (getMedicalPage(path) || getMedicalHorseId(path))) return requested
    if (role === 'HORSE_OWNER' && (path === ownerClubHorsesPath || /^\/owner(?:\/(dashboard|horses|health|profile))?$/.test(path))) return requested
    if (role === 'CLUB_MANAGER' && /^\/manager(?:\/(dashboard|horses|staff|vet-shifts|inventory|training|finance|audit|access))?$/.test(path)) return requested
  }

  return getWorkspacePath(role)
}
