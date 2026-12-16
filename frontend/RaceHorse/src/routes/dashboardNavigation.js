import { createContext, useContext } from 'react'

export const DashboardNavigation = createContext(null)

export function useDashboardNavigation() {
  return useContext(DashboardNavigation)
}
