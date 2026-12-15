import { useRef, useState } from 'react'
import { assignTrainingGroom, cancelTrainingSession, completeTrainingSession, createTrainingSession, startTrainingSession, evaluateTrainingSession, getHorseFitness, listTrainingSessions, listTrainingGrooms, recordTrainingVitals, updateTrainingSession } from '../../../api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getUploadLimits } from '../../../api/horseService.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { firstTrainingDate, sessionShift, shiftLabels, checkSchedule, buildTrainingSessionRequest, exerciseLabels, readSessionVolume, sameTrainingId, trainingRestriction, videoError } from './trainingRules.js'
import { surfaceLabels, intensityLabels, actionLabels, formatDate } from './sessionFormat.js'
import { QueryFeedback } from './SessionFeedback.jsx'
import EvaluationFields from './EvaluationFields.jsx'

function optionalNumber(form, name) {
  const value = form.get(name)
  return value ? Number(value) : null
}

function SessionFields({ session, plan }) {
  const today = getOwnerToday()
  const minDate = firstTrainingDate(plan, today)
  const [dateError, setDateError] = useState('')
  function selectDate(event) {
    const input = event.currentTarget
    if (input.value && input.valueAsDate?.getUTCDay() === 0) {
      input.value = ''
      setDateError('CLB nghỉ Chủ nhật. Vui lòng chọn ngày khác.')
    } else setDateError('')
  }
  const { exercise, load } = readSessionVolume(session?.volume)

  return (
    <div className="training-session-fields">
      <label className="training-field">
        <span>Ngày tập</span>
        <input name="sessionDate" type="date" min={minDate} max={plan?.endDate} defaultValue={session?.sessionDate || minDate} onChange={selectDate} required />
        {dateError ? <small className="training-error" role="alert">{dateError}</small> : <small>Đặt từ ngày mai, thứ Hai đến thứ Bảy.</small>}
      </label>
      <label className="training-field">
        <span>Loại bài tập</span>
        <select name="exercise" defaultValue={exercise} required>
          <option value="" disabled>Chọn loại bài tập</option>
          {Object.entries(exerciseLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="training-field">
        <span>Ca tập</span>
        <select name="shift" defaultValue={sessionShift(session)} required>
          <option value="" disabled>Chọn ca tập</option>
          {Object.entries(shiftLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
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
        <input name="volume" maxLength={100} defaultValue={load} placeholder="3 lượt × 200 m hoặc 20 phút chạy" />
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
      <label className="training-field"><span>Vận tốc (km/h)</span><input name="speedKmh" type="number" min="0" max="90" step="any" /></label>
      <label className="training-field"><span>Cân nặng (kg)</span><input name="weightKg" type="number" min="0" max="1500" step="any" /></label>
    </div>
  )
}

async function checkHorse(token, horseId, intensity, action) {
  const fitness = await getHorseFitness({ token, id: horseId })
  const restriction = trainingRestriction(fitness, intensity, action)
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
      if (session.sessionDate < getOwnerToday()) throw new Error('Buổi tập đã qua ngày, không thể đổi nhân viên chăm ngựa.')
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
      await checkHorse(token, session.horseId, session.intensity, action)
      return completeTrainingSession(options)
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

function GroomField({ session, options, required }) {
  const current = options.find(groom => sameTrainingId(groom.id, session?.groomId))
  const unavailable = session?.groomId != null && !current
  const names = new Set()
  const duplicates = new Set()
  for (const { fullName } of options) {
    if (names.has(fullName)) duplicates.add(fullName)
    names.add(fullName)
  }
  return (
    <label className="training-field">
      <span>Nhân viên chăm ngựa</span>
      <select name="groomId" required={required || unavailable} defaultValue={current?.id ?? ''}>
        {(required || unavailable) && <option value="" disabled>Chọn nhân viên chăm ngựa</option>}
        {!required && <option value={unavailable ? 'none' : ''}>Chưa phân công</option>}
        {options.map(({ id, fullName }) => (
          <option key={id} value={id}>{fullName}{duplicates.has(fullName) && ` · #${id}`}</option>
        ))}
      </select>
      {unavailable && <small>Nhân viên cũ không còn trong danh sách. Vui lòng chọn lại.</small>}
      <small>Chọn Groom đang phụ trách ngựa hoặc người trực thay. Phân công này chỉ áp dụng cho buổi tập.</small>
    </label>
  )
}

const bookingErrors = {
  GROOM_ALREADY_BOOKED: 'Nhân viên chăm ngựa đã có lịch trong ca này. Vui lòng chọn người khác.',
  SHIFT_HELD: 'Ca đã có HLV khác giữ. Hãy chọn ca hoặc ngày khác.',
  SHIFT_FULL: 'Ca đã đủ ngựa. Hãy chọn ca hoặc ngày khác.',
  SHIFT_ALREADY_BOOKED_FOR_HORSE: 'Ngựa đã có lịch trong ca này. Hãy chọn ca khác.',
  TRAINING_DAY_LOCKED: 'Buổi tập đã khóa từ ngày tập. Không thể sửa, dời hoặc hủy lịch.',
}

const videoErrors = {
  413: 'Video vượt giới hạn dung lượng. Hãy chọn tệp nhỏ hơn hoặc giảm số video.',
  415: 'Định dạng hoặc nội dung video không hợp lệ. Hãy chọn tệp MP4, WebM hoặc MOV.',
  502: 'Tải video không thành công. Vui lòng thử lại.',
  503: 'Hệ thống chưa sẵn sàng lưu video. Vui lòng liên hệ quản trị viên.',
}

export default function SessionActionForm({ action, role, session, plan, token, onClose, onSaved, onVitalsConflict }) {
  const [error, setError] = useState('')
  const [files, setFiles] = useState([])
  const limits = useApiQuery(getUploadLimits, token, { enabled: action === 'evaluate' })
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const assigning = action === 'assignGroom'
  const showGrooms = role === 'HEAD_TRAINER' && (assigning || action === 'create' || action === 'edit')
  const grooms = useApiQuery(listTrainingGrooms, token, { enabled: showGrooms })
  const missingGrooms = assigning ? !grooms.data?.length : showGrooms && grooms.loading

  async function submit(event) {
    event.preventDefault()
    if (submitting.current || missingGrooms) return
    const form = new FormData(event.currentTarget)
    const message = videoError(files, limits.data)
    if (message) return setError(message)
    for (const file of files) form.append('videos', file)
    submitting.current = true
    setPending(true)
    setError('')
    try {
      const result = await sessionOperation(action, token, session, plan, form)
      onSaved(result)
    } catch (requestError) {
      if (action === 'vitals' && requestError.code === 'VITALS_ALREADY_RECORDED') {
        onVitalsConflict()
      } else {
        const videoMessage = files.length > 0 && videoErrors[requestError.status]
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
        {(action === 'create' || action === 'edit') && <SessionFields key={plan?.id} session={session} plan={plan} />}
        {showGrooms && (
          <>
            <QueryFeedback query={grooms} loadingText="Đang tải danh sách nhân viên…" />
            {grooms.data?.length === 0 && <p role="status">Chưa có nhân viên chăm ngựa đang hoạt động.</p>}
            {grooms.data && !missingGrooms && (
              <GroomField session={session} options={grooms.data} required={assigning} />
            )}
          </>
        )}
        {action === 'cancel' && <label className="training-field"><span>Lý do hủy</span><textarea name="reason" rows="3" maxLength="500" required /></label>}
        {action === 'start' && <p>Bắt đầu buổi tập của {session.horseName}.</p>}
        {action === 'complete' && <p>Xác nhận {session.horseName} đã hoàn thành buổi tập ngày {formatDate(session.sessionDate)}.</p>}
        {action === 'evaluate' && <QueryFeedback query={limits} loadingText="Đang tải giới hạn video…"
          errorText="Không tải được giới hạn video. Bạn có thể thử lại hoặc gửi đánh giá không kèm video." />}
        {action === 'evaluate' && <EvaluationFields files={files} limits={limits.data}
          onFiles={next => { setFiles(next); setError('') }} />}
        {action === 'vitals' && <VitalsFields />}
        {pending && files.length > 0 && <p role="status" className="training-upload-status">
          <progress aria-label="Đang tải video" /> Đang tải {files.length} video và lưu đánh giá. Vui lòng giữ trang này mở.
        </p>}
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
