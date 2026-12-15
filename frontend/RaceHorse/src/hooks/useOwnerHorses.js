import { useCallback, useEffect, useState } from 'react'
import { listOwnerHorses } from '../../api/ownerService.js'

export default function useOwnerHorses() {
  const [horses, setHorses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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
    let active = true
    listOwnerHorses()
      .then((results) => {
        if (active) {
          setHorses(results)
          setError('')
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Không tải được danh sách ngựa.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  return { horses, setHorses, loading, error, setError, refresh }
}
