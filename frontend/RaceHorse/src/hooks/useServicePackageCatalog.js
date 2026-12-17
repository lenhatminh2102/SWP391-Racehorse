import { useEffect } from 'react'
import { packageCatalogUpdateKey } from '../../api/packageCatalogUpdates.js'
import { readOperations } from '../../api/operationsService.js'
import { useApiQuery } from './useApiQuery.js'

export default function useServicePackageCatalog(token, enabled = true) {
  const active = Boolean(token && enabled)
  const query = useApiQuery(readOperations, token, { id: 'packages', enabled: active })
  const { reload } = query
  useEffect(() => {
    if (!active) return
    function refreshOnCatalogChange(event) {
      if (event.key === packageCatalogUpdateKey && event.newValue) reload()
    }
    window.addEventListener('storage', refreshOnCatalogChange)
    return () => window.removeEventListener('storage', refreshOnCatalogChange)
  }, [active, reload])
  return query
}
