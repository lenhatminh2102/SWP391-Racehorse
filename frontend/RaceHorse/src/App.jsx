import Home from './pages/Home/Home.jsx'
import Login from './pages/auth/Login/Login.jsx'
import Register from './pages/auth/Register/Register.jsx'

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '') || '/'

  if (path === '/login') return <Login />
  if (path === '/register') return <Register />

  return <Home />
}
