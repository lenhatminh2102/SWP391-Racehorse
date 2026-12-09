import { useEffect, useRef, useState } from 'react'
import {
  assignTrainingGroom, cancelTrainingSession, completeTrainingSession, createTrainingSession,
  evaluateTrainingSession, getHorseFitness, getTrainingDashboard, getTrainingPlan, getTrainingSession, listTrainingSessions,
  recordTrainingVitals, updateTrainingSession,
} from '../../../api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { canRunSession, checkSchedule, exerciseLabels, formatTime, getSessionExecutionActions, readSessionVolume, sameTrainingId, trainingRestriction, writeSessionVolume } from './trainingRules.js'
import './TrainingSchedule.css'

const surfaceLabels = { TURF: 'Cỏ', DIRT: 'Đất', SYNTHETIC: 'Tổng hợp', SAND: 'Cát' }
const intensityLabels = { LIGHT: 'Nhẹ', MEDIUM: 'Vừa', HEAVY: 'Nặng' }
const statusLabels = { PLANNED: 'Đã lên lịch', DONE: 'Đã hoàn thành', CANCELED: 'Đã hủy', MISSED: 'Bỏ lỡ' }
const actionLabels = {
  edit: 'Dời hoặc sửa lịch',
  assign: 'Giao Groom',
  cancel: 'Hủy buổi tập',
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

function isWithinHours(session, hours) {
  const completed = session.completedAt
  const hour = 60 * 60 * 1000
  const time = completed
    ? Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(completed) ? completed : completed + '+07:00')
    : Date.parse(session.sessionDate + 'T00:00:00+07:00') + 24 * hour
  return !Number.isFinite(time) || Date.now() <= time + hours * hour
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

function QueryFeedback({ query, loadingText }) {
  if (query.loading) return <p className="training-session-feedback" role="status">{loadingText}</p>
  if (!query.error) return null
  return (
    <div className="training-session-feedback">
      <p className="training-error" role="alert">{query.error.message}</p>
      <button type="button" className="training-button" onClick={query.reload}>Thử lại</button>
    </div>
  )
}

function SessionStatus({ session }) {
  return <span className="training-session-status" data-status={session.status}>{session.statusName || statusLabels[session.status]}</span>
}

function SessionList({ token, role, userId, date, onDate, onSession, refreshKey }) {
  const board = useApiQuery(loadDay, token, { search: date, size: refreshKey })
  const restrictions = useApiQuery(getTrainingDashboard, token, { enabled: role !== 'GROOM', size: refreshKey })
  const sessions = role === 'GROOM' ? board.data?.filter((session) => sameTrainingId(session.groomId, userId)) : board.data
  const restrictedHorses = new Map(restrictions.data?.restrictedHorses?.map((horse) => [horse.id, horse]))

  return (
    <section className="training-panel training-session-panel" aria-labelledby="training-schedule-heading">
      <header className="training-session-heading">
        <div>
          <h2 id="training-schedule-heading">Lịch tập trong ngày</h2>
          {role === 'GROOM' && <p>Buổi tập được phân công cho bạn.</p>}
        </div>
        <div className="training-session-actions">
          <label className="training-field">
            <span>Ngày xem lịch</span>
            <input type="date" value={date} onChange={(event) => { if (event.target.value) onDate(event.target.value) }} />
          </label>
          <button type="button" className="training-button" onClick={() => onDate(getOwnerToday())}>Hôm nay</button>
        </div>
      </header>
      <QueryFeedback query={board} loadingText="Đang tải lịch tập…" />
      {sessions?.length === 0 && <p className="training-session-empty" role="status">Không có buổi tập ngày {formatDate(date)}.</p>}
      {sessions?.length > 0 && (
        <ol className="training-session-list">
          {sessions.map((session) => {
            const time = formatTime(session.startTime)
            const { exercise, endTime } = readSessionVolume(session.volume)
            const health = restrictedHorses.get(session.horseId)
            const blocked = session.status === 'PLANNED' && health && trainingRestriction(health, session.intensity)
            return (
              <li key={session.id} className="training-session-row">
                <time dateTime={session.sessionDate + (time ? 'T' + time : '')}>{time || 'Chưa có giờ'}{endTime && `–${endTime}`}</time>
                <div className="training-session-row-info">
                  <strong>{session.horseName}</strong>
                  <span>{[session.horseCode, exerciseLabels[exercise], session.surfaceName || surfaceLabels[session.surface], `${dateNumber.format(session.distanceM)} m`].filter(Boolean).join(' · ')}</span>
                  <span>{session.intensityName || intensityLabels[session.intensity]} · {session.groomName || 'Chưa giao Groom'}</span>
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
  const { exercise, endTime, load } = readSessionVolume(session?.volume)

  return (
    <div className="training-session-fields">
      <label className="training-field">
        <span>Ngày tập</span>
        <input name="sessionDate" type="date" min={minDate} max={plan?.endDate} defaultValue={session?.sessionDate || minDate} required />
      </label>
      <label className="training-field">
        <span>Giờ bắt đầu</span>
        <input name="startTime" type="time" defaultValue={formatTime(session?.startTime)} required />
      </label>
      <label className="training-field">
        <span>Giờ kết thúc</span>
        <input name="endTime" type="time" defaultValue={endTime} required />
      </label>
      <label className="training-field">
        <span>Loại bài tập</span>
        <select name="exercise" defaultValue={exercise} required>
          <option value="" disabled>Chọn bài tập</option>
          {Object.entries(exerciseLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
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
        <input name="volume" maxLength={Math.max(80, load.length)} defaultValue={load} placeholder="3 lượt × 200 m hoặc 20 phút chạy" />
        <small>Ghi rõ số lượt, cự ly mỗi lượt hoặc số phút vận động theo bài tập.</small>
      </label>
    </div>
  )
}

function sessionBody(form, groomId) {
  return {
    sessionDate: form.get('sessionDate'),
    startTime: form.get('startTime') || null,
    distanceM: Number(form.get('distanceM')),
    volume: writeSessionVolume({ exercise: form.get('exercise'), endTime: form.get('endTime'), load: form.get('volume') }),
    surface: form.get('surface'),
    intensity: form.get('intensity'),
    groomId,
  }
}

function GroomField({ groomId, required = true }) {
  return (
    <label className="training-field">
      <span>ID Groom</span>
      <input name="groomId" type="number" min="1" max={Number.MAX_SAFE_INTEGER} step="1" defaultValue={groomId ?? ''} aria-describedby="training-groom-hint" required={required} />
      <small id="training-groom-hint">Dùng ID tài khoản Groom đang hoạt động do quản lý cung cấp.</small>
    </label>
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
  if (action === 'create' || action === 'edit' || action === 'assign') {
    const assigning = action === 'assign'
    const groomId = optionalNumber(form, 'groomId')
    const body = assigning ? session : sessionBody(form, groomId)
    const horseId = session?.horseId ?? plan.horseId
    const startTime = formatTime(body.startTime) || '08:00'
    const { endTime } = readSessionVolume(body.volume)
    checkSchedule([], { startTime, endTime })
    const [existing] = await Promise.all([
      listTrainingSessions({ token, date: body.sessionDate }),
      checkHorse(token, horseId, body.intensity),
    ])
    checkSchedule(existing, { id: session?.id, horseId, groomId, startTime, endTime })
    if (assigning) return assignTrainingGroom({ token, id: session.id, body: { groomId } })
    if (action === 'edit') return updateTrainingSession({ token, id: session.id, body })
    return createTrainingSession({ token, planId: plan.id, body })
  }
  const options = { token, id: session.id }
  switch (action) {
    case 'cancel': {
      const reason = form.get('reason').trim()
      if (!reason) throw new Error('Vui lòng nhập lý do hủy buổi tập.')
      return cancelTrainingSession({ ...options, body: { reason } })
    }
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

function SessionActionForm({ action, session, plan, token, onClose, onSaved }) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)

  async function submit(event) {
    event.preventDefault()
    if (submitting.current) return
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
        {(action === 'create' || action === 'edit') && <SessionFields session={session} plan={plan} />}
        {(action === 'create' || action === 'edit') && <GroomField groomId={session?.groomId} required={false} />}
        {action === 'assign' && <GroomField groomId={session.groomId} />}
        {action === 'cancel' && <label className="training-field"><span>Lý do hủy</span><textarea name="reason" rows="3" maxLength="500" required /></label>}
        {action === 'complete' && <p>Xác nhận {session.horseName} đã hoàn thành buổi tập ngày {formatDate(session.sessionDate)}.</p>}
        {action === 'evaluate' && <EvaluationFields />}
        {action === 'vitals' && <VitalsFields />}
        {error && <p role="alert" className="training-error">{error}</p>}
        <div className="training-session-actions">
          <button type="button" className="training-button" onClick={onClose}>{action === 'create' ? 'Quay lại giáo án' : 'Quay lại chi tiết'}</button>
          <button className="training-button training-button-primary" type="submit">
            {pending ? 'Đang lưu…' : {
              create: 'Lên lịch buổi tập', edit: 'Lưu lịch tập', assign: 'Lưu phân công',
              complete: 'Xác nhận hoàn thành', cancel: 'Xác nhận hủy', evaluate: 'Lưu đánh giá', vitals: 'Lưu sinh hiệu',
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

function LiveTrainingDemo({ canMonitor }) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!canMonitor) return
    const timer = window.setInterval(() => setTick((value) => value + 1), 2000)
    return () => window.clearInterval(timer)
  }, [canMonitor])

  const sample = tick % 12
  const heartRate = 118 + sample * 7
  const speed = 28 + sample * 3
  if (!canMonitor) return null
  return (
    <section className="training-session-feedback" aria-label="Chỉ số trong buổi tập mô phỏng">
      <h3>Theo dõi trong buổi tập · DEMO</h3>
      <p>Nhịp tim <strong>{heartRate} bpm</strong> · Vận tốc <strong>{speed} km/h</strong></p>
      {(heartRate > 175 || speed > 55) && <p className="training-session-warnings" role="status">Vượt ngưỡng minh họa, cần kiểm tra trước khi tiếp tục.</p>}
      <small>Ngưỡng minh họa 175 bpm và 55 km/h. Chỉ số DEMO không lưu vào hồ sơ.</small>
    </section>
  )
}

function SessionDetail({ token, sessionId, role, userId, readOnly, onBack, onDone, onHorse, refreshKey }) {
  const detail = useApiQuery(getTrainingSession, token, { id: sessionId, size: refreshKey, keepPreviousData: true })
  const [action, setAction] = useState('')
  const [saved, setSaved] = useState(null)
  const [accepted, setAccepted] = useState(false)
  const [running, setRunning] = useState(false)
  const [interruptReason, setInterruptReason] = useState('')
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')
  const startRequest = useRef(null)
  const session = detail.data ?? saved?.session
  const canCheckPlan = role === 'HEAD_TRAINER' && !readOnly && session?.planId != null
    && (session.status === 'PLANNED' || (session.status === 'DONE' && !session.evaluatedAt))
  const plan = useApiQuery(getTrainingPlan, token, { enabled: canCheckPlan, id: session?.planId, size: refreshKey })
  const trainerId = plan.data?.trainerId
  const responsible = canCheckPlan && sameTrainingId(trainerId, userId)
  const assignedGroom = !readOnly && role === 'GROOM' && sameTrainingId(session?.groomId, userId)
  const planned = session?.status === 'PLANNED'
  const done = session?.status === 'DONE'
  const health = useApiQuery(getHorseFitness, token, { enabled: planned || done, id: session?.horseId, size: refreshKey, keepPreviousData: true })
  const reloadHealth = health.reload
  const reloadDetail = detail.reload
  const blocked = health.data ? trainingRestriction(health.data, session?.intensity) : ''
  const today = getOwnerToday()
  const demoActive = running && !interruptReason
  const executionReady = !readOnly && !detail.error && Boolean(health.data) && !blocked && !health.error && !interruptReason
  const execution = getSessionExecutionActions(session, { role, userId, trainerId, today, accepted, running: demoActive })
  const canStart = executionReady && execution.start
  const canComplete = executionReady && execution.complete
  const backfill = canComplete && !demoActive
  const { exercise, endTime, load } = readSessionVolume(session?.volume)
  const vitals = saved?.type === 'vitals' ? saved.result : health.data?.recentSessions?.find((item) => sameTrainingId(item.sessionId, sessionId))

  useEffect(() => () => startRequest.current?.abort(), [])
  useEffect(() => {
    if (!running || interruptReason) return
    const controller = new AbortController()
    let timer
    async function refresh() {
      try {
        const options = { token, signal: controller.signal }
        const latest = await getTrainingSession({ ...options, id: sessionId })
        const fitness = await getHorseFitness({ ...options, id: latest.horseId })
        if (controller.signal.aborted) return
        const reason = trainingRestriction(fitness, latest.intensity)
        if (reason) {
          setInterruptReason(reason)
          reloadHealth()
        } else if (!canRunSession(latest, role, userId, trainerId, getOwnerToday())) {
          setInterruptReason('Lịch hoặc phân công đã thay đổi.')
          reloadDetail()
        } else {
          timer = window.setTimeout(refresh, 5000)
        }
      } catch {
        if (!controller.signal.aborted) setInterruptReason('Không kiểm tra được điều kiện tập mới nhất.')
      }
    }
    timer = window.setTimeout(refresh, 5000)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [running, interruptReason, role, userId, sessionId, token, trainerId, reloadHealth, reloadDetail])

  async function start() {
    if (startRequest.current || !canStart) return
    const controller = new AbortController()
    startRequest.current = controller
    setStarting(true)
    setStartError('')
    try {
      const options = { token, signal: controller.signal }
      const [latest, fitness] = await Promise.all([
        getTrainingSession({ ...options, id: sessionId }),
        getHorseFitness({ ...options, id: session.horseId }),
      ])
      if (controller.signal.aborted) return
      const restriction = trainingRestriction(fitness, latest.intensity)
      if (restriction) throw new Error(restriction)
      if (!getSessionExecutionActions(latest, { role, userId, trainerId, today: getOwnerToday(), accepted }).start) {
        throw new Error('Lịch hoặc phân công vừa thay đổi. Hãy tải lại buổi tập.')
      }
      setRunning(true)
    } catch (error) {
      if (!controller.signal.aborted) {
        setStartError(error.message)
        reloadHealth()
        reloadDetail()
      }
    } finally {
      startRequest.current = null
      if (!controller.signal.aborted) setStarting(false)
    }
  }

  const canEvaluate = done && responsible && !session.evaluatedAt && isWithinHours(session, 48)
  const canRecordVitals = done && !readOnly && role === 'VETERINARIAN' && (session.intensity === 'LIGHT' || isWithinHours(session, 24))
  const actions = [
    planned && responsible && !running && !blocked && plan.data?.status === 'ACTIVE' && session.sessionDate >= today && 'edit',
    planned && responsible && !running && !blocked && 'assign',
    canComplete && 'complete',
    planned && responsible && 'cancel',
    canEvaluate && 'evaluate',
    canRecordVitals && saved?.type !== 'vitals' && 'vitals',
  ].filter(Boolean)

  function handleSaved(result) {
    setRunning(false)
    setInterruptReason('')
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
          {session && <p>{session.horseCode} · {formatDate(session.sessionDate)} · {formatTime(session.startTime) || 'Chưa có giờ'}{endTime && `–${endTime}`}</p>}
        </div>
        <button className="training-button" type="button" onClick={onBack}>Quay lại</button>
      </header>
      <QueryFeedback query={detail} loadingText="Đang tải buổi tập…" />
      {session && (
        <>
          <dl className="training-session-details">
            <div><dt>Trạng thái</dt><dd>{planned && blocked
              ? <span className="training-session-status" data-status="CANCELED">Tạm chặn</span>
              : demoActive ? <span className="training-session-status" data-status="PLANNED">Đang thực hiện · DEMO</span>
                : <SessionStatus session={session} />}</dd></div>
            <div><dt>Loại bài tập</dt><dd>{exerciseLabels[exercise] || '—'}</dd></div>
            <div><dt>Cường độ</dt><dd>{session.intensityName || intensityLabels[session.intensity]}</dd></div>
            <div><dt>Cự ly dự kiến</dt><dd>{dateNumber.format(session.distanceM)} m</dd></div>
            <div><dt>Mặt sân</dt><dd>{session.surfaceName || surfaceLabels[session.surface]}</dd></div>
            <div><dt>Khối lượng dự kiến</dt><dd>{load || '—'}</dd></div>
            <div><dt>Groom phụ trách</dt><dd>{session.groomName || 'Chưa phân công'}</dd></div>
            {session.completedAt && <div><dt>Hoàn thành lúc</dt><dd>{dateTime(session.completedAt)}</dd></div>}
            {session.rating != null && <div><dt>Điểm đánh giá</dt><dd>{session.rating} / 5</dd></div>}
            {session.trainerComment && <div className="training-session-wide"><dt>Nhận xét của HLV</dt><dd>{session.trainerComment}</dd></div>}
            {session.cancelReason && <div className="training-session-wide"><dt>Lý do hủy</dt><dd>{session.cancelReason}</dd></div>}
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
            {saved.type === 'vitals' ? 'Đã lưu sinh hiệu.' : 'Đã cập nhật buổi tập.'}
            {saved.type === 'vitals' && saved.result.alerts?.length > 0 && ' Đã tạo ' + saved.result.alerts.length + ' cảnh báo vượt ngưỡng.'}
          </p>}
          <Warnings messages={saved?.session?.warnings} />
          {canCheckPlan && <QueryFeedback query={plan} loadingText="Đang tải thông tin giáo án…" />}
          {((planned && !health.data) || health.error) && <QueryFeedback query={health} loadingText="Đang kiểm tra điều kiện tập…" />}
          {planned && blocked && !interruptReason && <p className="training-error" role="alert">{blocked}</p>}
          {startError && <p className="training-error" role="alert">{startError}</p>}
          {accepted && !running && planned && <p className="training-notice" role="status">Đã nhận nhiệm vụ trong phiên DEMO.</p>}
          {running && <LiveTrainingDemo canMonitor={demoActive} />}
          {interruptReason && <p className="training-error" role="alert">{interruptReason} Hãy dừng buổi tập và xác nhận dừng mô phỏng.</p>}
          {planned && role === 'GROOM' && !assignedGroom && <p className="training-session-feedback">Chỉ Groom được giao buổi tập mới có thể xác nhận hoàn thành.</p>}
          {planned && (responsible || assignedGroom) && session.sessionDate > today && <p className="training-session-feedback">Có thể bắt đầu mô phỏng vào ngày tập.</p>}
          {done && responsible && !session.evaluatedAt && !canEvaluate && <p className="training-session-feedback">Đã quá hạn 48 giờ để ghi đánh giá.</p>}
          {done && role === 'VETERINARIAN' && !readOnly && !canRecordVitals && <p className="training-session-feedback">Đã quá hạn 24 giờ để nhập sinh hiệu cho buổi Vừa hoặc Nặng.</p>}
          {action && actions.includes(action) ? (
            <SessionActionForm key={action} action={action} session={session} plan={plan.data} token={token} onClose={() => setAction('')} onSaved={handleSaved} />
          ) : (actions.length > 0 || onHorse || canStart || running || (assignedGroom && planned)) && (
            <div className="training-session-actions training-session-footer">
              {assignedGroom && planned && session.sessionDate >= today && !blocked && !accepted && !running && <button type="button" className="training-button" onClick={() => setAccepted(true)}>Nhận nhiệm vụ (DEMO)</button>}
              {canStart && <button type="button" className="training-button training-button-primary" disabled={starting} onClick={start}>{starting ? 'Đang kiểm tra…' : 'Bắt đầu tập (DEMO)'}</button>}
              {running && <button type="button" className="training-button" onClick={() => { setRunning(false); setInterruptReason(''); setAction('') }}>Xác nhận dừng mô phỏng</button>}
              {actions.map((item) => <button type="button" className="training-button" key={item} onClick={() => setAction(item)}>{item === 'complete' && backfill ? 'Ghi nhận buổi tập trước đó' : actionLabels[item]}</button>)}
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

export default function TrainingSchedule({ token, role, userId, user, sessionId, onSession, onBack, planToSchedule, onDone, onHorse, refreshKey, readOnly = false }) {
  const [date, setDate] = useState(getOwnerToday)
  if (planToSchedule && role === 'HEAD_TRAINER' && !readOnly) {
    return <CreateSession key={planToSchedule.id} plan={planToSchedule} token={token} onBack={onBack} onDone={onDone} />
  }
  if (sessionId != null) {
    return <SessionDetail key={sessionId} sessionId={sessionId} token={token} role={role} userId={userId ?? user?.id} readOnly={readOnly} onBack={onBack} onDone={onDone} onHorse={onHorse} refreshKey={refreshKey} />
  }
  if (role === 'HORSE_OWNER') return null
  return <SessionList token={token} role={role} userId={userId ?? user?.id} date={date} onDate={setDate} onSession={onSession} refreshKey={refreshKey} />
}
