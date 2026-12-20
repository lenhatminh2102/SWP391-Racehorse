import { useEffect } from 'react'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { activeCheckShift, currentShift } from './monitoring.js'

// Recheck on the hour (all Vietnamese shift boundaries) and after a suspended tab wakes up.
export function useCheckWindow(reloadChecks, reloadPlan) {
  useEffect(() => {
    if (!reloadChecks) return
    const windowKey = () => [getOwnerToday(), currentShift(), activeCheckShift()].join('/')
    let previous = windowKey()
    let timer
    function update() {
      const key = windowKey()
      if (key !== previous) {
        previous = key
        reloadChecks()
        reloadPlan?.()
      }
      window.clearTimeout(timer)
      const hour = 3600000
      timer = window.setTimeout(update, hour - Date.now() % hour)
    }
    update()
    window.addEventListener('focus', update)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', update)
    }
  }, [reloadChecks, reloadPlan])
}
