import { useEffect } from 'react'
import { packageCatalogUpdateKey } from '../../client-api/packageCatalogUpdates.js'
import { readOperations } from '../../client-api/operationsService.js'
import { useApiQuery } from './useApiQuery.js'

/** guest: bảng giá công khai (GET /api/packages không cần đăng nhập), dùng ở trang chủ. */
export default function useServicePackageCatalog(token, enabled = true, { guest = false } = {}) {
  const active = Boolean((token || guest) && enabled)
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
