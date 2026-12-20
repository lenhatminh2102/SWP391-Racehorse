import { useEffect, useReducer, useState } from 'react'
import { useLoadingIndicator } from './useLoadingIndicator.js'

export function useApiQuery(request, token, { enabled = true, id, search, page, size, weightsOnly, keepPreviousData = false, retainOnFailure = false, showPageLoading = true } = {}) {
  const [result, setResult] = useState(null)
  const [revision, reload] = useReducer((value) => value + 1, 0)
  const key = JSON.stringify([token, id, search, page, size, weightsOnly])

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    request({ token, id, search, page, size, weightsOnly, signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setResult({ request, key, revision, data }) },
      (error) => {
        if (controller.signal.aborted) return
        // Never retain a previous account's data or hide a permission change.
        const transient = error.status == null || error.status >= 500
        setResult(previous => ({
          request, key, revision, error,
          data: retainOnFailure && transient && previous?.request === request && previous.key === key
            ? previous.data : undefined,
        }))
      },
    )
    return () => controller.abort()
  }, [enabled, id, key, page, request, retainOnFailure, revision, search, size, token, weightsOnly])

  const current = enabled && result?.request === request && result.key === key ? result : null
  const loading = enabled && current?.revision !== revision
  const data = !loading || keepPreviousData ? current?.data : undefined
  useLoadingIndicator(showPageLoading && loading && data === undefined)
  return {
    data,
    stale: Boolean(current?.error && data !== undefined),
    error: loading ? undefined : current?.error,
    loading,
    reload,
  }
}
