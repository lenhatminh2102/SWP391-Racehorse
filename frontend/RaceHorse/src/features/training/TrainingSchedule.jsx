import { useRef, useState } from 'react'
import {
  assignTrainingGroom, cancelTrainingSession, completeTrainingSession, createTrainingSession,
  evaluateTrainingSession, getTrainingPlan, getTrainingSession, listTrainingSessions,
  recordTrainingVitals, updateTrainingSession,
} from '../../../api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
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

function formatTime(value) {
  if (typeof value === 'string') return value.slice(0, 5)
  const hour = Array.isArray(value) ? value[0] : value?.hour
  const minute = Array.isArray(value) ? value[1] : value?.minute
  return hour == null ? '' : [hour, minute ?? 0].map((part) => String(part).padStart(2, '0')).join(':')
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

function SessionList({ token, role, date, onDate, onSession, refreshKey }) {
  const board = useApiQuery(loadDay, token, { search: date, size: refreshKey })
  const sessions = board.data

  return (
    <section className="training-panel training-session-panel" aria-labelledby="training-schedule-heading">
      <header className="training-session-heading">
        <div>
          <h2 id="training-schedule-heading">Lịch tập trong ngày</h2>
          {role === 'GROOM' && <p>Buổi tập của ngựa trong khu chuồng bạn phụ trách.</p>}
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
            return (
              <li key={session.id} className="training-session-row">
                <time dateTime={session.sessionDate + (time ? 'T' + time : '')}>{time || 'Chưa có giờ'}</time>
                <div className="training-session-row-info">
                  <strong>{session.horseName}</strong>
                  <span>{session.horseCode} · {session.surfaceName || surfaceLabels[session.surface]} · {dateNumber.format(session.distanceM)} m</span>
                  <span>{session.intensityName || intensityLabels[session.intensity]} · {session.groomName || 'Chưa giao Groom'}</span>
                </div>
                <SessionStatus session={session} />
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

  return (
    <div className="training-session-fields">
      <label className="training-field">
        <span>Ngày tập</span>
        <input name="sessionDate" type="date" min={minDate} max={plan?.endDate} defaultValue={session?.sessionDate || minDate} required />
      </label>
      <label className="training-field">
        <span>Giờ bắt đầu</span>
        <input name="startTime" type="time" defaultValue={formatTime(session?.startTime)} />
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
        <input name="volume" maxLength="100" defaultValue={session?.volume || ''} placeholder="Ví dụ: 3 lượt" />
      </label>
    </div>
  )
}

function sessionBody(form) {
  return {
    sessionDate: form.get('sessionDate'),
    startTime: form.get('startTime') || null,
    distanceM: Number(form.get('distanceM')),
    volume: form.get('volume').trim() || null,
    surface: form.get('surface'),
    intensity: form.get('intensity'),
  }
}

function GroomField({ groomId }) {
  return (
    <label className="training-field">
      <span>ID Groom</span>
      <input name="groomId" type="number" min="1" max={Number.MAX_SAFE_INTEGER} step="1" defaultValue={groomId ?? ''} aria-describedby="training-groom-hint" required />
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

function sessionOperation(action, token, session, form) {
  const options = { token, id: session.id }
  switch (action) {
    case 'edit':
      return updateTrainingSession({ ...options, body: { ...sessionBody(form), groomId: session.groomId ?? null } })
    case 'assign':
      return assignTrainingGroom({ ...options, body: { groomId: Number(form.get('groomId')) } })
    case 'cancel': {
      const reason = form.get('reason').trim()
      if (!reason) throw new Error('Vui lòng nhập lý do hủy buổi tập.')
      return cancelTrainingSession({ ...options, body: { reason } })
    }
    case 'complete':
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
      const result = action === 'create'
        ? await createTrainingSession({ token, planId: plan.id, body: sessionBody(form) })
        : await sessionOperation(action, token, session, form)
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

function SessionDetail({ token, sessionId, role, userId, readOnly, onBack, onDone, onHorse, refreshKey }) {
  const detail = useApiQuery(getTrainingSession, token, { id: sessionId, size: refreshKey })
  const [action, setAction] = useState('')
  const [saved, setSaved] = useState(null)
  const session = detail.data ?? saved?.session
  const canCheckPlan = role === 'HEAD_TRAINER' && !readOnly && session?.planId != null
    && (session.status === 'PLANNED' || (session.status === 'DONE' && !session.evaluatedAt))
  const plan = useApiQuery(getTrainingPlan, token, { enabled: canCheckPlan, id: session?.planId, size: refreshKey })
  const responsible = canCheckPlan && userId != null && String(plan.data?.trainerId) === String(userId)
  const assignedGroom = !readOnly && role === 'GROOM' && userId != null && String(session?.groomId) === String(userId)
  const planned = session?.status === 'PLANNED'
  const done = session?.status === 'DONE'
  const canComplete = planned && (responsible || assignedGroom) && session.sessionDate <= getOwnerToday()
  const canEvaluate = done && responsible && !session.evaluatedAt && isWithinHours(session, 48)
  const canRecordVitals = done && !readOnly && role === 'VETERINARIAN' && (session.intensity === 'LIGHT' || isWithinHours(session, 24))
  const actions = [
    planned && responsible && plan.data?.status === 'ACTIVE' && session.sessionDate >= getOwnerToday() && 'edit',
    planned && responsible && 'assign',
    canComplete && 'complete',
    planned && responsible && 'cancel',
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
          {session && <p>{session.horseCode} · {formatDate(session.sessionDate)} · {formatTime(session.startTime) || 'Chưa có giờ'}</p>}
        </div>
        <button className="training-button" type="button" onClick={onBack}>Quay lại</button>
      </header>
      <QueryFeedback query={detail} loadingText="Đang tải buổi tập…" />
      {session && (
        <>
          <dl className="training-session-details">
            <div><dt>Trạng thái</dt><dd><SessionStatus session={session} /></dd></div>
            <div><dt>Cường độ</dt><dd>{session.intensityName || intensityLabels[session.intensity]}</dd></div>
            <div><dt>Cự ly</dt><dd>{dateNumber.format(session.distanceM)} m</dd></div>
            <div><dt>Mặt sân</dt><dd>{session.surfaceName || surfaceLabels[session.surface]}</dd></div>
            <div><dt>Khối lượng</dt><dd>{session.volume || '—'}</dd></div>
            <div><dt>Groom phụ trách</dt><dd>{session.groomName || 'Chưa phân công'}</dd></div>
            {session.completedAt && <div><dt>Hoàn thành lúc</dt><dd>{dateTime(session.completedAt)}</dd></div>}
            {session.rating != null && <div><dt>Điểm đánh giá</dt><dd>{session.rating} / 5</dd></div>}
            {session.trainerComment && <div className="training-session-wide"><dt>Nhận xét của HLV</dt><dd>{session.trainerComment}</dd></div>}
            {session.cancelReason && <div className="training-session-wide"><dt>Lý do hủy</dt><dd>{session.cancelReason}</dd></div>}
            {videos.length > 0 && <div className="training-session-wide"><dt>Video buổi tập</dt><dd><ul>{videos.map((url, index) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{'Video ' + (index + 1)}</a></li>)}</ul></dd></div>}
          </dl>
          {saved && <p className="training-notice training-session-feedback" role="status">
            {saved.type === 'vitals' ? 'Đã lưu sinh hiệu.' : 'Đã cập nhật buổi tập.'}
            {saved.type === 'vitals' && saved.result.alerts?.length > 0 && ' Đã tạo ' + saved.result.alerts.length + ' cảnh báo vượt ngưỡng.'}
          </p>}
          <Warnings messages={saved?.session?.warnings} />
          {canCheckPlan && <QueryFeedback query={plan} loadingText="Đang tải thông tin giáo án…" />}
          {planned && role === 'GROOM' && !assignedGroom && <p className="training-session-feedback">Chỉ Groom được giao buổi tập mới có thể xác nhận hoàn thành.</p>}
          {planned && (responsible || assignedGroom) && !canComplete && <p className="training-session-feedback">Có thể xác nhận hoàn thành từ ngày tập.</p>}
          {done && responsible && !session.evaluatedAt && !canEvaluate && <p className="training-session-feedback">Đã quá hạn 48 giờ để ghi đánh giá.</p>}
          {done && role === 'VETERINARIAN' && !readOnly && !canRecordVitals && <p className="training-session-feedback">Đã quá hạn 24 giờ để nhập sinh hiệu cho buổi Vừa hoặc Nặng.</p>}
          {action ? (
            <SessionActionForm key={action} action={action} session={session} plan={plan.data} token={token} onClose={() => setAction('')} onSaved={handleSaved} />
          ) : (actions.length > 0 || onHorse) && (
            <div className="training-session-actions training-session-footer">
              {actions.map((item) => <button type="button" className="training-button" key={item} onClick={() => setAction(item)}>{actionLabels[item]}</button>)}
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
  return <SessionList token={token} role={role} date={date} onDate={setDate} onSession={onSession} refreshKey={refreshKey} />
}
