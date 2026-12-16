import { useEffect, useReducer, useState } from 'react'
import { useLoadingIndicator } from './useLoadingIndicator.js'

export function useApiQuery(request, token, { enabled = true, id, search, page, size, weightsOnly, keepPreviousData = false } = {}) {
  const [result, setResult] = useState(null)
  const [revision, reload] = useReducer((value) => value + 1, 0)
  const key = JSON.stringify([token, id, search, page, size, weightsOnly])

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    request({ token, id, search, page, size, weightsOnly, signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setResult({ request, key, revision, data }) },
      (error) => { if (!controller.signal.aborted) setResult({ request, key, revision, error }) },
    )
    return () => controller.abort()
  }, [enabled, id, key, page, request, revision, search, size, token, weightsOnly])

  const current = enabled && result?.request === request && result.key === key ? result : null
  const loading = enabled && current?.revision !== revision
  const data = !loading || keepPreviousData ? current?.data : undefined
  useLoadingIndicator(loading && data === undefined)
  return {
    data,
    error: loading ? undefined : current?.error,
    loading,
    reload,
  }
}
