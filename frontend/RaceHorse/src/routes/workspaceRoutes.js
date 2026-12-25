export const medicalPaths = {
  dashboard: '/medical',
  incidents: '/medical/incidents',
  admissions: '/medical/admissions',
  training: '/medical/training',
  profile: '/medical/profile',
  health: '/medical/health',
  care: '/medical/care',
  prescriptions: '/medical/prescriptions',
  locks: '/medical/training-locks',
}

export function readMedicalId(value) {
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)) ? value : null
}

export const groomHorsesPath = '/groom/horses'

export function groomIncidentReportPath(horseId) {
  return '/groom/incidents?' + new URLSearchParams({ reportHorse: horseId })
}

export function getMedicalNotificationPath(link, role, unreadId) {
  if (typeof link !== 'string') return null
  const prefix = rolePrefixes[role]
  const groomHorse = readMedicalId(/^\/groom\/horses\/(\d+)$/.exec(link)?.[1])
  if (groomHorse && role === 'GROOM') return groomHorsesPath + '?horseId=' + groomHorse
  if (link === '/groom/care-tasks' && role === 'GROOM') return prefix + '/daily'
  if (role === 'CLUB_MANAGER' && /^\/manager\/care-tasks(\?(overdue=true|status=MISSED))?$/.test(link)) {
    return link.replace('care-tasks', 'daily')
  }
  if (role === 'HEAD_TRAINER' && /^\/training\/(diet-plans|care\?horse=[1-9]\d*)$/.test(link)) return link
  const diet = readMedicalId(/^\/diet-plans\/(\d+)$/.exec(link)?.[1])
  if (diet && role === 'HEAD_TRAINER') return prefix + '/diet-plans?diet=' + diet
  if (diet && ['VETERINARIAN', 'CLUB_MANAGER'].includes(role)) return prefix + '/daily?diet=' + diet
  const horseDiet = readMedicalId(/^\/horses\/(\d+)\/diet$/.exec(link)?.[1])
  if (horseDiet && role === 'GROOM') return prefix + '/daily?dietHorse=' + horseDiet
  if (operationRoles.inventory.includes(role)) {
    if (link === '/supply-requests') return prefix + '/inventory?tab=requests'
    if (link === '/supplies/stocks') return prefix + '/inventory'
    const count = readMedicalId(/^\/stock-counts\/(\d+)$/.exec(link)?.[1])
    if (count && role === 'CLUB_MANAGER') return prefix + '/inventory?count=' + count
  }
  const race = readMedicalId(/^\/races\/(\d+)$/.exec(link)?.[1])
  if (race && operationRoles.races.includes(role)) return prefix + '/races?race=' + race
  const incident = /^\/(vet|groom|manager|training)\/incidents\/(\d+)$/.exec(link)
  const notification = readMedicalId(unreadId) ? '&notificationId=' + unreadId : ''
  const incidentId = readMedicalId(incident?.[2])
  if (incidentId && role === 'HEAD_TRAINER' && incident[1] === 'training') return '/training/incidents?incidentId=' + incidentId + notification
  if (incidentId && role === 'GROOM' && incident[1] === 'groom') return '/groom/incidents?incidentId=' + incidentId + notification
  if (incidentId && role === 'VETERINARIAN' && incident[1] === 'vet') return medicalPaths.incidents + '?incidentId=' + incidentId + notification
  if (incidentId && role === 'CLUB_MANAGER' && incident[1] === 'manager') return '/manager/incidents?incidentId=' + incidentId + notification
  const ownerHorse = readMedicalId(/^\/horses\/(\d+)$/.exec(link)?.[1])
  if (ownerHorse && role === 'HORSE_OWNER') return '/owner/health?horseId=' + ownerHorse
  // Low intake alert: open the horse's diet and care log.
  if (ownerHorse && role === 'VETERINARIAN') return prefix + '/daily?horse=' + ownerHorse
  const raceEntry = readMedicalId(/^\/race-entries\/(\d+)$/.exec(link)?.[1])
  if (raceEntry && ['HORSE_OWNER', 'HEAD_TRAINER', 'CLUB_MANAGER'].includes(role)) return '/race-entries/' + raceEntry
  if (/^\/(owner|manager)\/package-fees$/.test(link) && operationRole(link) === role) return link
  if (link === '/manager/groom-leaves' && role === 'CLUB_MANAGER') return link
  if (link === '/groom/leaves' && role === 'GROOM') return '/groom/groom-leaves'
  if (role !== 'VETERINARIAN') return null
  const careId = readMedicalId(/^\/vet\/preventive-care\/([1-9]\d*)$/.exec(link)?.[1])
  if (careId) return medicalPaths.care + '?careId=' + careId

  const legacyPrefix = '/horse-workflow.html?'
  if (!link.startsWith(legacyPrefix)) return null
  const query = new URLSearchParams(link.slice(legacyPrefix.length))
  const routineDate = query.get('routineDate')
  const areaId = readMedicalId(query.get('areaId'))
  if (!/^\d{4}-\d{2}-\d{2}$/.test(routineDate) || !areaId) return null
  return medicalPaths.health + '?' + new URLSearchParams({ routineDate, areaId }) + notification
}

export const ownerClubHorsesPath = '/owner/club-horses'
export const groomTrainingPath = '/groom/training'

const rolePrefixes = {
  CLUB_MANAGER: '/manager', HEAD_TRAINER: '/training', VETERINARIAN: '/medical',
  HORSE_OWNER: '/owner', GROOM: '/groom',
}

const operationRoles = {
  'diet-plans': ['HEAD_TRAINER'],
  daily: ['GROOM', 'VETERINARIAN', 'CLUB_MANAGER'],
  care: ['HEAD_TRAINER', 'HORSE_OWNER'],
  races: ['HEAD_TRAINER', 'CLUB_MANAGER', 'HORSE_OWNER', 'VETERINARIAN'],
  inventory: ['CLUB_MANAGER', 'GROOM', 'VETERINARIAN'],
  finance: ['CLUB_MANAGER', 'HORSE_OWNER'],
  'package-fees': ['CLUB_MANAGER', 'HORSE_OWNER'],
  routine: ['CLUB_MANAGER'],
  'groom-leaves': ['CLUB_MANAGER', 'GROOM'],
}

export function operationRole(path) {
  const page = path.split('/').at(-1)
  if (!Object.hasOwn(operationRoles, page)) return null
  return operationRoles[page].find(role => path === rolePrefixes[role] + '/' + page) ?? null
}

const workspacePaths = {
  CLUB_MANAGER: '/manager/dashboard',
  HORSE_OWNER: '/owner/dashboard',
  VETERINARIAN: medicalPaths.dashboard,
  HEAD_TRAINER: '/training',
  GROOM: '/groom/incidents',
}

const staffProfilePaths = {
  CLUB_MANAGER: '/manager/profile',
  VETERINARIAN: medicalPaths.profile,
  HEAD_TRAINER: '/training/profile',
  GROOM: '/groom/profile',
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
  [groomTrainingPath, 'GROOM'],
])

export function ownerTrainingSessionId(path) {
  const id = /^\/owner\/training-sessions\/([1-9]\d*)$/.exec(path)?.[1]
  return Number.isSafeInteger(Number(id)) ? id : null
}

export function getTrainingRole(path) {
  if (ownerTrainingSessionId(path)) return 'HORSE_OWNER'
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
  if (role && requested === '/#bang-gia') return requested
  if (requested) {
    const path = requested.split('?')[0].replace(/\/$/, '')
    if (role && operationRole(path) === role) return requested
    if (role === 'CLUB_MANAGER' && path === '/manager/settings/medical-care') return requested
    if (role && getAdmissionRoute(path)?.role === role) return requested
    if (role && getTrainingRole(path) === role) return requested
    if (role && getMedicalSupportRole(path) === role) return requested
    if (getRaceEntryId(path) && ['HORSE_OWNER', 'HEAD_TRAINER', 'CLUB_MANAGER'].includes(role)) return requested
    if (role && getStaffProfileRole(path) === role) return requested
    if (role === 'GROOM' && path === groomHorsesPath) return requested
    if (role === 'VETERINARIAN' && (getMedicalPage(path) || getMedicalHorseId(path))) return requested
    if (role === 'HORSE_OWNER' && (path === ownerClubHorsesPath || /^\/owner(?:\/(dashboard|horses|health|profile))?$/.test(path))) return requested
    if (role === 'CLUB_MANAGER' && /^\/manager(?:\/(dashboard|horses|commitment|stalls|staff|vet-shifts|inventory|training|finance|audit|access))?$/.test(path)) return requested
  }

  return getWorkspacePath(role)
}

const medicalSupportRoles = {
  '/medical/schedule': 'VETERINARIAN',
  '/vet/schedule': 'VETERINARIAN',
  '/groom/schedule': 'GROOM',
  '/groom/incidents': 'GROOM',
  '/training/incidents': 'HEAD_TRAINER',
  '/training/health': 'HEAD_TRAINER',
  '/manager/incidents': 'CLUB_MANAGER',
  '/manager/health': 'CLUB_MANAGER',
}

export function getMedicalSupportRole(path) {
  return Object.hasOwn(medicalSupportRoles, path) ? medicalSupportRoles[path] : null
}

export function getRaceEntryId(path) {
  return readMedicalId(/^\/race-entries\/(\d+)$/.exec(path)?.[1])
}
