import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { restoreSession } from '../client-api/accountSessionService.js'
import { getAdmission } from '../client-api/admissionService.js'
import { getCurrentSession, SESSION_INVALIDATED_EVENT } from '../client-api/sessionStore.js'
import Home from './pages/Home/Home.jsx'
import Login from './pages/auth/Login/Login.jsx'
import Register from './pages/auth/Register/Register.jsx'
import AuthPage from './pages/auth/AuthPage.jsx'
import MyHorses from './pages/horse-owner/MyHorses/MyHorses.jsx'
import HealthTracking from './pages/horse-owner/HealthTracking/HealthTracking.jsx'
import OwnerDashboard from './pages/horse-owner/Dashboard/OwnerDashboard.jsx'
import OwnerProfile from './pages/horse-owner/Profile/OwnerProfile.jsx'
import StaffProfile from './pages/account/StaffProfile.jsx'
import AdmissionNotifications from './components/common/AdmissionNotifications.jsx'
import MedicalReadWorkspace from './features/medical/MedicalReadViews.jsx'
import { operationRole } from './routes/workspaceRoutes.js'
import DashboardShell from './layouts/DashboardShell.jsx'
import ManagerLayout from './layouts/ManagerLayout.jsx'
import TrainingSchedule from './features/training/TrainingSchedule.jsx'
import GroomTraining from './features/training/GroomTraining.jsx'
import OwnerLayout from './pages/horse-owner/OwnerLayout.jsx'
import { getAdmissionRoute, getLoginDestination, getMedicalPage, getMedicalSupportRole, getRaceEntryId, getStaffProfileRole, getTrainingRole, ownerTrainingSessionId, groomHorsesPath, groomTrainingPath, medicalPaths, ownerClubHorsesPath, readMedicalId } from './routes/workspaceRoutes.js'
import { useApiQuery } from './hooks/useApiQuery.js'
import { PageLoading } from './hooks/useLoadingIndicator.js'
import { DashboardNavigation, useDashboardNavigation } from './routes/dashboardNavigation.js'

const VetLayout = lazy(() => import('./layouts/VetLayout.jsx'))
const ManagerWorkspace = lazy(() => import('./pages/club-manager/ManagerWorkspace.jsx'))
const ManagerDashboard = lazy(() => import('./pages/club-manager/ManagerDashboard.jsx'))
const TrainingWorkspace = lazy(() => import('./features/training/TrainingWorkspace.jsx'))
const Operations = lazy(() => import('./features/operations/Operations.jsx'))
const IncidentWorkspace = lazy(() => import('./features/medical/IncidentWorkspace.jsx'))
const GroomHorses = lazy(() => import('./pages/groom/GroomHorses.jsx'))

const ownerPages = {
  '/owner/dashboard': ['overview', OwnerDashboard],
  '/owner/horses': ['horses', MyHorses],
  [ownerClubHorsesPath]: ['club-horses', OwnerDashboard],
  '/owner/health': ['health', HealthTracking],
  '/owner/profile': ['profile', OwnerProfile],
}

const managerPages = {
  '/manager/settings/medical-care': 'medical-care',
  '/manager': 'dashboard',
  '/manager/dashboard': 'dashboard',
  '/manager/commitment': 'commitment',
  '/manager/horses': 'horses',
  '/manager/stalls': 'stalls',
  '/manager/grooms': 'grooms',
  '/manager/staff': 'staff',
  '/manager/vet-shifts': 'vet-shifts',
  '/manager/audit': 'audit',
  '/manager/access': 'access',
}

const StaffSchedule = lazy(() => import('./features/schedule/StaffSchedule.jsx'))

const groomNavigation = [
  { key: 'schedule', label: 'Thời khóa biểu', href: '/groom/schedule', icon: 'calendar' },
  { key: 'daily', label: 'Công việc hôm nay', href: '/groom/daily', icon: 'clipboard' },
  { key: 'horses', label: 'Ngựa đang chăm', href: groomHorsesPath, icon: 'horse' },
  { key: 'inventory', label: 'Vật tư', href: '/groom/inventory', icon: 'farrier' },
  { key: 'training', label: 'Lịch tập được giao', href: groomTrainingPath, icon: 'calendar' },
  { key: 'incidents', label: 'Sự cố chuồng trại', href: '/groom/incidents', icon: 'bell' },
  { key: 'groom-leaves', label: 'Nghỉ và trực thay', href: '/groom/groom-leaves', icon: 'calendar' },
  { key: 'profile', label: 'Hồ sơ cá nhân', href: '/groom/profile', icon: 'clipboard' },
]

function GroomWorkspace({ user, token, page, children }) {
  return <DashboardShell className="vet-app" role={user.roleName || 'Nhân viên chăm ngựa'}
    home="/groom/incidents" page={page} navigation={groomNavigation} mainId="groom-main"
    actions={<AdmissionNotifications token={token} role={user.role} />}>{children}</DashboardShell>
}

function getPathname() {
  return window.location.pathname.replace(/\/$/, '') || '/'
}

function Redirect({ to }) {
  useEffect(() => {
    window.location.replace(to)
  }, [to])

  return null
}

function GuestRoute({ user, children }) {
  const requested = new URLSearchParams(window.location.search).get('next')
  const destination = getLoginDestination(user?.role, requested) || '/'
  return user ? <Redirect to={destination} /> : children
}

function loadAdmission({ id, token, signal }) {
  return getAdmission(id, { token, signal })
}

function AdmissionHorseRoute({ id, user, session }) {
  const query = useApiQuery(loadAdmission, session.token, { id })
  const owner = user.role === 'HORSE_OWNER'
  const back = owner ? '/owner/horses' : '/manager/horses'
  const horseId = query.data?.horse?.id

  if (horseId != null) {
    const HorsePage = owner ? MyHorses : ManagerWorkspace
    return <HorsePage page="horses" user={user} session={session} initialHorseId={horseId} initialAdmissionId={id} />
  }
  return (
    <section className="dashboard-panel dashboard-panel-note" aria-label="Hồ sơ nhập chuồng">
      <h1>Hồ sơ nhập chuồng</h1>
      {query.loading ? <p role="status">Đang tải hồ sơ nhập chuồng…</p> : <>
        <p role="alert">{query.error?.message || 'Không tìm thấy hồ sơ nhập chuồng.'}</p>
        {query.error && ![403, 404].includes(query.error.status) && <button type="button" onClick={query.reload}>Thử lại</button>}
        <a href={back}>Về danh sách ngựa</a>
      </>}
    </section>
  )
}

export default function App() {
  const [route, setRoute] = useState(() => ({ path: getPathname(), key: 0 }))
  const { path } = route
  const [session, setSession] = useState(getCurrentSession)
  const [sessionError, setSessionError] = useState(null)
  const pendingRegistration = useRef(null)
  const { user, token } = session ?? {}

  useEffect(() => {
    if (path !== '/register' && path !== '/verify-email') pendingRegistration.current = null
  }, [path])

  function syncRoute({ fromHistory = false } = {}) {
    const path = getPathname()
    setRoute(previous => {
      // Both horse lists handle their own horseId history and keep filters and pagination.
      if (fromHistory && previous.path === path && (path === '/owner/horses' || path === '/manager/horses')) return previous
      return { path, key: previous.key + 1 }
    })
  }

  function navigate(href, { replace = false } = {}) {
    if (window.location.pathname + window.location.search + window.location.hash !== href) {
      if (replace) window.history.replaceState(null, '', href)
      else window.history.pushState(null, '', href)
    }
    syncRoute()
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  useEffect(() => {
    function syncAuthState() {
      const nextSession = getCurrentSession()
      setSession((previous) => previous?.token === nextSession?.token ? previous : nextSession)
    }

    function restoreRoute() {
      syncAuthState()
      syncRoute({ fromHistory: true })
    }
    window.addEventListener('popstate', restoreRoute)
    window.addEventListener('storage', syncAuthState)
    window.addEventListener('pageshow', syncAuthState)
    window.addEventListener(SESSION_INVALIDATED_EVENT, syncAuthState)
    window.addEventListener('focus', syncAuthState)
    const expiryTimer = session?.expiresAt && window.setTimeout(syncAuthState, Math.max(0, session.expiresAt - Date.now()))

    return () => {
      window.removeEventListener('popstate', restoreRoute)
      window.removeEventListener('storage', syncAuthState)
      window.removeEventListener('pageshow', syncAuthState)
      window.removeEventListener(SESSION_INVALIDATED_EVENT, syncAuthState)
      window.removeEventListener('focus', syncAuthState)
      window.clearTimeout(expiryTimer)
    }
  }, [session?.expiresAt])

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    restoreSession(token, AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]))
      .then((restored) => {
        if (!controller.signal.aborted) setSession(restored)
      })
      .catch((error) => {
        if (!controller.signal.aborted) setSessionError({ token, message: error.message })
      })
    return () => controller.abort()
  }, [token])

  if (token && !user) {
    if (sessionError?.token === token) {
      return <main><p role="alert">{sessionError.message}</p><button type="button" onClick={() => window.location.reload()}>Thử lại</button></main>
    }
    // Resolve the lazy view alongside authentication without passing credentials yet.
    return <>
      <PageLoading />
      {managerPages[path] === 'dashboard' && <Suspense fallback={null}><ManagerDashboard /></Suspense>}
    </>
  }

  if (user?.mustChangePassword && path !== '/change-password') {
    const requested = new URLSearchParams(window.location.search).get('next')
    const query = new URLSearchParams({ next: requested || path + window.location.search })
    return <Redirect to={`/change-password?${query}`} />
  }

  if (path === '/change-password') {
    if (!user) return <Redirect to="/login" />
    return user.mustChangePassword ? <AuthPage mode="change-password" /> : <GuestRoute user={user} />
  }

  if (path === '/login') {
    return <GuestRoute user={user}><Login /></GuestRoute>
  }

  if (path === '/register') {
    return <GuestRoute user={user}><Register onVerificationRequired={(credentials) => {
      pendingRegistration.current = credentials
      navigate('/verify-email', { replace: true })
    }} /></GuestRoute>
  }

  if (path === '/verify-email' || path === '/forgot-password') {
    return <GuestRoute user={user}><AuthPage key={path} mode={path.slice(1)} consumeRegistration={() => {
      const credentials = pendingRegistration.current
      pendingRegistration.current = null
      return credentials
    }} /></GuestRoute>
  }

  if (path === '/') {
    return <Home user={user} token={token} />
  }

  return <DashboardNavigation.Provider value={{ navigate, screenKey: route.key }}>
    <DashboardRoutes path={path} session={session} onUserChange={updated => setSession({ ...getCurrentSession(), user: updated })} />
  </DashboardNavigation.Provider>
}

function DashboardRoutes({ path, session, onUserChange }) {
  const { user, token } = session ?? {}
  const { navigate } = useDashboardNavigation()
  const admissionRoute = getAdmissionRoute(path)
  if (admissionRoute) {
    if (!user) return <Redirect to={`/login?${new URLSearchParams({ next: path + window.location.search })}`} />
    if (user.role !== admissionRoute.role) return <Redirect to={getLoginDestination(user.role) || '/'} />
    if (user.role === 'VETERINARIAN') return <VetLayout page="admissions" user={user} session={session} admissionId={admissionRoute.id} />
    const content = <AdmissionHorseRoute id={admissionRoute.id} user={user} session={session} />
    return user.role === 'HORSE_OWNER'
      ? <OwnerLayout user={user} page="horses">{content}</OwnerLayout>
      : <ManagerLayout user={user} token={token} page="horses">{content}</ManagerLayout>
  }

  const profileRole = getStaffProfileRole(path)
  if (profileRole) {
    if (!user) return <Redirect to={`/login?${new URLSearchParams({ next: path })}`} />
    if (user.role !== profileRole) return <Redirect to={getLoginDestination(user.role) || '/'} />
    if (profileRole === 'VETERINARIAN') return <VetLayout user={user} session={session} page="profile" />
    if (profileRole === 'HEAD_TRAINER') return <TrainingWorkspace user={user} token={token} profile />
    if (profileRole === 'CLUB_MANAGER') {
      return <ManagerLayout user={user} token={token} page="profile"><StaffProfile user={user} /></ManagerLayout>
    }
    return <GroomWorkspace user={user} token={token} page="profile"><StaffProfile user={user} /></GroomWorkspace>
  }

  if (path === groomHorsesPath) {
    if (!user) return <Redirect to={`/login?${new URLSearchParams({ next: path + window.location.search })}`} />
    if (user.role !== 'GROOM') return <Redirect to={getLoginDestination(user.role) || '/'} />
    return <GroomWorkspace user={user} token={token} page="horses">
      <GroomHorses token={token} horseId={readMedicalId(new URLSearchParams(window.location.search).get('horseId'))} />
    </GroomWorkspace>
  }

  const medicalRole = getMedicalSupportRole(path)
  const raceEntryId = getRaceEntryId(path)
  if (path === '/training/daily' || path === '/owner/daily') {
    return <Redirect to={getLoginDestination(user?.role) || '/login'} />
  }
  const operation = operationRole(path)
  if (medicalRole || raceEntryId || operation) {
    if (!user) return <Redirect to={`/login?${new URLSearchParams({ next: path + window.location.search })}`} />
    const allowed = operation ? user.role === operation : medicalRole ? user.role === medicalRole : ['HORSE_OWNER', 'HEAD_TRAINER', 'CLUB_MANAGER'].includes(user.role)
    if (!allowed) return <Redirect to={getLoginDestination(user.role) || '/'} />
    const page = raceEntryId ? 'races' : path.split('/').at(-1)
    const content = page === 'schedule' ? <StaffSchedule key={user.id} user={user} token={token} />
      : operation || raceEntryId
      ? <Operations page={page} user={user} token={token} entryId={raceEntryId} />
      : page === 'incidents' ? <IncidentWorkspace user={user} token={token} />
        : <MedicalReadWorkspace token={token} role={user.role} />
    if (user.role === 'VETERINARIAN') return <VetLayout user={user} session={session} page={page}>{content}</VetLayout>
    if (user.role === 'GROOM') return <GroomWorkspace user={user} token={token} page={page}>{content}</GroomWorkspace>
    if (user.role === 'CLUB_MANAGER') return <ManagerLayout user={user} token={token} page={page}>{content}</ManagerLayout>
    if (user.role === 'HORSE_OWNER') return <OwnerLayout user={user} page={page}>{content}</OwnerLayout>
    return <TrainingWorkspace user={user} token={token} medicalPage={page}>{content}</TrainingWorkspace>
  }

  const trainingRole = getTrainingRole(path)
  if (trainingRole) {
    if (!user) {
      const query = new URLSearchParams({ next: path + window.location.search })
      return <Redirect to={`/login?${query}`} />
    }
    if (user.role !== trainingRole) return <Redirect to={getLoginDestination(user.role) || '/'} />
    if (trainingRole === 'GROOM') return <GroomWorkspace user={user} token={token} page="training"><GroomTraining token={token} userId={user.id} /></GroomWorkspace>
    const sessionId = ownerTrainingSessionId(path)
    const training = sessionId ? (
      <div className="training-workspace owner-training">
        <h1>Chi tiết buổi tập</h1>
        <TrainingSchedule token={token} role={user.role} sessionId={sessionId} readOnly
          onBack={() => navigate('/owner/training')} />
      </div>
    ) : <TrainingWorkspace user={user} token={token} />
    if (trainingRole === 'CLUB_MANAGER') return <ManagerLayout user={user} token={token} page="training">{training}</ManagerLayout>
    if (trainingRole === 'HORSE_OWNER') return <OwnerLayout user={user} page="training">{training}</OwnerLayout>
    return training
  }

  if (path === medicalPaths.dashboard || path.startsWith(`${medicalPaths.dashboard}/`)) {
    if (!user) {
      const query = new URLSearchParams({ next: path + window.location.search })
      return <Redirect to={`/login?${query}`} />
    }
    if (user.role !== 'VETERINARIAN') return <Redirect to="/" />
    const page = getMedicalPage(path)
    if (page === 'prescriptions') return <Redirect to={medicalPaths.health + window.location.search} />
    const horseId = readMedicalId(new URLSearchParams(window.location.search).get('horseId'))
    return page
      ? <VetLayout page={page} user={user} session={session} horseId={horseId} />
      : <Redirect to={medicalPaths.dashboard} />
  }

  const managerPage = managerPages[path]
  if (managerPage) {
    if (!user) {
      const query = new URLSearchParams({ next: path + window.location.search })
      return <Redirect to={`/login?${query}`} />
    }
    return user.role === 'CLUB_MANAGER'
      ? <ManagerLayout user={user} token={token} page={managerPage}>
          {managerPage === 'dashboard'
            ? <ManagerDashboard token={token} />
            : <ManagerWorkspace page={managerPage} user={user} session={session} />}
        </ManagerLayout>
      : <Redirect to={getLoginDestination(user.role) || '/'} />
  }

  if (path === '/owner' || path === '/dashboard' || path.startsWith('/owner/')) {
    if (!user) {
      const query = new URLSearchParams({ next: path + window.location.search })
      return <Redirect to={`/login?${query}`} />
    }
    if (user.role !== 'HORSE_OWNER') return <Redirect to="/" />
    if (path === '/owner/horses' && new URLSearchParams(window.location.search).get('profile') === '1') {
      return <Redirect to="/owner/profile" />
    }
    if (!ownerPages[path]) return <Redirect to={`/owner/dashboard${window.location.search}`} />
    const [page, OwnerPage] = ownerPages[path]
    return <OwnerLayout user={user} page={page}>
      <OwnerPage page={page} user={user} session={session} onChanged={onUserChange} />
    </OwnerLayout>
  }

  return user ? <Home user={user} token={token} /> : <Redirect to="/login" />
}
