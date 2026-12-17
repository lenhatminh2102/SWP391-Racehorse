import { useState } from 'react'
import { readMedicalId } from '../../routes/workspaceRoutes.js'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import TrainingSchedule from './TrainingSchedule.jsx'
import TrainingCancelRequests from './TrainingCancelRequests.jsx'
import './TrainingWorkspace.css'

export default function GroomTraining({ token, userId }) {
  const [sessionId, setSessionId] = useState(() => Number(readMedicalId(new URLSearchParams(window.location.search).get('sessionId'))) || null)
  const [showRequests, setShowRequests] = useState(false)

  return (
    <div className="training-workspace">
      <DashboardHeading title="Lịch tập được giao" description="Chọn ngày để xem giờ tập và yêu cầu của từng buổi." />
      <nav className="training-nav" aria-label="Điều hướng lịch tập">
        <button type="button" aria-current={!showRequests ? 'page' : undefined} onClick={() => setShowRequests(false)}>Lịch buổi tập</button>
        <button type="button" aria-current={showRequests ? 'page' : undefined} onClick={() => { setSessionId(null); setShowRequests(true) }}>Yêu cầu hủy của tôi</button>
      </nav>
      {showRequests ? <TrainingCancelRequests token={token} role="GROOM" /> : <TrainingSchedule
        token={token}
        role="GROOM"
        userId={userId}
        sessionId={sessionId}
        onSession={setSessionId}
        onBack={() => setSessionId(null)}
      />}
    </div>
  )
}
