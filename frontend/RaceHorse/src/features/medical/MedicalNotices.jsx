import { useEffect, useRef, useState } from 'react'
import { listDutyNotifications, listIncidentNotifications } from '../../../client-api/incidentService.js'
import { getRoutineReminders } from '../../../client-api/medicalRecordsService.js'
import { markNotificationRead } from '../../../client-api/notificationService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getMedicalNotificationPath, readMedicalId } from '../../routes/workspaceRoutes.js'
import { MedicalError, QueryNotice } from './MedicalFeedback.jsx'

export function OpenedNotice({ token }) {
  const [error, setError] = useState(null)
  const sent = useRef(false)
  useEffect(() => {
    const url = new URL(window.location.href)
    const id = readMedicalId(url.searchParams.get('notificationId'))
    if (!id || sent.current) return
    sent.current = true
    markNotificationRead(id, token).then(() => {
      url.searchParams.delete('notificationId')
      window.history.replaceState(window.history.state, '', url)
      window.dispatchEvent(new Event('medical-notification-read'))
    }).catch(setError)
  }, [token])
  return <MedicalError error={error} />
}

export default function MedicalNotices({ token, role, vetId, routine = false }) {
  const request = role === 'VETERINARIAN' ? listDutyNotifications : listIncidentNotifications
  const query = useApiQuery(routine ? getRoutineReminders : request, token, { id: vetId, keepPreviousData: true })
  const { reload } = query
  useEffect(() => {
    const timer = window.setInterval(reload, 30000)
    window.addEventListener('medical-notification-read', reload)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('medical-notification-read', reload)
    }
  }, [reload])
  const items = routine ? query.data ?? [] : query.data?.items ?? []
  const count = routine ? items.filter((item) => !item.read).length : query.data?.totalItems
  if (!query.data) return <QueryNotice query={query} />
  return <details className="vet-medical-notices" open={count > 0}>
    <summary>{routine ? 'Nhắc lịch trực' : 'Thông báo sự cố'} · {count} chưa đọc</summary>
    {!items.length && <p>Chưa có thông báo mới.</p>}
    {items.map((item) => {
      const path = getMedicalNotificationPath(item.link, role, item.read ? null : item.id)
      return <div className="vet-medical-slot" key={item.id}>
        <div><strong>{item.title}</strong><small>{item.content}</small></div>
        {path && <a className="vet-button" href={path}>{routine ? 'Mở lịch khám' : 'Mở báo cáo'}</a>}
      </div>
    })}
  </details>
}
