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

const ownerPages = {
  '/owner': OwnerDashboard,
  '/owner/dashboard': OwnerDashboard,
  '/dashboard': OwnerDashboard,
  '/owner/horses': MyHorses,
  '/owner/health': HealthTracking,
  '/owner/schedule': TrainingProgress,
  '/owner/notes': Notes,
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
  const destination = user?.role === 'HORSE_OWNER' ? '/owner/dashboard' : '/'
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
