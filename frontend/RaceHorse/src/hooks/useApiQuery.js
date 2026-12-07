import { useEffect, useReducer, useState } from 'react'

export function useApiQuery(request, token, { enabled = true, id, search, page, size, weightsOnly } = {}) {
  const [result, setResult] = useState(null)
  const [revision, reload] = useReducer((value) => value + 1, 0)
  const key = JSON.stringify([token, id, search, page, size, weightsOnly, revision])

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    request({ token, id, search, page, size, weightsOnly, signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setResult({ request, key, data }) },
      (error) => { if (!controller.signal.aborted) setResult({ request, key, error }) },
    )
    return () => controller.abort()
  }, [enabled, id, key, page, request, search, size, token, weightsOnly])

  const current = enabled && result?.request === request && result.key === key ? result : null
  return { data: current?.data, error: current?.error, loading: enabled && !current, reload }
}
