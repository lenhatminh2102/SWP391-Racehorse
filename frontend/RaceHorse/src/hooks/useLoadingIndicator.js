import { useLayoutEffect } from 'react'

// Several panels can load at once. Only the last one to finish hides the indicator.
let pending = 0

export function useLoadingIndicator(loading) {
  useLayoutEffect(() => {
    if (!loading) return
    pending += 1
    document.body.classList.add('hm-pending')
    return () => {
      pending -= 1
      if (!pending) document.body.classList.remove('hm-pending')
    }
  }, [loading])
}

export function PageLoading() {
  useLoadingIndicator(true)
  return null
}
