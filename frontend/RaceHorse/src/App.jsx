import { useEffect, useState } from 'react'
import { getCurrentUser } from '../api/authService.js'
import Home from './pages/Home/Home.jsx'
import Login from './pages/auth/Login/Login.jsx'
import Register from './pages/auth/Register/Register.jsx'
import OwnerDashboard from './pages/horse-owner/Dashboard/Dashboard.jsx'
import MyHorses from './pages/horse-owner/MyHorses/MyHorses.jsx'
import HealthTracking from './pages/horse-owner/HealthTracking/HealthTracking.jsx'
import TrainingProgress from './pages/horse-owner/TrainingProgress/TrainingProgress.jsx'
import Notes from './pages/horse-owner/Notes/Notes.jsx'
import VetLayout from './layouts/VetLayout.jsx'
import ManagerLayout from './layouts/ManagerLayout.jsx'
import ManagerWorkspace from './pages/club-manager/ManagerWorkspace.jsx'
import { getLoginDestination, getMedicalHorseId, getMedicalPage, medicalPaths } from './routes/workspaceRoutes.js'

const ownerPages = {
  '/owner': OwnerDashboard,
  '/owner/dashboard': OwnerDashboard,
  '/dashboard': OwnerDashboard,
  '/owner/horses': MyHorses,
  '/owner/health': HealthTracking,
  '/owner/schedule': TrainingProgress,
  '/owner/notes': Notes,
}

const managerPages = {
  '/manager': 'dashboard',
  '/manager/dashboard': 'dashboard',
  '/manager/horses': 'horses',
  '/manager/staff': 'staff',
  '/manager/inventory': 'inventory',
  '/manager/training': 'training',
  '/manager/finance': 'finance',
  '/manager/audit': 'audit',
  '/manager/access': 'access',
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

function ProtectedRoute({ user, children }) {
  return user ? children : <Redirect to="/login" />
}

function GuestRoute({ user, children }) {
  const requested = new URLSearchParams(window.location.search).get('next')
  const destination = getLoginDestination(user?.role, requested) || '/'
  return user ? <Redirect to={destination} /> : children
}

export default function App() {
  const [path, setPath] = useState(getPathname)
  const [user, setUser] = useState(() => getCurrentUser())

  useEffect(() => {
    function syncAuthState() {
      const nextUser = getCurrentUser()
      setPath(getPathname())
      setUser((previousUser) => previousUser?.id === nextUser?.id ? previousUser : nextUser)
    }

    window.addEventListener('popstate', syncAuthState)
    window.addEventListener('storage', syncAuthState)
    window.addEventListener('pageshow', syncAuthState)
    const intervalId = window.setInterval(syncAuthState, 1000)

    return () => {
      window.removeEventListener('popstate', syncAuthState)
      window.removeEventListener('storage', syncAuthState)
      window.removeEventListener('pageshow', syncAuthState)
      window.clearInterval(intervalId)
    }
  }, [])

  if (path === '/login') {
    return <GuestRoute user={user}><Login /></GuestRoute>
  }

  if (path === '/register') {
    return <GuestRoute user={user}><Register /></GuestRoute>
  }

  if (path === '/') {
    return <Home user={user} />
  }

  const medicalPage = getMedicalPage(path)
  const medicalHorseId = getMedicalHorseId(path)
  if (medicalPage || medicalHorseId) {
    if (!user) {
      const query = new URLSearchParams({ next: path + window.location.search })
      return <Redirect to={`/login?${query}`} />
    }
    if (user.role !== 'VETERINARIAN') return <Redirect to="/" />
    if (medicalHorseId) return <Redirect to={`${medicalPaths.health}?horse=${medicalHorseId}`} />
    if (medicalPage === 'locks') {
      const search = new URLSearchParams(window.location.search)
      search.delete('new')
      return <Redirect to={`${medicalPaths.health}${search.size ? `?${search}` : ''}#training-locks`} />
    }
    return <VetLayout user={user} page={medicalPage} />
  }

  const managerPage = managerPages[path]
  if (managerPage) {
    if (!user) {
      const query = new URLSearchParams({ next: path + window.location.search })
      return <Redirect to={`/login?${query}`} />
    }
    return user.role === 'CLUB_MANAGER'
      ? <ManagerLayout user={user} page={managerPage}><ManagerWorkspace page={managerPage} user={user} /></ManagerLayout>
      : <Redirect to={getLoginDestination(user.role) || '/'} />
  }

  const OwnerPage = ownerPages[path]
  if (OwnerPage) {
    return (
      <ProtectedRoute user={user}>
        {user?.role === 'HORSE_OWNER'
          ? <OwnerPage user={user} />
          : <Redirect to="/" />}
      </ProtectedRoute>
    )
  }

  return <ProtectedRoute user={user}><Home user={user} /></ProtectedRoute>
}
