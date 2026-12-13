import { useState } from 'react'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import TrainingSchedule from './TrainingSchedule.jsx'
import './TrainingWorkspace.css'

export default function GroomTraining({ token, userId }) {
  const [sessionId, setSessionId] = useState(null)

  return (
    <div className="training-workspace">
      <DashboardHeading title="Lịch tập được giao" />
      <TrainingSchedule
        token={token}
        role="GROOM"
        userId={userId}
        sessionId={sessionId}
        onSession={setSessionId}
        onBack={() => setSessionId(null)}
      />
    </div>
  )
}
