import { useState } from 'react'
import { getMedicationDoses } from '../../../client-api/horseService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { QueryNotice } from './MedicalFeedback.jsx'
import { courseSummary, doseCounts, dosesByDay, doseState } from './medicationDoses.js'
import './MedicationSchedule.css'

/** Lịch cho thuốc của một dòng thuốc trong đơn: giờ uống và từng liều Groom đã cho hay chưa. */
export default function MedicationSchedule({ horseId, token, medicine }) {
  const [open, setOpen] = useState(false)
  const summary = courseSummary(medicine)
  const doses = useApiQuery(getMedicationDoses, token, { id: horseId, search: String(medicine.prescriptionId), enabled: open && Boolean(medicine.prescriptionId) })
  if (!medicine.prescriptionId) return null
  const counts = doseCounts(doses.data)
  return <div className="med-schedule">
    {summary && <p className="med-schedule-summary">{summary}</p>}
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Lịch cho thuốc{doses.data && ` · đã cho ${counts.done}/${counts.total} liều`}</summary>
      <QueryNotice query={doses} empty={doses.data?.length === 0 && 'Chưa có liều nào được giao cho Groom. Liều của các ngày tới sẽ được giao lúc 00:05 mỗi ngày.'} />
      {dosesByDay(doses.data).map((day) => <div key={day.date} className="med-schedule-day">
        <strong>{day.label}</strong>
        <ul>{day.items.map((dose) => {
          const state = doseState(dose)
          return <li key={dose.taskId} data-tone={state.tone}>
            <span className="med-schedule-time">{dose.dueTime?.slice(0, 5)}</span>
            <span>{state.label}</span>
            {dose.groomNote && <small>{dose.groomNote}</small>}
          </li>
        })}</ul>
      </div>)}
    </details>
  </div>
}
