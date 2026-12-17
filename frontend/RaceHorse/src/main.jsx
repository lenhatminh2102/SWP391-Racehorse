import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './tailwind.css'
import './index.css'
import App from './App.jsx'
import { PageLoading } from './hooks/useLoadingIndicator.js'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<PageLoading />}>
      <App />
    </Suspense>
  </StrictMode>,
)
