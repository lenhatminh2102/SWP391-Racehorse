import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './tailwind.css'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<p role="status">Đang tải trang…</p>}>
      <App />
    </Suspense>
  </StrictMode>,
)
