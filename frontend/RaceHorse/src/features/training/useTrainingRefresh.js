import { useEffect, useEffectEvent } from 'react'

// Assignment and cancellation decisions can change in another workspace.
export function useTrainingRefresh(refresh, poll = true) {
  const onRefresh = useEffectEvent(refresh)
  useEffect(() => {
    const run = () => { if (!document.hidden) onRefresh() }
    window.addEventListener('focus', run)
    const timer = poll ? window.setInterval(run, 30000) : null
    return () => {
      window.removeEventListener('focus', run)
      window.clearInterval(timer)
    }
  }, [poll])
}
