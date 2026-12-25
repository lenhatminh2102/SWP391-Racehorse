import DeleteTrainerRecord from './DeleteTrainerRecord.jsx'
import { deleteTrainingSession } from '../../../client-api/trainingService.js'
import { useEffect, useRef, useState } from 'react'
import HorseServicePackage from '../../components/ui/HorseServicePackage.jsx'
import { useTrainingRefresh } from './useTrainingRefresh.js'
import { getHorseFitness, getTrainingPlan, getTrainingSession, listTrainingSessions, listTrainingCancelRequests } from '../../../client-api/trainingService.js'
import { getHorse } from '../../../client-api/horseService.js'
import SessionSimulation from './SessionSimulation.jsx'
import { listReportableHorses } from '../../../client-api/incidentService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { groomIncidentReportPath } from '../../routes/workspaceRoutes.js'
import { useTrainingRules } from './trainingConfig.js'
import { startWindowMessage, canCompleteTrainingSession, canEvaluateTrainingSession, canScheduleTrainingSession, canRequestTrainingCancellation, hasTrainingShiftStarted, sessionTimeRange, exerciseLabels, readSessionVolume, sameTrainingId, trainingRestriction } from './trainingRules.js'
import { vitalsLabels, surfaceLabels, intensityLabels, actionLabels, dateNumber, formatDate } from './sessionFormat.js'
import { QueryFeedback, SessionStatus } from './SessionFeedback.jsx'
import { OwnerSessions, SessionList } from './TrainingSessionLists.jsx'
import SessionActionForm from './SessionActionForm.jsx'

import './TrainingSchedule.css'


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

function Warnings({ messages, details }) {
  const { intensityMixWarning } = useTrainingRules()
  if (!messages?.length) return null
  return <div className="training-session-warnings" role="status">
    <strong>Lưu ý sau khi lưu</strong>
    <ul>{messages.map((warning, index) => {
      const detail = details?.[index]
      const mix = detail?.code === 'INTENSITY_MIX_OFF' && detail.data
      return <li key={warning}>
        {mix && intensityMixWarning
          ? `${intensityLabels[mix.intensity]} · Hiện tại ${mix.actualPct}%, mục tiêu ${mix.targetPct}%. Cảnh báo khi có từ ${intensityMixWarning.minSessions} buổi và lệch quá ${intensityMixWarning.maxDeviationPct} điểm phần trăm.`
          : warning}
      </li>
    })}</ul>
  </div>
}

// A substitute may only be assigned on the session day. The day board checks that assignment.
async function getAssignedDaySession({ token, signal, id, search }) {
  const sessions = await listTrainingSessions({ token, signal, date: search })
  const item = sessions.find(row => sameTrainingId(row.id, id))
  if (!item) throw Object.assign(new Error('Buổi tập không còn trong lịch được giao ngày này.'), { status: 404 })
  return item
}

function SessionDetail({ token, sessionId, sessionDate, role, userId, readOnly, onBack, onDone, onHorse, refreshKey, initialAction }) {
  const rules = useTrainingRules()
  const today = getOwnerToday()
  const groom = role === 'GROOM'
  const assignedDay = groom && /^\d{4}-\d{2}-\d{2}$/.test(sessionDate) && sessionDate !== today ? sessionDate : undefined
  const detail = useApiQuery(assignedDay ? getAssignedDaySession : getTrainingSession, token, { id: sessionId, search: assignedDay, size: refreshKey, keepPreviousData: true, retainOnFailure: true })
  const simulation = useRef(null)
  // Keep the active staff session addressable on refresh without adding history entries.
  useEffect(() => {
    if (readOnly) return
    const url = new URL(window.location.href)
    url.searchParams.set('sessionId', sessionId)
    if (assignedDay) url.searchParams.set('sessionDate', assignedDay)
    window.history.replaceState(window.history.state, '', url)
    return () => {
      const current = new URL(window.location.href)
      if (current.pathname === url.pathname && current.searchParams.get('sessionId') === String(sessionId)) {
        current.searchParams.delete('sessionId')
        if (assignedDay) current.searchParams.delete('sessionDate')
        window.history.replaceState(window.history.state, '', current)
      }
    }
  }, [sessionId, readOnly, assignedDay])
  const [action, setAction] = useState(initialAction)
  const [saved, setSaved] = useState(null)
  const [vitalsConflict, setVitalsConflict] = useState(false)
  const [sessionConflict, setSessionConflict] = useState('')
  const currentSession = detail.loading && saved && (!detail.data || detail.data === saved.previous)
    ? saved.session : detail.data
  const noAssignment = groom && currentSession && !sameTrainingId(currentSession.groomId, userId)
  const session = noAssignment ? null : currentSession
  const reportableHorses = useApiQuery(listReportableHorses, token, { enabled: groom && !readOnly && Boolean(session) })
  const canReport = !reportableHorses.error && reportableHorses.data?.some((horse) => sameTrainingId(horse.id, session?.horseId))
  const planned = session?.status === 'PLANNED'
  const temporarilyBlocked = session?.status === 'BLOCKED'
  const inProgress = session?.status === 'IN_PROGRESS'
  const done = session?.status === 'DONE'
  const trainer = role === 'HEAD_TRAINER'
  const checkTrainer = trainer && !readOnly && Boolean(session?.horseId)
  const assignment = useApiQuery(getHorse, token, {
    enabled: checkTrainer, id: session?.horseId, keepPreviousData: true, retainOnFailure: true,
  })
  const canCheckPlan = trainer && !readOnly && session?.planId != null && planned
  const plan = useApiQuery(getTrainingPlan, token, { enabled: canCheckPlan, id: session?.planId, size: refreshKey })
  const trainerId = assignment.data?.trainerId
  const responsible = checkTrainer && sameTrainingId(trainerId, userId)
  const checkHealth = !readOnly && !(assignedDay > today) && (planned || temporarilyBlocked || inProgress)
  const health = useApiQuery(getHorseFitness, token, { enabled: checkHealth, id: session?.horseId, size: refreshKey, keepPreviousData: true, retainOnFailure: true })
  const mayRequestCancellation = groom && !readOnly && canRequestTrainingCancellation(session, undefined, rules)
  const cancelRequests = useApiQuery(listTrainingCancelRequests, token, { enabled: mayRequestCancellation, search: 'PENDING', keepPreviousData: true, retainOnFailure: true })
  const pendingCancellation = cancelRequests.data?.some((request) => sameTrainingId(request.sessionId, sessionId))
  const { reload: reloadSession } = detail
  useTrainingRefresh(() => {
    if (!detail.loading) reloadSession()
    if (checkTrainer && !assignment.loading) assignment.reload()
    if (checkHealth && !health.loading) health.reload()
    if (mayRequestCancellation && !cancelRequests.loading) cancelRequests.reload()
  }, !readOnly && (planned || temporarilyBlocked || inProgress))
  const blocked = health.data ? trainingRestriction(health.data, session?.intensity, 'start', planned ? session?.sessionDate : today) : ''
  const completionBlock = health.data ? trainingRestriction(health.data, session?.intensity, 'complete') : ''
  const stale = assignment.stale || detail.stale || health.stale || (mayRequestCancellation && cancelRequests.stale)
  const canComplete = !readOnly && Boolean(health.data) && !completionBlock
    && canCompleteTrainingSession(session, role, userId, trainerId, today)
  const { exercise, load } = readSessionVolume(session)
  const showResults = role !== 'HORSE_OWNER' || Boolean(session?.evaluatedAt)
  const vitals = saved?.type === 'vitals' ? saved.result : session
  const vitalsRecordedAt = vitals?.vitalsRecordedAt ?? vitals?.recordedAt
  const hasVitals = vitalsConflict || saved?.type === 'vitals' || session?.vitalsStatus === 'RECORDED' || session?.vitalsRecordedAt != null
  const vitalsStatus = hasVitals ? 'RECORDED' : session?.vitalsStatus
  const shiftStarted = hasTrainingShiftStarted(session, undefined, rules)
  const windowMessage = planned && session.sessionDate === today && startWindowMessage(session, role, rules)
  const healthException = Boolean(health.data?.trainingLocked || blocked)
  const canCancel = responsible && (inProgress ? healthException : (planned || temporarilyBlocked) && (!shiftStarted || healthException))

  const canEvaluate = responsible && canEvaluateTrainingSession(session)
  const needsVitals = done && !readOnly && role === 'VETERINARIAN' && !hasVitals
  const canRecordVitals = needsVitals && ['PENDING', 'NOT_REQUIRED'].includes(vitalsStatus)
  const expiredVitals = needsVitals && vitalsStatus === 'OVERDUE'
  const simulationAccess = responsible || (groom && !noAssignment) || ['VETERINARIAN', 'CLUB_MANAGER'].includes(role)
  const actions = [
    planned && health.data && !health.data.trainingLocked && !shiftStarted && !readOnly && canScheduleTrainingSession(plan.data, role, userId, today, undefined, rules) && 'edit',
    mayRequestCancellation && cancelRequests.data && (!cancelRequests.loading || action === 'requestCancel')
      && !pendingCancellation && !sessionConflict && 'requestCancel',
    !readOnly && planned && (responsible || groom) && health.data && !blocked && !windowMessage && session.sessionDate === today && 'start',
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

  function refreshAfterConflict(message) {
    setSessionConflict(message)
    setAction('')
    reloadSession()
    if (mayRequestCancellation) cancelRequests.reload()
  }

  function handleSaved(result, { autoStart }) {
    setSessionConflict('')
    if (action === 'requestCancel') {
      setAction('')
      cancelRequests.reload()
      return
    }
    setSaved({ type: action, autoStart, previous: detail.data, session: action === 'vitals' ? session : result, result })
    setAction('')
    if (onDone) onDone(result, { created: false })
    else detail.reload()
  }

  const videosLocked = role === 'HORSE_OWNER' && showResults && session?.videosLocked === true
  const videos = showResults && !session?.videosLocked ? (session?.videoUrls ?? []).map(safeVideoLink).filter(Boolean) : []

  return (
    <section className="training-panel training-session-panel" aria-labelledby="training-session-title">
      <header className="training-session-heading">
        <div>
          <h2 id="training-session-title">{session?.horseName || 'Chi tiết buổi tập'}</h2>
          {session && <p>{session.horseCode} · {formatDate(session.sessionDate)} · {sessionTimeRange(session, rules) || 'Chưa có giờ'}</p>}
          {session && <HorseServicePackage full token={token} horseId={session.horseId} />}
        </div>
        <button className="training-button" type="button" onClick={onBack}>Quay lại</button>
      </header>
      <QueryFeedback query={detail} loadingText="Đang tải buổi tập…" />
      {noAssignment && <p className="training-session-empty" role="status">Buổi tập này không còn được giao cho bạn.</p>}
      {session && (
        <>
          {simulationAccess && !readOnly && !planned && (
            <SessionSimulation key={session.id + session.status} ref={simulation} session={session} fitness={health.data} token={token} userId={userId}
              reviewing={action === 'complete' && canComplete}
              canWrite={inProgress && (responsible || groom) && !blocked && !stale && !!health.data}
              autoStart={saved?.autoStart} blocked={Boolean(blocked || stale)} />
          )}
          <dl className="training-session-details">
            <div><dt>Trạng thái</dt><dd>{planned && blocked
              ? <span className="training-session-status" data-status="CANCELED">Tạm chặn</span>
              : <SessionStatus session={session} />}</dd></div>
            <div><dt>Loại bài tập</dt><dd>{exerciseLabels[exercise] || 'Chưa ghi nhận'}</dd></div>
            <div><dt>Cường độ</dt><dd>{session.intensityName || intensityLabels[session.intensity]}</dd></div>
            <div><dt>Cự ly dự kiến</dt><dd>{dateNumber.format(session.distanceM)} m</dd></div>
            <div><dt>Mặt sân</dt><dd>{session.surfaceName || surfaceLabels[session.surface]}</dd></div>
            <div><dt>Khối lượng dự kiến</dt><dd>{load || '—'}</dd></div>
            {['HEAD_TRAINER', 'CLUB_MANAGER', 'GROOM'].includes(role) && <div><dt>Nhân viên chăm ngựa</dt><dd>{session.groomName || 'Chưa phân công'}</dd></div>}
            {session.completedAt && <div><dt>Xác nhận hoàn thành lúc</dt><dd>{dateTime(session.completedAt)}</dd></div>}
            {role !== 'HORSE_OWNER' && session.completedByName && <div><dt>Người xác nhận</dt><dd>{session.completedByName}</dd></div>}
            {role !== 'HORSE_OWNER' && session.completionNote && <div className="training-session-wide"><dt>Ghi chú thể trạng</dt><dd>{session.completionNote}</dd></div>}
            {done && showResults && vitalsLabels[vitalsStatus] && <div><dt>Sinh hiệu</dt><dd>{vitalsLabels[vitalsStatus]}</dd></div>}
            {done && showResults && session.vitalsDeadline && !hasVitals && <div><dt>Hạn nhập sinh hiệu</dt><dd>{dateTime(session.vitalsDeadline)}</dd></div>}
            {showResults && session.rating != null && <div><dt>Điểm đánh giá</dt><dd>{session.rating} / 5</dd></div>}
            {showResults && session.trainerComment && <div className="training-session-wide"><dt>Nhận xét của HLV</dt><dd>{session.trainerComment}</dd></div>}
            {done && !showResults && <div><dt>Kết quả</dt><dd>Chờ HLV đánh giá</dd></div>}
            {session.canceledAt && <div><dt>Thời gian hủy</dt><dd>{dateTime(session.canceledAt)}</dd></div>}
            {session.canceledByName && <div><dt>Người hủy</dt><dd>{session.canceledByName}</dd></div>}
            {session.cancelReason && <div className="training-session-wide"><dt>{temporarilyBlocked ? 'Lý do tạm chặn' : 'Lý do hủy'}</dt><dd>{session.cancelReason}</dd></div>}
            {videosLocked && <div className="training-session-wide"><dt>Video buổi tập · Đã khóa</dt><dd>Buổi tập có video đánh giá. Hãy nâng lên gói Nâng cao để xem.</dd></div>}
            {videos.length > 0 && <div className="training-session-wide"><dt>Video buổi tập</dt><dd><ul>{videos.map((url, index) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{'Video ' + (index + 1)}</a></li>)}</ul></dd></div>}
          </dl>
          {done && showResults && (vitals?.heartRateBpm != null || vitals?.temperatureC != null || vitals?.speedKmh != null || vitals?.respiratoryRate != null || vitals?.weightKg != null || vitals?.vitalsRecordedAt) && (
            <section className="training-distance" aria-label="Sinh hiệu sau buổi tập">
              <h3>Sinh hiệu thực đo sau buổi tập</h3>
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
              complete: 'Đã xác nhận hoàn thành buổi tập.',
              evaluate: 'Đã lưu đánh giá buổi tập.',
              vitals: 'Đã lưu sinh hiệu.',
            }[saved.type] || 'Đã cập nhật buổi tập.'}
            {saved.type === 'vitals' && saved.result.alerts?.length > 0 && ' Đã tạo ' + saved.result.alerts.length + ' cảnh báo vượt ngưỡng.'}
          </p>}
          {saved?.type === 'vitals' && <Warnings messages={saved.result.alerts?.map((alert) =>
            `${alert.metricName} · ${alert.value} ${alert.unit} (ngưỡng ${alert.threshold} ${alert.unit})`)} />}
          <Warnings messages={saved?.session?.warnings} details={saved?.session?.warningDetails} />
          {checkTrainer && <QueryFeedback query={assignment} loadingText="Đang kiểm tra HLV phụ trách…" />}
          {canCheckPlan && <QueryFeedback query={plan} loadingText="Đang tải thông tin giáo án…" />}
          {!readOnly && ((planned && !health.data) || health.error) && <QueryFeedback query={health} loadingText="Đang kiểm tra điều kiện tập…" />}
          {windowMessage && <p className="training-session-feedback" role="status">{windowMessage}</p>}
          {(planned || temporarilyBlocked) && blocked && <p className="training-error" role="alert">{blocked}</p>}
          {inProgress && completionBlock && <p className="training-error" role="alert">{completionBlock} HLV phụ trách cần dừng buổi và ghi lý do hủy.</p>}
          {inProgress && blocked && !completionBlock && <p className="training-session-feedback" role="status">
            Ngựa đang được theo dõi. Nếu đã tập xong, có thể xác nhận hoàn thành. HLV phụ trách có thể hủy buổi khi cần.
          </p>}
          {planned && !blocked && (responsible || groom) && session.sessionDate > today && <p className="training-session-feedback">Chỉ có thể bắt đầu vào ngày đã lên lịch.</p>}
          {done && responsible && !session.evaluatedAt && !canEvaluate && <p className="training-session-feedback">Đã quá hạn 48 giờ để ghi đánh giá.</p>}
          {vitalsConflict && <p className="training-session-feedback" role="alert">Buổi tập này đã có sinh hiệu. Không thể nhập lần hai.</p>}
          {expiredVitals && <p className="training-session-feedback">Đã quá hạn 24 giờ để nhập sinh hiệu cho buổi này.</p>}
          {mayRequestCancellation && <QueryFeedback query={cancelRequests} loadingText="Đang kiểm tra yêu cầu hủy…" />}
          {pendingCancellation && <p className="training-session-feedback" role="status">Yêu cầu hủy đã gửi, đang chờ HLV xử lý.</p>}
          {sessionConflict && !pendingCancellation && <div className="training-session-feedback" role="alert">
            <p className="training-error">{sessionConflict}</p>
            <button type="button" className="training-button" onClick={() => refreshAfterConflict('')}>Kiểm tra lại</button>
          </div>}
          {groom && !readOnly && <QueryFeedback query={reportableHorses} loadingText="Đang kiểm tra quyền báo bác sĩ…" />}
          {groom && reportableHorses.data && !reportableHorses.error && !canReport &&
            <p className="training-session-feedback">Bạn có thể báo bác sĩ khi là người phụ trách hoặc đang trực thay cho ngựa hôm nay.</p>}
          {stale && <p className="training-session-feedback" role="status">Dữ liệu chưa được cập nhật. Hãy tải lại thành công trước khi lưu.</p>}
          {action && actions.includes(action) ? (
            <SessionActionForm stale={stale} key={action} action={action} session={session} plan={plan.data} token={token} onClose={() => setAction('')} onSaved={handleSaved} onVitalsConflict={handleVitalsConflict}
              simulation={simulation} onSessionConflict={refreshAfterConflict} />
          ) : (actions.length > 0 || onHorse || canReport) && (
            <div className="training-session-actions training-session-footer">
              {actions.map((item) => <button type="button" className="training-button" disabled={stale} key={item} onClick={() => setAction(item)}>{item === 'cancel' && inProgress ? 'Dừng và hủy buổi' : actionLabels[item]}</button>)}
              {responsible && planned && !shiftStarted &&
                <DeleteTrainerRecord label="Xóa buổi tập" subject={session.horseName + ' · ' + session.sessionDate}
                  token={token} id={session.id} remove={deleteTrainingSession} onDeleted={onBack} disabled={stale} />}
              {onHorse && <button type="button" className="training-button" onClick={() => onHorse(session.horseId)}>Xem thể trạng</button>}
              {canReport && <a className="training-button" href={groomIncidentReportPath(session.horseId)}>Báo sự cố sức khỏe</a>}
            </div>
          )}
        </>
      )}
    </section>
  )
}

function CreateSession({ token, plan, onBack, onDone }) {
  const [saved, setSaved] = useState(null)
  const current = useApiQuery(getTrainingPlan, token, { id: plan.id, enabled: !saved, keepPreviousData: true })
  const health = useApiQuery(getHorseFitness, token, { id: plan.horseId, enabled: !saved, keepPreviousData: true })
  useTrainingRefresh(() => {
    if (!saved && !current.loading) current.reload()
    if (!saved && !health.loading) health.reload()
  }, !saved)
  const blocked = current.data?.status === 'CLOSED'
    ? 'Giáo án đã đóng. Hãy quay lại danh sách giáo án.'
    : health.data && trainingRestriction(health.data, 'LIGHT', 'chooseDate')
  if (!saved && (blocked || !current.data || !health.data)) return <section className="training-panel">
    {blocked && <p className="training-error" role="alert">{blocked}</p>}
    <QueryFeedback query={current} loadingText="Đang kiểm tra giáo án…" />
    <QueryFeedback query={health} loadingText="Đang kiểm tra khóa huấn luyện…" />
    <button type="button" className="training-button" onClick={onBack}>Quay lại</button>
  </section>
  return (
    <section className="training-panel training-session-panel" aria-labelledby="training-new-session-title">
      <header className="training-session-heading">
        <div>
          <h2 id="training-new-session-title">Lên lịch cho {plan.horseName}</h2>
          <HorseServicePackage full token={token} horseId={plan.horseId} />
          <p>{plan.name || plan.templateName} · {formatDate(plan.startDate)} đến {formatDate(plan.endDate)}</p>
        </div>
      </header>
      {saved ? (
        <div className="training-session-feedback">
          <p className="training-notice" role="status">Đã lên lịch buổi tập ngày {formatDate(saved.sessionDate)}.</p>
          <Warnings messages={saved.warnings} details={saved.warningDetails} />
          <button className="training-button training-button-primary" type="button" onClick={() => onDone(saved, { created: true })}>Xem buổi tập</button>
        </div>
      ) : (
        <SessionActionForm action="create" token={token} plan={plan} onClose={onBack} onSaved={(result) => {
          if (result.warnings?.length) setSaved(result)
          else onDone(result, { created: true })
        }} />
      )}
    </section>
  )
}

export default function TrainingSchedule({ page, setPage, token, ownerHorseId, role, userId, horseIds, sessionId, sessionDate, initialAction, onSession, onBack, planToSchedule, onDone, onHorse, refreshKey, readOnly = false }) {
  const rules = useTrainingRules()
  const [date, setDate] = useState(getOwnerToday)
  if (planToSchedule && !readOnly && canScheduleTrainingSession(planToSchedule, role, userId, getOwnerToday(), undefined, rules)) {
    return <CreateSession key={planToSchedule.id} plan={planToSchedule} token={token} onBack={onBack} onDone={onDone} />
  }
  if (sessionId != null) {
    return <SessionDetail key={sessionId} sessionId={sessionId} sessionDate={sessionDate} initialAction={initialAction} token={token} role={role} userId={userId} readOnly={readOnly} onBack={onBack} onDone={onDone} onHorse={onHorse} refreshKey={refreshKey} />
  }
  if (role === 'HORSE_OWNER') return ownerHorseId ? <OwnerSessions page={page} setPage={setPage} key={ownerHorseId} token={token} horseId={ownerHorseId} onSession={onSession} /> : null
  return <SessionList token={token} role={role} userId={userId} horseIds={horseIds} date={date} onDate={setDate} onSession={onSession} refreshKey={refreshKey} />
}
