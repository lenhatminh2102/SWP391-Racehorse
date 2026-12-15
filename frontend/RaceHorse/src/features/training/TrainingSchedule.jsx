import { lazy, Suspense, useEffect, useState } from 'react'
import { getHorseFitness, getTrainingPlan, getTrainingSession } from '../../../api/trainingService.js'
import { listReportableHorses } from '../../../api/incidentService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { groomIncidentReportPath } from '../../routes/workspaceRoutes.js'
import { canCompleteTrainingSession, canEvaluateTrainingSession, canScheduleTrainingSession, sessionTimeRange, exerciseLabels, isWithinSessionHours, readSessionVolume, sameTrainingId, trainingRestriction } from './trainingRules.js'
import { surfaceLabels, intensityLabels, actionLabels, dateNumber, formatDate } from './sessionFormat.js'
import { QueryFeedback, SessionStatus } from './SessionFeedback.jsx'
import { OwnerSessions, SessionList } from './TrainingSessionLists.jsx'
import SessionActionForm from './SessionActionForm.jsx'

import './TrainingSchedule.css'

const TrainingTrack = lazy(() => import('./TrainingTrack.jsx'))

function dateTime(value) {
  if (!value) return '—'
  return formatDate(value) + ' ' + value.slice(11, 16)
}

function safeVideoLink(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

function Warnings({ messages }) {
  if (!messages?.length) return null
  return <div className="training-session-warnings" role="status"><strong>Lưu ý sau khi lưu</strong><ul>{messages.map((warning) => <li key={warning}>{warning}</li>)}</ul></div>
}

function SessionDetail({ token, sessionId, role, userId, assignedHorseIds, readOnly, onBack, onDone, onHorse, refreshKey, initialAction }) {
  const detail = useApiQuery(getTrainingSession, token, { id: sessionId, size: refreshKey, keepPreviousData: true })
  const [action, setAction] = useState(initialAction)
  const [saved, setSaved] = useState(null)
  const [vitalsConflict, setVitalsConflict] = useState(false)
  const currentSession = (detail.loading ? saved?.session : null) ?? detail.data ?? saved?.session
  const groom = role === 'GROOM'
  const noAssignment = groom && currentSession && !sameTrainingId(currentSession.groomId, userId)
  const session = noAssignment || (groom && detail.error) ? null : currentSession
  const reportableHorses = useApiQuery(listReportableHorses, token, { enabled: groom && !readOnly && Boolean(session) })
  const canReport = !reportableHorses.error && reportableHorses.data?.some((horse) => sameTrainingId(horse.id, session?.horseId))
  const planned = session?.status === 'PLANNED'
  const temporarilyBlocked = session?.status === 'BLOCKED'
  const inProgress = session?.status === 'IN_PROGRESS'
  const done = session?.status === 'DONE'
  const trainer = role === 'HEAD_TRAINER'
  const needsTrainerActions = trainer && (planned || temporarilyBlocked || inProgress || (done && !session.evaluatedAt))
  const canCheckPlan = !readOnly && session?.planId != null && (needsTrainerActions || (role === 'CLUB_MANAGER' && planned))
  const plan = useApiQuery(getTrainingPlan, token, { enabled: canCheckPlan, id: session?.planId, size: refreshKey })
  const trainerId = plan.data?.trainerId
  const responsible = trainer && canCheckPlan && sameTrainingId(trainerId, userId)
  const health = useApiQuery(getHorseFitness, token, { enabled: role !== 'HORSE_OWNER' && (planned || temporarilyBlocked || inProgress), id: session?.horseId, size: refreshKey, keepPreviousData: true })
  const { reload: reloadHealth } = health
  const { reload: reloadSession } = detail
  useEffect(() => {
    function refresh() { reloadSession(); reloadHealth() }
    window.addEventListener('focus', refresh)
    const interval = (planned || inProgress) && window.setInterval(() => {
      if (!document.hidden) reloadHealth()
    }, 30000)
    return () => {
      window.removeEventListener('focus', refresh)
      window.clearInterval(interval)
    }
  }, [reloadSession, reloadHealth, planned, inProgress])
  const blocked = health.data ? trainingRestriction(health.data, session?.intensity) : ''
  const completionBlock = health.data ? trainingRestriction(health.data, session?.intensity, 'complete') : ''
  const today = getOwnerToday()
  const canComplete = !readOnly && !detail.loading && !health.loading && !detail.error && Boolean(health.data) && !completionBlock && !health.error
    && (inProgress || session.sessionDate < today)
    && canCompleteTrainingSession(session, role, userId, trainerId, today)
  const { exercise, load } = readSessionVolume(session?.volume)
  const showResults = role !== 'HORSE_OWNER' || Boolean(session?.evaluatedAt)
  const vitals = saved?.type === 'vitals' ? saved.result : session
  const vitalsRecordedAt = vitals?.vitalsRecordedAt ?? vitals?.recordedAt
  const hasVitals = vitalsConflict || saved?.type === 'vitals' || session?.vitalsRecordedAt != null
  const future = session?.sessionDate > today
  const healthException = !health.error && Boolean(health.data?.trainingLocked || blocked)
  const canCancel = responsible && (inProgress ? healthException : (planned || temporarilyBlocked) && (future || healthException))

  const canAssignGroom = planned && session.sessionDate >= today && !readOnly && trainer && !detail.loading && !detail.error
    && assignedHorseIds?.has(String(session.horseId))
  const canEvaluate = responsible && canEvaluateTrainingSession(session)
  const needsVitals = done && !readOnly && role === 'VETERINARIAN' && !hasVitals
  const canRecordVitals = needsVitals && (session.intensity === 'LIGHT' || isWithinSessionHours(session, 24))
  const actions = [
    planned && future && !readOnly && canScheduleTrainingSession(plan.data, role, userId, today) && 'edit',
    canAssignGroom && 'assignGroom',
    planned && (responsible || groom) && health.data && !health.loading && !health.error && !blocked && session.sessionDate === today && 'start',
    canComplete && 'complete',
    canCancel && 'cancel',
    canEvaluate && 'evaluate',
    canRecordVitals && 'vitals',
  ].filter(Boolean)

  function handleVitalsConflict() {
    setVitalsConflict(true)
    setAction('')
    reloadSession()
  }

  function handleSaved(result) {
    setSaved({ type: action, session: action === 'vitals' ? session : result, result })
    setAction('')
    if (onDone) onDone(result, { created: false })
    else detail.reload()
  }

  const videos = showResults ? (session?.videoUrls ?? []).map(safeVideoLink).filter(Boolean) : []

  return (
    <section className="training-panel training-session-panel" aria-labelledby="training-session-title">
      <header className="training-session-heading">
        <div>
          <h2 id="training-session-title">{session?.horseName || 'Chi tiết buổi tập'}</h2>
          {session && <p>{session.horseCode} · {formatDate(session.sessionDate)} · {sessionTimeRange(session) || 'Chưa có giờ'}</p>}
        </div>
        <button className="training-button" type="button" onClick={onBack}>Quay lại</button>
      </header>
      <QueryFeedback query={detail} loadingText="Đang tải buổi tập…" />
      {noAssignment && <p className="training-session-empty" role="status">Buổi tập này không còn được giao cho bạn.</p>}
      {session && (
        <>
          {inProgress && !blocked && (
            <Suspense fallback={<p role="status">Đang dựng trường đua…</p>}>
              <TrainingTrack horseName={session.horseName} />
            </Suspense>
          )}
          <dl className="training-session-details">
            <div><dt>Trạng thái</dt><dd>{planned && blocked
              ? <span className="training-session-status" data-status="CANCELED">Tạm chặn</span>
              : <SessionStatus session={session} />}</dd></div>
            <div><dt>Loại bài tập</dt><dd>{exerciseLabels[exercise] || '—'}</dd></div>
            <div><dt>Cường độ</dt><dd>{session.intensityName || intensityLabels[session.intensity]}</dd></div>
            <div><dt>Cự ly dự kiến</dt><dd>{dateNumber.format(session.distanceM)} m</dd></div>
            <div><dt>Mặt sân</dt><dd>{session.surfaceName || surfaceLabels[session.surface]}</dd></div>
            <div><dt>Khối lượng dự kiến</dt><dd>{load || '—'}</dd></div>
            {role === 'HEAD_TRAINER' && <div><dt>Nhân viên chăm ngựa</dt><dd>{session.groomName || 'Chưa phân công'}</dd></div>}
            {session.completedAt && <div><dt>Hoàn thành lúc</dt><dd>{dateTime(session.completedAt)}</dd></div>}
            {showResults && session.rating != null && <div><dt>Điểm đánh giá</dt><dd>{session.rating} / 5</dd></div>}
            {showResults && session.trainerComment && <div className="training-session-wide"><dt>Nhận xét của HLV</dt><dd>{session.trainerComment}</dd></div>}
            {done && !showResults && <div><dt>Kết quả</dt><dd>Chờ HLV đánh giá</dd></div>}
            {session.canceledAt && <div><dt>Thời gian hủy</dt><dd>{dateTime(session.canceledAt)}</dd></div>}
            {session.canceledByName && <div><dt>Người hủy</dt><dd>{session.canceledByName}</dd></div>}
            {session.cancelReason && <div className="training-session-wide"><dt>{temporarilyBlocked ? 'Lý do tạm chặn' : 'Lý do hủy'}</dt><dd>{session.cancelReason}</dd></div>}
            {showResults && session.videosLocked && <div className="training-session-wide"><dt>Video buổi tập</dt><dd>Buổi tập có video đánh giá. Video chỉ dành cho gói Nâng cao, hãy nâng gói để xem.</dd></div>}
            {videos.length > 0 && <div className="training-session-wide"><dt>Video buổi tập</dt><dd><ul>{videos.map((url, index) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{'Video ' + (index + 1)}</a></li>)}</ul></dd></div>}
          </dl>
          {done && showResults && (vitals?.heartRateBpm != null || vitals?.temperatureC != null || vitals?.speedKmh != null || vitals?.vitalsRecordedAt) && (
            <section className="training-distance" aria-label="Sinh hiệu sau buổi tập">
              <h3>Sinh hiệu sau buổi tập</h3>
              {vitalsRecordedAt && <small>Ghi nhận lúc {dateTime(vitalsRecordedAt)}</small>}
              <p>{[
                vitals.heartRateBpm != null && `Nhịp tim ${dateNumber.format(vitals.heartRateBpm)} bpm`,
                vitals.temperatureC != null && `Thân nhiệt ${dateNumber.format(vitals.temperatureC)} °C`,
                vitals.respiratoryRate != null && `Nhịp thở ${dateNumber.format(vitals.respiratoryRate)} lần/phút`,
                vitals.weightKg != null && `Cân nặng ${dateNumber.format(vitals.weightKg)} kg`,
                vitals.speedKmh != null && `Vận tốc ${dateNumber.format(vitals.speedKmh)} km/h`,
              ].filter(Boolean).join(' · ')}</p>
            </section>
          )}
          {saved && <p className="training-notice training-session-feedback" role="status">
            {{
              assignGroom: saved.result?.groomName ? `Đã phân công cho ${saved.result.groomName}.` : 'Đã lưu phân công.',
              complete: 'Đã xác nhận hoàn thành buổi tập.',
              evaluate: 'Đã lưu đánh giá buổi tập.',
              vitals: 'Đã lưu sinh hiệu.',
            }[saved.type] || 'Đã cập nhật buổi tập.'}
            {saved.type === 'vitals' && saved.result.alerts?.length > 0 && ' Đã tạo ' + saved.result.alerts.length + ' cảnh báo vượt ngưỡng.'}
          </p>}
          {saved?.type === 'vitals' && <Warnings messages={saved.result.alerts?.map((alert) =>
            `${alert.metricName} · ${alert.value} ${alert.unit} (ngưỡng ${alert.threshold} ${alert.unit})`)} />}
          <Warnings messages={saved?.session?.warnings} />
          {canCheckPlan && <QueryFeedback query={plan} loadingText="Đang tải thông tin giáo án…" />}
          {((planned && !health.data) || health.error) && <QueryFeedback query={health} loadingText="Đang kiểm tra điều kiện tập…" />}
          {planned && blocked && <p className="training-error" role="alert">{blocked}</p>}
          {inProgress && completionBlock && <p className="training-error" role="alert">{completionBlock} HLV phụ trách cần dừng buổi và ghi lý do hủy.</p>}
          {inProgress && blocked && !completionBlock && <p className="training-session-feedback" role="status">
            Ngựa đang được theo dõi. Nếu đã tập xong, có thể xác nhận hoàn thành. HLV phụ trách có thể hủy buổi khi cần.
          </p>}
          {planned && (responsible || groom) && session.sessionDate > today && <p className="training-session-feedback">Có thể xác nhận đã tập từ ngày tập.</p>}
          {done && responsible && !session.evaluatedAt && !canEvaluate && <p className="training-session-feedback">Đã quá hạn 48 giờ để ghi đánh giá.</p>}
          {vitalsConflict && <p className="training-session-feedback" role="alert">Buổi tập này đã có sinh hiệu. Không thể nhập lần hai.</p>}
          {needsVitals && !canRecordVitals && <p className="training-session-feedback">Đã quá hạn 24 giờ để nhập sinh hiệu cho buổi Vừa hoặc Nặng.</p>}
          {groom && !readOnly && <QueryFeedback query={reportableHorses} loadingText="Đang kiểm tra quyền báo bác sĩ…" />}
          {groom && reportableHorses.data && !reportableHorses.error && !canReport &&
            <p className="training-session-feedback">Bạn có thể báo bác sĩ khi là người phụ trách hoặc đang trực thay cho ngựa hôm nay.</p>}
          {action && actions.includes(action) ? (
            <SessionActionForm role={role} key={action} action={action} session={session} plan={plan.data} token={token} onClose={() => setAction('')} onSaved={handleSaved} onVitalsConflict={handleVitalsConflict} />
          ) : (actions.length > 0 || onHorse || canReport) && (
            <div className="training-session-actions training-session-footer">
              {actions.map((item) => <button type="button" className="training-button" key={item} onClick={() => setAction(item)}>{item === 'cancel' && inProgress ? 'Dừng và hủy buổi' : actionLabels[item]}</button>)}
              {onHorse && <button type="button" className="training-button" onClick={() => onHorse(session.horseId)}>Xem thể trạng</button>}
              {canReport && <a className="training-button" href={groomIncidentReportPath(session.horseId)}>Báo bác sĩ</a>}
            </div>
          )}
        </>
      )}
    </section>
  )
}

function CreateSession({ role, token, plan, onBack, onDone }) {
  const [saved, setSaved] = useState(null)
  return (
    <section className="training-panel training-session-panel" aria-labelledby="training-new-session-title">
      <header className="training-session-heading">
        <div>
          <h2 id="training-new-session-title">Lên lịch cho {plan.horseName}</h2>
          <p>{plan.templateName} · {formatDate(plan.startDate)} đến {formatDate(plan.endDate)}</p>
        </div>
      </header>
      {saved ? (
        <div className="training-session-feedback">
          <p className="training-notice" role="status">Đã lên lịch buổi tập ngày {formatDate(saved.sessionDate)}.</p>
          <Warnings messages={saved.warnings} />
          <button className="training-button training-button-primary" type="button" onClick={() => onDone(saved, { created: true })}>Xem buổi tập</button>
        </div>
      ) : (
        <SessionActionForm role={role} action="create" token={token} plan={plan} onClose={onBack} onSaved={(result) => {
          if (result.warnings?.length) setSaved(result)
          else onDone(result, { created: true })
        }} />
      )}
    </section>
  )
}

export default function TrainingSchedule({ page, setPage, token, ownerHorseId, role, userId, horseIds, assignedHorseIds, sessionId, initialAction, onSession, onBack, planToSchedule, onDone, onHorse, refreshKey, readOnly = false }) {
  const [date, setDate] = useState(getOwnerToday)
  if (planToSchedule && !readOnly && canScheduleTrainingSession(planToSchedule, role, userId, getOwnerToday())) {
    return <CreateSession role={role} key={planToSchedule.id} plan={planToSchedule} token={token} onBack={onBack} onDone={onDone} />
  }
  if (sessionId != null) {
    return <SessionDetail key={sessionId} sessionId={sessionId} initialAction={initialAction} token={token} role={role} userId={userId} assignedHorseIds={assignedHorseIds} readOnly={readOnly} onBack={onBack} onDone={onDone} onHorse={onHorse} refreshKey={refreshKey} />
  }
  if (role === 'HORSE_OWNER') return ownerHorseId ? <OwnerSessions page={page} setPage={setPage} key={ownerHorseId} token={token} horseId={ownerHorseId} onSession={onSession} /> : null
  return <SessionList token={token} role={role} userId={userId} horseIds={horseIds} date={date} onDate={setDate} onSession={onSession} refreshKey={refreshKey} />
}
