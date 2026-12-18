import { useEffect, useId, useRef, useState } from 'react'
import { cancelTrainingSession, completeTrainingSession, createTrainingSession, startTrainingSession, evaluateTrainingSession, getHorseFitness, recordTrainingVitals, requestTrainingCancellation, updateTrainingSession } from '../../../api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getHorse, getUploadLimits } from '../../../api/horseService.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { firstTrainingDate, sessionShift, shiftLabels, hasTrainingShiftStarted, buildTrainingSessionRequest, exerciseLabels, readSessionVolume, remainingTrainingVolumeChars, MIN_TRAINING_DISTANCE_M, MAX_TRAINING_DISTANCE_M, trainingRestriction, videoError, trainingConflictMessages } from './trainingRules.js'
import { surfaceLabels, intensityLabels, actionLabels, dateNumber, formatDate } from './sessionFormat.js'
import { QueryFeedback } from './SessionFeedback.jsx'
import EvaluationFields from './EvaluationFields.jsx'
import { vaccinationRestriction } from './trainingRules.js'

function optionalNumber(form, name) {
  const value = form.get(name)
  return value ? Number(value) : null
}

function SessionFields({ session, plan, horse, basicPackage, shiftError, clearShiftError }) {
  const shiftErrorId = useId()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const update = () => setNow(Date.now())
    const timer = window.setTimeout(update, 60000 - now % 60000)
    window.addEventListener('focus', update)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', update)
    }
  }, [now])
  const today = getOwnerToday()
  const minDate = firstTrainingDate(plan, today, now)
  const [date, setDate] = useState(session?.sessionDate || minDate)
  const rest = horse && date && vaccinationRestriction(horse, date)
  const [shift, setShift] = useState(sessionShift(session))
  const selectedShift = hasTrainingShiftStarted({ sessionDate: date, shift }, now) ? '' : shift
  function selectDate(event) {
    const sessionDate = event.currentTarget.value
    clearShiftError()
    setDate(sessionDate)
    if (hasTrainingShiftStarted({ sessionDate, shift })) setShift('')
  }
  const initialVolume = readSessionVolume(session?.volume)
  const [exercise, setExercise] = useState(initialVolume.exercise)
  const [load, setLoad] = useState(initialVolume.load)
  const volumeHintId = useId()
  const remaining = remainingTrainingVolumeChars(exercise, load)

  return (
    <div className="training-session-fields">
      <label className="training-field">
        <span>Ngày tập</span>
        <input name="sessionDate" type="date" min={minDate} max={plan?.endDate} value={date} onChange={selectDate} required />
        {rest && <small role="alert">{rest}</small>}
        {minDate > plan?.endDate
          ? <small role="alert">Giáo án đã hết ca có thể đặt.</small>
          : date && date < minDate
            ? <small role="alert">Các ca ngày này đã bắt đầu. Vui lòng chọn ngày khác.</small>
            : <small>Đặt được cả Chủ nhật. Chọn ca trước giờ bắt đầu theo giờ Việt Nam.</small>}
      </label>
      <label className="training-field">
        <span>Loại bài tập</span>
        <select name="exercise" value={exercise} onChange={event => setExercise(event.currentTarget.value)} required>
          <option value="" disabled>Chọn loại bài tập</option>
          {Object.entries(exerciseLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="training-field">
        <span>Ca tập</span>
        <select name="shift" value={selectedShift} aria-invalid={Boolean(shiftError)}
          aria-describedby={shiftError ? shiftErrorId : undefined}
          onChange={(event) => { setShift(event.currentTarget.value); clearShiftError() }} required>
          <option value="" disabled>Chọn ca tập</option>
          {Object.entries(shiftLabels).map(([key, label]) => (
            <option key={key} value={key} disabled={hasTrainingShiftStarted({ sessionDate: date, shift: key }, now)}>{label}</option>
          ))}
        </select>
        {shiftError && <small id={shiftErrorId} role="alert" className="training-error">{shiftError}</small>}
      </label>
      <label className="training-field">
        <span>Cự ly (m)</span>
        <input name="distanceM" type="number" min={MIN_TRAINING_DISTANCE_M} max={MAX_TRAINING_DISTANCE_M} step="1" defaultValue={session?.distanceM ?? ''} required />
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
          {Object.entries(intensityLabels).map(([value, label]) => (
            <option key={value} value={value} disabled={basicPackage && value === 'HEAVY'}>{label}</option>
          ))}
        </select>
        {basicPackage && <small>Gói cơ bản cho phép tập Nhẹ hoặc Vừa.</small>}
      </label>
      <label className="training-field">
        <span>Khối lượng bài tập</span>
        <input name="volume" value={load} onChange={event => setLoad(event.currentTarget.value)}
          aria-describedby={volumeHintId} aria-invalid={remaining < 0}
          placeholder="3 lượt × 200 m hoặc 20 phút chạy" />
        <small id={volumeHintId} aria-live="polite" className={remaining < 0 ? 'training-error' : undefined}>
          {remaining < 0 ? `Giảm thêm ${-remaining} ký tự.` : `Còn ${remaining} ký tự.`}
        </small>
      </label>
      <p>Hệ thống tự phân công nhân viên đang chăm ngựa vào ngày tập.</p>
    </div>
  )
}

function VitalsFields() {
  return (
    <div className="training-session-fields">
      <label className="training-field"><span>Nhịp tim (bpm) <small>(bắt buộc)</small></span><input name="heartRateBpm" type="number" min="20" max="250" step="1" required /></label>
      <label className="training-field"><span>Thân nhiệt (°C) <small>(bắt buộc)</small></span><input name="temperatureC" type="number" min="35" max="42" step="0.1" required /></label>
      <label className="training-field"><span>Nhịp thở (lần/phút) <small>(tùy chọn)</small></span><input name="respiratoryRate" type="number" min="4" max="150" step="1" /></label>
      <label className="training-field"><span>Vận tốc thực đo (km/h) <small>(tùy chọn)</small></span>
        <input name="speedKmh" type="number" min="0" max="90" step="any" />
      </label>
      <label className="training-field"><span>Cân nặng (kg) <small>(tùy chọn)</small></span><input name="weightKg" type="number" min="0" max="1500" step="any" /></label>
    </div>
  )
}

async function checkHorse(token, horseId, intensity, action) {
  const fitness = await getHorseFitness({ token, id: horseId })
  const restriction = trainingRestriction(fitness, intensity, action)
  if (restriction) throw new Error(restriction)
}

async function sessionOperation(action, token, session, plan, form, simulation) {
  if (action === 'create' || action === 'edit') {
    const body = buildTrainingSessionRequest(form, session)
    const fitness = await getHorseFitness({ token, id: session?.horseId ?? plan.horseId })
    const rest = vaccinationRestriction(fitness, body.sessionDate)
    if (rest) throw new Error(rest)
    if (action === 'edit') return updateTrainingSession({ token, id: session.id, body })
    return createTrainingSession({ token, planId: plan.id, body })
  }
  const options = { token, id: session.id }
  switch (action) {
    case 'cancel':
    case 'requestCancel': {
      const reason = form.get('reason').trim()
      if (!reason) throw new Error('Vui lòng nhập lý do hủy buổi tập.')
      const request = action === 'cancel' ? cancelTrainingSession : requestTrainingCancellation
      return request({ ...options, body: { reason } })
    }
    case 'start':
      await checkHorse(token, session.horseId, session.intensity)
      return startTrainingSession(options)
    case 'complete': {
      const completionNote = form.get('completionNote')?.trim()
      if (completionNote?.length > 1000) throw new Error('Ghi chú tối đa 1.000 ký tự.')
      await checkHorse(token, session.horseId, session.intensity, action)
      await simulation.current?.finish()
      return completeTrainingSession({ ...options, body: completionNote ? { completionNote } : undefined })
    }
    case 'evaluate': {
      const rating = Number(form.get('rating'))
      const comment = form.get('comment').trim()
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error('Chọn điểm từ 1 đến 5.')
      if (comment.length > 1000) throw new Error('Nhận xét tối đa 1.000 ký tự.')
      if (form.has('videos')) {
        form.set('comment', comment)
        const signal = AbortSignal.timeout(5 * 60 * 1000)
        try {
          return await evaluateTrainingSession({ ...options, body: form, signal })
        } catch (error) {
          if (signal.aborted) throw new Error('Hết thời gian chờ tải video. Kiểm tra lại buổi tập trước khi gửi lại.', { cause: error })
          throw error
        }
      }
      return evaluateTrainingSession({ ...options, body: { rating, comment: comment || null, videoUrls: [] } })
    }
    case 'vitals': {
      const speedKmh = optionalNumber(form, 'speedKmh')
      const weightKg = optionalNumber(form, 'weightKg')
      if (speedKmh != null && !(speedKmh > 0 && speedKmh <= 90)) throw new Error('Vận tốc phải lớn hơn 0 và không quá 90 km/h.')
      if (weightKg != null && !(weightKg > 0 && weightKg <= 1500)) throw new Error('Cân nặng phải lớn hơn 0 và không quá 1.500 kg.')
      return recordTrainingVitals({
        token,
        sessionId: session.id,
        body: {
          heartRateBpm: Number(form.get('heartRateBpm')),
          temperatureC: Number(form.get('temperatureC')),
          respiratoryRate: optionalNumber(form, 'respiratoryRate'),
          speedKmh,
          weightKg,
        },
      })
    }
  }
}

const bookingErrors = {
  NO_GROOM_ASSIGNED: 'Ngựa chưa có nhân viên chăm vào ngày tập. Hãy liên hệ Quản lý để phân công.',
}

const shiftErrors = {
  SHIFT_HELD: 'Ca đã có HLV khác giữ. Hãy chọn ca hoặc ngày khác.',
  SHIFT_ALREADY_BOOKED_FOR_HORSE: 'Ngựa đã có lịch trong ca này. Hãy chọn ca khác.',
}

const videoErrors = {
  413: 'Video vượt giới hạn dung lượng. Hãy chọn tệp nhỏ hơn hoặc giảm số video.',
  415: 'Định dạng hoặc nội dung video không hợp lệ. Hãy chọn tệp MP4, WebM hoặc MOV.',
  502: 'Tải video không thành công. Vui lòng thử lại.',
  503: 'Hệ thống chưa sẵn sàng lưu video. Vui lòng liên hệ quản trị viên.',
}

export default function SessionActionForm({ action, session, plan, token, onClose, onSaved, onVitalsConflict, onSessionConflict, simulation, stale = false }) {
  const [error, setError] = useState('')
  const [shiftError, setShiftError] = useState('')
  const [files, setFiles] = useState([])
  const limits = useApiQuery(getUploadLimits, token, { enabled: action === 'evaluate' })
  const booking = action === 'create' || action === 'edit'
  const horseId = session?.horseId ?? plan?.horseId
  const horse = useApiQuery(getHorse, token, { id: horseId, enabled: booking && Boolean(horseId) })
  const basicPackage = (horse.data ? horse.data.servicePackage : plan?.horseServicePackage) === 'BASIC'
  const [pending, setPending] = useState(false)
  const [review, setReview] = useState(null)
  const submitting = useRef(false)
  async function submit(event) {
    event.preventDefault()
    if (submitting.current || stale) return
    const form = new FormData(event.currentTarget)
    if (action === 'vitals' && !review) {
      setError('')
      setReview(Object.fromEntries(form))
      return
    }
    if (booking && !form.get('intensity')) {
      setError(basicPackage ? 'Gói cơ bản cho phép tập Nhẹ hoặc Vừa. Vui lòng chọn lại.' : 'Vui lòng chọn cường độ.')
      return
    }
    const message = videoError(files, limits.data)
    if (message) return setError(message)
    for (const file of files) form.append('videos', file)
    submitting.current = true
    setPending(true)
    setError('')
    setShiftError('')
    try {
      const result = await sessionOperation(action, token, session, plan, form, simulation)
      onSaved(result)
    } catch (requestError) {
      if (action === 'complete') simulation.current?.resume()
      if (action === 'vitals' && requestError.code === 'VITALS_ALREADY_RECORDED') {
        onVitalsConflict()
      } else if (booking && shiftErrors[requestError.code]) {
        setShiftError(shiftErrors[requestError.code])
      } else if (booking && /vui lòng nhập giờ bắt đầu/i.test(requestError.message)) {
        setShiftError('Máy chủ đang yêu cầu giờ bắt đầu dù biểu mẫu dùng ca tập. Liên hệ quản trị để kiểm tra phiên bản máy chủ.')
      } else if (booking && /^Ca tập này đã bắt đầu/.test(requestError.message)) {
        setShiftError(requestError.message)
      } else if (session && Object.hasOwn(trainingConflictMessages, requestError.code)) {
        onSessionConflict(trainingConflictMessages[requestError.code])
      } else if (action === 'requestCancel' && requestError.status === 403) {
        onSessionConflict(requestError.message)
      } else {
        const videoMessage = files.length > 0 && videoErrors[requestError.status]
        if (action === 'vitals') setReview(null)
        setError(videoMessage || bookingErrors[requestError.code] || requestError.message)
      }
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <form className="training-session-form" onSubmit={submit}>
      <fieldset disabled={pending}>
        <legend>{action === 'create' ? 'Thông tin buổi tập' : actionLabels[action]}</legend>
        {booking && plan?.sessionsPerWeek != null && <p className="training-session-feedback">
          {plan.goal && <strong>{plan.goal} · </strong>}
          Gợi ý từ giáo án {plan.name || plan.templateName} · {plan.sessionsPerWeek} buổi/tuần · {plan.minDistanceM}–{plan.maxDistanceM} m · Nhẹ {plan.lightPct}% · Vừa {plan.mediumPct}% · Nặng {plan.heavyPct}%
        </p>}
        {booking && <SessionFields key={plan?.id} session={session} plan={plan} horse={horse.data} basicPackage={basicPackage}
          shiftError={shiftError} clearShiftError={() => setShiftError('')} />}
        {['cancel', 'requestCancel'].includes(action) && <label className="training-field"><span>{action === 'requestCancel' ? 'Vấn đề của ngựa và lý do xin hủy' : 'Lý do hủy'}</span><textarea name="reason" rows="3" maxLength="500" required /></label>}
        {action === 'requestCancel' && <p>HLV phụ trách sẽ xem xét yêu cầu. Bác sĩ phụ trách và Quản lý cũng được thông báo.</p>}
        {action === 'start' && <p>Bắt đầu buổi tập của {session.horseName}.</p>}
        {action === 'complete' && <>
          <p>Xác nhận {session.horseName} đã hoàn thành buổi tập ngày {formatDate(session.sessionDate)}.</p>
          <label className="training-field">Ghi chú thể trạng (tùy chọn)
            <textarea name="completionNote" maxLength={1000} rows={3} placeholder="Tình trạng của ngựa sau buổi tập" />
          </label>
        </>}
        {action === 'evaluate' && <QueryFeedback query={limits} loadingText="Đang tải giới hạn video…"
          errorText="Không tải được giới hạn video. Bạn có thể thử lại hoặc gửi đánh giá không kèm video." />}
        {action === 'evaluate' && <EvaluationFields files={files} limits={limits.data}
          onFiles={next => { setFiles(next); setError('') }} />}
        {action === 'vitals' && <>
          <div hidden={Boolean(review)}>
            <p className="training-measurement-note">Nhập số đo thực tế sau tập. Không dùng số liệu mô phỏng.</p>
            <VitalsFields />
          </div>
          {review && <section className="training-distance">
            <h3>Kiểm tra sinh hiệu · {session.horseName} ({session.horseCode})</h3>
            <p role="status"><strong>Chưa lưu.</strong> Mỗi buổi chỉ ghi nhận sinh hiệu một lần. Vui lòng kiểm tra số đo trước khi lưu.</p>
            <dl className="training-readings">
              <div><dt>Nhịp tim</dt><dd>{dateNumber.format(review.heartRateBpm)} bpm</dd></div>
              <div><dt>Thân nhiệt</dt><dd>{dateNumber.format(review.temperatureC)} °C</dd></div>
              {review.respiratoryRate && <div><dt>Nhịp thở</dt><dd>{dateNumber.format(review.respiratoryRate)} lần/phút</dd></div>}
              {review.weightKg && <div><dt>Cân nặng</dt><dd>{dateNumber.format(review.weightKg)} kg</dd></div>}
              {review.speedKmh && <div><dt>Vận tốc đo thực tế</dt><dd>{dateNumber.format(review.speedKmh)} km/h</dd></div>}
            </dl>
            <button type="button" className="training-button" onClick={() => setReview(null)}>Sửa số đo</button>
          </section>}
        </>}
        {pending && files.length > 0 && <p role="status" className="training-upload-status">
          <progress aria-label="Đang tải video" /> Đang tải {files.length} video và lưu đánh giá. Vui lòng giữ trang này mở.
        </p>}
        {error && <p role="alert" className="training-error">{error}</p>}
        <div className="training-session-actions">
          <button type="button" className="training-button" onClick={onClose}>{action === 'create' ? 'Quay lại giáo án' : 'Quay lại chi tiết'}</button>
          <button className="training-button training-button-primary" type="submit" disabled={stale}>
            {pending ? 'Đang lưu…' : {
              create: 'Lên lịch buổi tập', edit: 'Lưu lịch tập', requestCancel: 'Gửi yêu cầu hủy',
              start: 'Xác nhận bắt đầu', complete: 'Xác nhận hoàn thành', cancel: 'Xác nhận hủy', evaluate: 'Lưu đánh giá', vitals: review ? 'Lưu sinh hiệu' : 'Kiểm tra số đo',
            }[action]}
          </button>
        </div>
      </fieldset>
    </form>
  )
}
