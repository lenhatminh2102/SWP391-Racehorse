import { useCallback, useEffect, useState } from 'react'
import { listOwnerHorses } from '../../client-api/ownerService.js'
import { useLoadingIndicator } from './useLoadingIndicator.js'

export default function useOwnerHorses() {
  const [horses, setHorses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useLoadingIndicator(loading)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const results = await listOwnerHorses()
      setHorses(results)
      setError('')
      return results
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Không tải được danh sách ngựa.')
      throw loadError
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    listOwnerHorses({ signal })
      .then((results) => {
        if (!signal.aborted) {
          setHorses(results)
          setError('')
        }
      })
      .catch((loadError) => {
        if (!signal.aborted) setError(loadError instanceof Error ? loadError.message : 'Không tải được danh sách ngựa.')
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  return { horses, setHorses, loading, error, setError, refresh }
}
