import { API_BASE_URL } from './httpClient.js'

export const packageCatalogUpdateKey = 'racehorse.packageCatalogUpdated:' + API_BASE_URL

export function hasPackagePrices(catalog) {
  return Array.isArray(catalog?.packages) && ['BASIC', 'ADVANCED'].every(code =>
    catalog.packages.some(plan => plan?.code === code && Number.isFinite(Number(plan.monthlyFee)) && Number(plan.monthlyFee) > 0))
}

export function announcePackageCatalogUpdate() {
  try {
    window.localStorage.setItem(packageCatalogUpdateKey, String(Date.now()))
  } catch {
    // The current tab still reloads its catalog when storage is blocked.
  }
}
