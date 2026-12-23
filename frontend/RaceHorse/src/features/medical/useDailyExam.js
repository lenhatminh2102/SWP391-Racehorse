import { useEffect, useState } from 'react'
import { listTreatmentExams } from '../../../client-api/medicalRecordsService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { dailyFollowUp } from './medicalRules.js'

// Treatment history contains only follow-ups, newest first.
export async function readDailyExam({ id, token, signal }) {
  const page = await listTreatmentExams({ id, token, signal, size: 1 })
  return { entry: dailyFollowUp(page.items, getOwnerToday()) }
}

export function useDailyExam(token, id, enabled) {
  const [date, setDate] = useState(getOwnerToday)
  useEffect(() => {
    if (!enabled) return
    const tick = () => setDate(getOwnerToday())
    const timer = window.setInterval(tick, 30000)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [enabled])
  return useApiQuery(readDailyExam, token, { id, enabled, search: date, keepPreviousData: true })
}
