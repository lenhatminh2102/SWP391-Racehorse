import { useEffect, useState } from 'react'
import { getCurrentUser } from '../api/authService.js'
import Home from './pages/Home/Home.jsx'
import Login from './pages/auth/Login/Login.jsx'
import Register from './pages/auth/Register/Register.jsx'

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
  return user ? <Redirect to="/" /> : children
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

  return <ProtectedRoute user={user}><Home user={user} /></ProtectedRoute>
}
