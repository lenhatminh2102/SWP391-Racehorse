import { useState } from 'react'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import { readMedicalId } from '../../routes/workspaceRoutes.js'
import TrainingRulesProvider from './TrainingRulesProvider.jsx'
import TrainingSchedule from './TrainingSchedule.jsx'
import TrainingCancelRequests from './TrainingCancelRequests.jsx'
import './TrainingWorkspace.css'

export default function GroomTraining({ token, userId }) {
  const [selection, setSelection] = useState(() => {
    const sessionId = readMedicalId(new URLSearchParams(window.location.search).get('sessionId'))
    const date = new URLSearchParams(window.location.search).get('sessionDate')
    return sessionId ? { sessionId, date } : null
  })
  const [showRequests, setShowRequests] = useState(false)

  function openSession(sessionId, action = '', date) {
    setSelection({ sessionId, action, date })
  }

  return (
    <div className="training-workspace">
      <DashboardHeading title="Lịch tập được giao" description="Chọn ngày để xem giờ tập và yêu cầu của từng buổi." />
      <nav className="training-nav" aria-label="Điều hướng lịch tập">
        <button type="button" aria-current={!showRequests ? 'page' : undefined} onClick={() => { setSelection(null); setShowRequests(false) }}>Lịch buổi tập</button>
        <button type="button" aria-current={showRequests ? 'page' : undefined} onClick={() => { setSelection(null); setShowRequests(true) }}>Yêu cầu hủy của tôi</button>
      </nav>
      <TrainingRulesProvider token={token}>
        {showRequests && !selection ? <TrainingCancelRequests token={token} role="GROOM" onSession={openSession} /> : <TrainingSchedule
          token={token}
          role="GROOM"
          userId={userId}
          sessionId={selection?.sessionId}
          initialAction={selection?.action}
          sessionDate={selection?.date}
          onSession={openSession}
          onBack={() => setSelection(null)}
        />}
      </TrainingRulesProvider>
    </div>
  )
}
