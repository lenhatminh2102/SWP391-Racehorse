import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  assignTrainingGroom, cancelTrainingSession, completeTrainingSession, createTrainingSession, startTrainingSession,
  evaluateTrainingSession, getHorseFitness, getTrainingDashboard, getTrainingPlan, getTrainingSession, listTrainingSessions,
  listTrainingGrooms, recordTrainingVitals, updateTrainingSession,
} from '../../../api/trainingService.js'
import { useResource } from '../operations/resources.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { checkSchedule, buildTrainingSessionRequest, canCompleteTrainingSession, canEvaluateTrainingSession, canScheduleTrainingSession, sessionTimeRange, exerciseLabels, formatTime, isWithinSessionHours, readSessionVolume, sameTrainingId, trainingRestriction } from './trainingRules.js'
import { trainingWeek } from './trainingWeek.js'
import './TrainingSchedule.css'

const TrainingTrack = lazy(() => import('./TrainingTrack.jsx'))

const surfaceLabels = { TURF: 'Cỏ', DIRT: 'Đất', SYNTHETIC: 'Tổng hợp', SAND: 'Cát' }
const intensityLabels = { LIGHT: 'Nhẹ', MEDIUM: 'Vừa', HEAVY: 'Nặng' }
const statusLabels = { PLANNED: 'Đã lên lịch', BLOCKED: 'Tạm chặn', IN_PROGRESS: 'Đang thực hiện', DONE: 'Đã hoàn thành', CANCELED: 'Đã hủy', MISSED: 'Bỏ lỡ' }
const actionLabels = {
  edit: 'Dời hoặc sửa lịch',
  assignGroom: 'Phân công nhân viên chăm ngựa',
  cancel: 'Hủy buổi tập',
  start: 'Bắt đầu buổi tập',
  complete: 'Xác nhận đã tập',
  evaluate: 'Ghi đánh giá',
  vitals: 'Nhập sinh hiệu',
}
const dateNumber = new Intl.NumberFormat('vi-VN')

function formatDate(date) {
  return date?.slice(0, 10).split('-').reverse().join('/') || 'Chưa có ngày'
}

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

function optionalNumber(form, name) {
  const value = form.get(name)
  return value ? Number(value) : null
}

function loadDay({ token, search, signal }) {
  return listTrainingSessions({ token, date: search, signal })
}

function QueryFeedback({ query, loadingText, errorText }) {
  if (query.loading) return <p className="training-session-feedback" role="status">{loadingText}</p>
  if (!query.error) return null
  return (
    <div className="training-session-feedback">
      <p className="training-error" role="alert">{errorText || query.error.message}</p>
      <button type="button" className="training-button" onClick={query.reload}>Thử lại</button>
    </div>
  )
}

function SessionStatus({ session }) {
  return <span className="training-session-status" data-status={session.status}>{session.statusName || statusLabels[session.status]}</span>
}

function SessionList({ token, role, userId, horseIds, date, onDate, onSession, refreshKey }) {
  const groom = role === 'GROOM'
  const board = useApiQuery(loadDay, token, { search: date, size: refreshKey })
  const restrictions = useApiQuery(getTrainingDashboard, token, { enabled: !groom, size: refreshKey })
  const { reload: reloadBoard } = board
  const { reload: reloadRestrictions } = restrictions
  useEffect(() => {
    function refresh() {
      reloadBoard()
      if (!groom) reloadRestrictions()
    }
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [groom, reloadBoard, reloadRestrictions])
  const sessions = board.data?.filter((session) => (!horseIds || horseIds.has(String(session.horseId)))
    && (!groom || sameTrainingId(session.groomId, userId)))
  const restrictedHorses = new Map(restrictions.data?.restrictedHorses?.map((horse) => [horse.id, horse]))

  return (
    <section className="training-panel training-session-panel" aria-labelledby="training-schedule-heading">
      <header className="training-session-heading">
        <div>
          <h2 id="training-schedule-heading">{horseIds && !groom ? 'Lịch tập của tôi' : 'Lịch tập trong ngày'}</h2>
        </div>
        <div className="training-session-actions">
          <label className="training-field">
            <span>Ngày xem lịch</span>
            <input type="date" value={date} onChange={(event) => { if (event.target.value) onDate(event.target.value) }} />
          </label>
          <button type="button" className="training-button" onClick={() => onDate(getOwnerToday())}>Hôm nay</button>
        </div>
      </header>
      <div className="training-week" role="group" aria-label="Chọn ngày trong tuần">
        {trainingWeek(date).map((day, index) => (
          <button type="button" key={day} onClick={() => onDate(day)} aria-pressed={date === day}
            aria-label={(index === 6 ? 'Chủ nhật' : 'Thứ ' + (index + 2)) + ' ngày ' + formatDate(day)}>
            <span>{index === 6 ? 'CN' : 'T' + (index + 2)}</span>
            <time dateTime={day}>{day.slice(-2)}</time>
          </button>
        ))}
      </div>
      <QueryFeedback query={board} loadingText="Đang tải lịch tập…" />
      {sessions?.length === 0 && <p className="training-session-empty" role="status">{groom ? 'Bạn chưa được giao buổi tập nào vào ngày' : 'Không có buổi tập ngày'} {formatDate(date)}.</p>}
      {sessions?.length > 0 && (
        <ol className="training-session-list">
          {sessions.map((session) => {
            const time = formatTime(session.startTime)
            const { exercise } = readSessionVolume(session.volume)
            const health = restrictedHorses.get(session.horseId)
            const blocked = session.status === 'PLANNED' && health && trainingRestriction(health, session.intensity)
            return (
              <li key={session.id} className="training-session-row">
                <time dateTime={session.sessionDate + (time ? 'T' + time : '')}>{sessionTimeRange(session) || 'Chưa có giờ'}</time>
                <div className="training-session-row-info">
                  <strong>{session.horseName}</strong>
                  <span>{[session.horseCode, exerciseLabels[exercise], session.surfaceName || surfaceLabels[session.surface], `${dateNumber.format(session.distanceM)} m`].filter(Boolean).join(' · ')}</span>
                  <span>{session.intensityName || intensityLabels[session.intensity]}</span>
                  {role === 'HEAD_TRAINER' && session.groomName && <span>Nhân viên chăm ngựa · {session.groomName}</span>}
                </div>
                {blocked ? <span className="training-session-status" data-status="CANCELED">Tạm chặn · {blocked}</span> : <SessionStatus session={session} />}
                <button className="training-button" type="button" onClick={() => onSession(session.id)} aria-label={'Xem buổi tập của ' + session.horseName + ' #' + session.id}>Xem buổi tập</button>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

function SessionFields({ session, plan }) {
  const today = getOwnerToday()
  const minDate = plan?.startDate > today ? plan.startDate : today
  const { exercise, load } = readSessionVolume(session?.volume)

  return (
    <div className="training-session-fields">
      <label className="training-field">
        <span>Ngày tập</span>
        <input name="sessionDate" type="date" min={minDate} max={plan?.endDate} defaultValue={session?.sessionDate || minDate} required />
      </label>
      <label className="training-field">
        <span>Loại bài tập</span>
        <select name="exercise" defaultValue={exercise} required>
          <option value="" disabled>Chọn loại bài tập</option>
          {Object.entries(exerciseLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="training-field">
        <span>Giờ bắt đầu</span>
        <input name="startTime" type="time" defaultValue={formatTime(session?.startTime)} required />
      </label>
      <label className="training-field">
        <span>Giờ kết thúc</span>
        <input name="endTime" type="time" defaultValue={formatTime(session?.endTime)} required />
      </label>
      <label className="training-field">
        <span>Cự ly (m)</span>
        <input name="distanceM" type="number" min="200" max="5000" step="1" defaultValue={session?.distanceM ?? ''} required />
      </label>
      <label className="training-field">
        <span>Mặt sân</span>
        <select name="surface" defaultValue={session?.surface || ''} required>
          <option value="" disabled>Chọn mặt sân</option>
          {Object.entries(surfaceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="training-field">
        <span>Cường độ</span>
        <select name="intensity" defaultValue={session?.intensity || ''} required>
          <option value="" disabled>Chọn cường độ</option>
          {Object.entries(intensityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="training-field">
        <span>Khối lượng bài tập</span>
        <input name="volume" maxLength={100} defaultValue={load} placeholder="3 lượt × 200 m hoặc 20 phút chạy" />
      </label>
    </div>
  )
}

function EvaluationFields() {
  return (
    <div className="training-session-fields">
      <label className="training-field">
        <span>Điểm đánh giá</span>
        <select name="rating" defaultValue="" required>
          <option value="" disabled>Chọn điểm từ 1 đến 5</option>
          {[1, 2, 3, 4, 5].map((value) => <option value={value} key={value}>{value} / 5</option>)}
        </select>
      </label>
      <label className="training-field training-session-wide">
        <span>Nhận xét</span>
        <textarea name="comment" rows="3" maxLength="1000" />
      </label>
      <label className="training-field training-session-wide">
        <span>Liên kết video</span>
        <textarea name="videoUrls" rows="3" maxLength="5010" aria-describedby="training-video-hint" />
        <small id="training-video-hint">Mỗi dòng một liên kết HTTP hoặc HTTPS, tối đa 10 liên kết.</small>
      </label>
    </div>
  )
}

function VitalsFields() {
  return (
    <div className="training-session-fields">
      <label className="training-field"><span>Nhịp tim (bpm)</span><input name="heartRateBpm" type="number" min="20" max="250" step="1" required /></label>
      <label className="training-field"><span>Thân nhiệt (°C)</span><input name="temperatureC" type="number" min="35" max="42" step="0.1" required /></label>
      <label className="training-field"><span>Nhịp thở (lần/phút)</span><input name="respiratoryRate" type="number" min="4" max="150" step="1" /></label>
      <label className="training-field"><span>Vận tốc (km/h)</span><input name="speedKmh" type="number" min="0.1" step="0.1" /></label>
      <label className="training-field"><span>Cân nặng (kg)</span><input name="weightKg" type="number" min="0.1" step="0.1" /></label>
    </div>
  )
}

async function checkHorse(token, horseId, intensity) {
  const fitness = await getHorseFitness({ token, id: horseId })
  const restriction = trainingRestriction(fitness, intensity)
  if (restriction) throw new Error(restriction)
}

async function sessionOperation(action, token, session, plan, form) {
  if (action === 'create' || action === 'edit') {
    const body = buildTrainingSessionRequest(form, session)
    const horseId = session?.horseId ?? plan.horseId
    await checkHorse(token, horseId, body.intensity)
    checkSchedule(await listTrainingSessions({ token, date: body.sessionDate }), { ...body, id: session?.id, horseId })
    if (action === 'edit') return updateTrainingSession({ token, id: session.id, body })
    return createTrainingSession({ token, planId: plan.id, body })
  }
  const options = { token, id: session.id }
  switch (action) {
    case 'assignGroom': {
      const groomId = Number(form.get('groomId'))
      if (!Number.isSafeInteger(groomId) || groomId < 1) throw new Error('Vui lòng chọn nhân viên chăm ngựa.')
      checkSchedule(await listTrainingSessions({ token, date: session.sessionDate }), { ...session, groomId })
      return assignTrainingGroom({ ...options, groomId })
    }
    case 'cancel': {
      const reason = form.get('reason').trim()
      if (!reason) throw new Error('Vui lòng nhập lý do hủy buổi tập.')
      return cancelTrainingSession({ ...options, body: { reason } })
    }
    case 'start':
      await checkHorse(token, session.horseId, session.intensity)
      return startTrainingSession(options)
    case 'complete':
      await checkHorse(token, session.horseId, session.intensity)
      return completeTrainingSession(options)
    case 'evaluate': {
      const videoUrls = [...new Set(form.get('videoUrls').split(/\r?\n/).map((line) => line.trim()).filter(Boolean))]
      if (videoUrls.length > 10 || videoUrls.some((url) => url.length > 500 || !safeVideoLink(url))) {
        throw new Error('Nhập tối đa 10 liên kết HTTP hoặc HTTPS, mỗi liên kết tối đa 500 ký tự.')
      }
      return evaluateTrainingSession({
        ...options,
        body: { rating: Number(form.get('rating')), comment: form.get('comment').trim() || null, videoUrls },
      })
    }
    case 'vitals':
      return recordTrainingVitals({
        token,
        sessionId: session.id,
        body: {
          heartRateBpm: Number(form.get('heartRateBpm')),
          temperatureC: Number(form.get('temperatureC')),
          respiratoryRate: optionalNumber(form, 'respiratoryRate'),
          speedKmh: optionalNumber(form, 'speedKmh'),
          weightKg: optionalNumber(form, 'weightKg'),
        },
      })
  }
}

function DemoVitals() {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setTick(n => n + 1), 2000)
    return () => window.clearInterval(timer)
  }, [])
  return <p className="training-session-feedback"><strong>DEMO · Sinh hiệu mô phỏng</strong> · {Math.round(105 + Math.sin(tick / 3) * 8)} bpm · {Math.round(32 + Math.cos(tick / 4) * 4)} km/h</p>
}

function GroomField({ token, session, options }) {
  const tasks = useResource(token, 'care-tasks?date=' + session.sessionDate)
  const staff = new Map((tasks.data ?? []).filter(t => sameTrainingId(t.horseId, session.horseId) && t.groomId)
    .map(t => [t.groomId, t.groomName]))
  return <label className="training-field">
    <span>{options ? 'Nhân viên chăm ngựa' : 'Mã tài khoản nhân viên chăm ngựa'}</span>
    {options ? (
      <select name="groomId" required aria-describedby="training-groom-hint"
        defaultValue={options.some(g => sameTrainingId(g.id, session.groomId)) ? session.groomId : ''}>
        <option value="" disabled>Chọn nhân viên chăm ngựa</option>
        {options.map(groom => <option key={groom.id} value={groom.id}>{groom.fullName} · #{groom.id}</option>)}
      </select>
    ) : (
      <>
        <input name="groomId" inputMode="numeric" pattern="[1-9][0-9]*" defaultValue={session.groomId ?? ''}
          list="groom-candidates" aria-describedby="training-groom-hint" required />
        <datalist id="groom-candidates">{[...staff].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</datalist>
      </>
    )}
    <small id="training-groom-hint">
      {staff.size > 0 && 'Có việc chăm sóc trong ngày · ' + [...staff].map(([id, name]) => name + ' (#' + id + ')').join(', ') + '. '}
      Chỉ giao cho nhân viên phụ trách ô chuồng. Người ngoài ô sẽ không thấy lịch tập.
    </small>
  </label>
}

function SessionActionForm({ action, session, plan, token, onClose, onSaved }) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const grooms = useApiQuery(listTrainingGrooms, token, { enabled: action === 'assignGroom' })
  // Older servers match /grooms as the numeric /{id} route and return 400.
  const manualGroom = [400, 404, 405].includes(grooms.error?.status)
  const missingGrooms = action === 'assignGroom' && !manualGroom && !grooms.data?.length

  async function submit(event) {
    event.preventDefault()
    if (submitting.current || missingGrooms) return
    const form = new FormData(event.currentTarget)
    submitting.current = true
    setPending(true)
    setError('')
    try {
      const result = await sessionOperation(action, token, session, plan, form)
      onSaved(result)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <form className="training-session-form" onSubmit={submit}>
      <fieldset disabled={pending}>
        <legend>{action === 'create' ? 'Thông tin buổi tập' : actionLabels[action]}</legend>
        {(action === 'create' || action === 'edit') && <SessionFields key={plan?.id} session={session} plan={plan} />}
        {action === 'assignGroom' && (
          <>
            {!manualGroom && <QueryFeedback query={grooms} loadingText="Đang tải danh sách nhân viên…"
              errorText="Không tải được danh sách nhân viên chăm ngựa." />}
            {grooms.data?.length === 0 && <p role="status">Chưa có nhân viên chăm ngựa đang hoạt động.</p>}
            {!missingGrooms && <GroomField token={token} session={session} options={grooms.data} />}
          </>
        )}
        {action === 'cancel' && <label className="training-field"><span>Lý do hủy</span><textarea name="reason" rows="3" maxLength="500" required /></label>}
        {action === 'start' && <p>Bắt đầu buổi tập của {session.horseName}.</p>}
        {action === 'complete' && <p>Xác nhận {session.horseName} đã hoàn thành buổi tập ngày {formatDate(session.sessionDate)}.</p>}
        {action === 'evaluate' && <EvaluationFields />}
        {action === 'vitals' && <VitalsFields />}
        {error && <p role="alert" className="training-error">{error}</p>}
        <div className="training-session-actions">
          <button type="button" className="training-button" onClick={onClose}>{action === 'create' ? 'Quay lại giáo án' : 'Quay lại chi tiết'}</button>
          <button className="training-button training-button-primary" type="submit" disabled={missingGrooms}>
            {pending ? 'Đang lưu…' : {
              create: 'Lên lịch buổi tập', edit: 'Lưu lịch tập', assignGroom: 'Lưu phân công',
              start: 'Xác nhận bắt đầu', complete: 'Xác nhận hoàn thành', cancel: 'Xác nhận hủy', evaluate: 'Lưu đánh giá', vitals: 'Lưu sinh hiệu',
            }[action]}
          </button>
        </div>
      </fieldset>
    </form>
  )
}

function Warnings({ messages }) {
  if (!messages?.length) return null
  return <div className="training-session-warnings" role="status"><strong>Lưu ý sau khi lưu</strong><ul>{messages.map((warning) => <li key={warning}>{warning}</li>)}</ul></div>
}

function SessionDetail({ token, sessionId, role, userId, assignedHorseIds, readOnly, onBack, onDone, onHorse, refreshKey, initialAction }) {
  const detail = useApiQuery(getTrainingSession, token, { id: sessionId, size: refreshKey, keepPreviousData: true })
  const [action, setAction] = useState(initialAction)
  const [saved, setSaved] = useState(null)
  const currentSession = (detail.loading ? saved?.session : null) ?? detail.data ?? saved?.session
  const groom = role === 'GROOM'
  const noAssignment = groom && currentSession && !sameTrainingId(currentSession.groomId, userId)
  const session = noAssignment || (groom && detail.error) ? null : currentSession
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
  const health = useApiQuery(getHorseFitness, token, { enabled: planned || temporarilyBlocked || inProgress || done, id: session?.horseId, size: refreshKey, keepPreviousData: true })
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
  const today = getOwnerToday()
  const canComplete = !readOnly && !detail.loading && !health.loading && !detail.error && Boolean(health.data) && !blocked && !health.error
    && (inProgress || session.sessionDate < today)
    && canCompleteTrainingSession(session, role, userId, trainerId, today)
  const { exercise, load } = readSessionVolume(session?.volume)
  const vitals = saved?.type === 'vitals' ? saved.result : health.data?.recentSessions?.find((item) => sameTrainingId(item.sessionId, sessionId))

  const canAssignGroom = planned && !readOnly && role === 'HEAD_TRAINER' && !detail.loading && !detail.error
    && assignedHorseIds?.has(String(session.horseId))
  const canEvaluate = responsible && canEvaluateTrainingSession(session)
  const canRecordVitals = done && !readOnly && role === 'VETERINARIAN' && (session.intensity === 'LIGHT' || isWithinSessionHours(session, 24))
  const actions = [
    planned && !readOnly && canScheduleTrainingSession(plan.data, role, userId, today) && 'edit',
    canAssignGroom && 'assignGroom',
    planned && (responsible || groom) && health.data && !health.loading && !health.error && !blocked && session.sessionDate === today && 'start',
    canComplete && 'complete',
    (planned || temporarilyBlocked || (inProgress && health.data?.trainingLocked && !health.error)) && responsible && 'cancel',
    canEvaluate && 'evaluate',
    canRecordVitals && saved?.type !== 'vitals' && 'vitals',
  ].filter(Boolean)

  function handleSaved(result) {
    setSaved({ type: action, session: action === 'vitals' ? session : result, result })
    setAction('')
    if (onDone) onDone(result, { created: false })
    else detail.reload()
  }

  const videos = (session?.videoUrls || []).map(safeVideoLink).filter(Boolean)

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
          {inProgress && !health.data?.trainingLocked && (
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
            {session.rating != null && <div><dt>Điểm đánh giá</dt><dd>{session.rating} / 5</dd></div>}
            {session.trainerComment && <div className="training-session-wide"><dt>Nhận xét của HLV</dt><dd>{session.trainerComment}</dd></div>}
            {session.cancelReason && <div className="training-session-wide"><dt>{temporarilyBlocked ? 'Lý do tạm chặn' : 'Lý do hủy'}</dt><dd>{session.cancelReason}</dd></div>}
            {videos.length > 0 && <div className="training-session-wide"><dt>Video buổi tập</dt><dd><ul>{videos.map((url, index) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{'Video ' + (index + 1)}</a></li>)}</ul></dd></div>}
          </dl>
          {done && (vitals?.heartRateBpm != null || vitals?.temperatureC != null) && (
            <section className="training-distance" aria-label="Sinh hiệu sau buổi tập">
              <h3>Sinh hiệu sau buổi tập</h3>
              <p>{[
                vitals.heartRateBpm != null && `Nhịp tim ${dateNumber.format(vitals.heartRateBpm)} bpm`,
                vitals.temperatureC != null && `Thân nhiệt ${dateNumber.format(vitals.temperatureC)} °C`,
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
          <Warnings messages={saved?.session?.warnings} />
          {canCheckPlan && <QueryFeedback query={plan} loadingText="Đang tải thông tin giáo án…" />}
          {((planned && !health.data) || health.error) && <QueryFeedback query={health} loadingText="Đang kiểm tra điều kiện tập…" />}
          {inProgress && !readOnly && !blocked && <DemoVitals />}
          {planned && blocked && <p className="training-error" role="alert">{blocked}</p>}
          {inProgress && blocked && <p className="training-error" role="alert">Ngựa đang bị khóa tập. HLV phụ trách cần dừng buổi và ghi lý do hủy.</p>}
          {planned && (responsible || groom) && session.sessionDate > today && <p className="training-session-feedback">Có thể xác nhận đã tập từ ngày tập.</p>}
          {done && responsible && !session.evaluatedAt && !canEvaluate && <p className="training-session-feedback">Đã quá hạn 48 giờ để ghi đánh giá.</p>}
          {done && role === 'VETERINARIAN' && !readOnly && !canRecordVitals && <p className="training-session-feedback">Đã quá hạn 24 giờ để nhập sinh hiệu cho buổi Vừa hoặc Nặng.</p>}
          {action && actions.includes(action) ? (
            <SessionActionForm key={action} action={action} session={session} plan={plan.data} token={token} onClose={() => setAction('')} onSaved={handleSaved} />
          ) : (actions.length > 0 || onHorse) && (
            <div className="training-session-actions training-session-footer">
              {actions.map((item) => <button type="button" className="training-button" key={item} onClick={() => setAction(item)}>{item === 'cancel' && inProgress ? 'Dừng và hủy buổi' : actionLabels[item]}</button>)}
              {onHorse && <button type="button" className="training-button" onClick={() => onHorse(session.horseId)}>Xem thể trạng</button>}
            </div>
          )}
        </>
      )}
    </section>
  )
}

function CreateSession({ token, plan, onBack, onDone }) {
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
        <SessionActionForm action="create" token={token} plan={plan} onClose={onBack} onSaved={(result) => {
          if (result.warnings?.length) setSaved(result)
          else onDone(result, { created: true })
        }} />
      )}
    </section>
  )
}

export default function TrainingSchedule({ token, role, userId, horseIds, assignedHorseIds, sessionId, initialAction, onSession, onBack, planToSchedule, onDone, onHorse, refreshKey, readOnly = false }) {
  const [date, setDate] = useState(getOwnerToday)
  if (planToSchedule && !readOnly && canScheduleTrainingSession(planToSchedule, role, userId, getOwnerToday())) {
    return <CreateSession key={planToSchedule.id} plan={planToSchedule} token={token} onBack={onBack} onDone={onDone} />
  }
  if (sessionId != null) {
    return <SessionDetail key={sessionId} sessionId={sessionId} initialAction={initialAction} token={token} role={role} userId={userId} assignedHorseIds={assignedHorseIds} readOnly={readOnly} onBack={onBack} onDone={onDone} onHorse={onHorse} refreshKey={refreshKey} />
  }
  if (role === 'HORSE_OWNER') return null
  return <SessionList token={token} role={role} userId={userId} horseIds={horseIds} date={date} onDate={setDate} onSession={onSession} refreshKey={refreshKey} />
}
