import { lazy, Suspense, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { getTrainingSimulation, saveSimulationBatch, startSimulationRun } from '../../../api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { readSessionVolume, sameTrainingId } from './trainingRules.js'
import { buildTimeline, clock, savedTimeline, stepMs, validSimulationTarget } from './trainingTimeline.js'
import { createPointWriter } from './simulationWriter.js'
import { forgetRun, loadSessionRun, rememberRun } from './simulationRecovery.js'
import { QueryFeedback } from './SessionFeedback.jsx'

const TrainingTrack = lazy(() => import('./TrainingTrack.jsx'))

// The timeline is deterministic. Keep only the last displayed index for this exact run and profile.
function recordingCheckpoint(session, run, profile, samples) {
  const key = ['training.pending.v1', run.writerUserId, session.id, run.runId].join('.')
  const signature = JSON.stringify([profile.distanceM, profile.intensity, profile.exercise])
  const savedIndex = run.points?.length - 1
  let start = Math.max(0, savedIndex)
  try {
    const pending = JSON.parse(localStorage.getItem(key))
    if (pending?.signature === signature && Number.isInteger(pending.index)
        && pending.index > start && pending.index < samples.length) start = pending.index
  } catch { /* Storage may be unavailable. The server checkpoint still works. */ }
  return {
    start,
    write(index) {
      try {
        localStorage.setItem(key, JSON.stringify({ signature, index }))
        return true
      } catch { return false }
    },
    acknowledge(ms) {
      if (ms != null && ms >= 0) forgetRun(run.writerUserId, session.id, run.runId)
      try {
        const pending = JSON.parse(localStorage.getItem(key))
        if (pending?.signature === signature && samples[pending.index]?.elapsedMs <= ms) localStorage.removeItem(key)
      } catch { /* Never treat storage errors as failed server writes. */ }
    },
  }
}

function Recording({ ref, token, session, run, samples, profile, blocked, onReload }) {
  const [checkpoint] = useState(() => recordingCheckpoint(session, run, profile, samples))
  const { start } = checkpoint
  const [storageFailed, setStorageFailed] = useState(false)
  const index = useRef(start)
  const frozen = useRef(false)
  const [saved, setSaved] = useState(run.lastSavedElapsedMs)
  const [failure, setFailure] = useState(null)
  const [saving, setSaving] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [flush] = useState(() => createPointWriter(samples, run,
    body => saveSimulationBatch({ token, id: session.id, body })))

  const save = useCallback(async () => {
    setSaving(true)
    try {
      const through = await flush(index.current)
      checkpoint.acknowledge(through)
      setSaved(through)
      setFailure(null)
      return true
    } catch (error) {
      setFailure(error)
      return false
    } finally {
      setSaving(false)
    }
  }, [flush, checkpoint])

  const progress = useCallback(next => {
    if (frozen.current) return
    const previous = samples[index.current]
    index.current = next
    setStorageFailed(!checkpoint.write(next))
    const crossedBatch = Math.floor(samples[next].elapsedMs / 5000) > Math.floor(previous.elapsedMs / 5000)
    if (next === samples.length - 1 || crossedBatch) save()
  }, [samples, save, checkpoint])

  useEffect(() => {
    const persist = () => { flush(index.current).then(checkpoint.acknowledge).catch(() => {}) }
    window.addEventListener('pagehide', persist)
    window.addEventListener('online', save)
    const timer = setTimeout(() => {
      checkpoint.acknowledge(run.lastSavedElapsedMs ?? -1)
      if (start * stepMs > (run.lastSavedElapsedMs ?? -1)) {
        setStorageFailed(!checkpoint.write(index.current))
        save()
      }
    }, 0)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', persist)
      window.removeEventListener('online', save)
      persist()
    }
  }, [flush, run.lastSavedElapsedMs, save, checkpoint, start])

  useEffect(() => {
    if (!blocked) return
    const timer = setTimeout(save, 0)
    return () => clearTimeout(timer)
  }, [blocked, save])

  useImperativeHandle(ref, () => ({
    resume() {
      frozen.current = false
      setFinishing(false)
    },
    async finish() {
      frozen.current = true
      setFinishing(true)
      if (!await save()) {
        frozen.current = false
        setFinishing(false)
        throw new Error('Chưa lưu hết mô phỏng. Hãy thử lại trước khi hoàn thành buổi tập.')
      }
    },
  }), [save])

  const closed = failure?.status === 409 || failure?.status === 403
  return <>
    <div className="training-session-feedback" role="status">
      {storageFailed && <p>Trình duyệt không lưu được bản tạm. Hãy đợi máy chủ xác nhận trước khi đóng trang.</p>}
      {failure ? <div className="training-error">{failure.message}{' '}
        <button className="training-button" type="button" disabled={saving} onClick={closed ? onReload : save}>
          {closed ? 'Tải lại lượt' : 'Thử lưu lại'}
        </button>
      </div> : saving || saved == null ? 'Đang lưu mô phỏng…' : 'Đã lưu mô phỏng đến ' + clock(saved / 1000)}
    </div>
    <TrainingTrack horseName={session.horseName} samples={samples} initialIndex={start} recording
      stopped={blocked || finishing || Boolean(failure)} onProgress={progress} onPause={save} />
  </>
}

function Replay({ session, run, onReload }) {
  const [open, setOpen] = useState(false)
  const data = useMemo(() => savedTimeline(run.points), [run.points])
  const last = data.at(-1)
  return <>
    <div className="training-session-actions training-session-feedback">
      <strong>Mô phỏng 3D · Chỉ xem</strong>
      {last ? <>
        <span>{clock(last.elapsedMs / 1000)} · {Math.round(last.distance)} m</span>
        <button type="button" className="training-button" onClick={() => setOpen(!open)}>{open ? 'Thu gọn' : 'Xem lại mô phỏng'}</button>
      </> : <span>{run.points?.length ? 'Dữ liệu chưa hỗ trợ phát lại.'
        : run.status === 'ACTIVE' ? 'Đang chờ mốc đầu tiên.' : 'Lượt này chưa lưu mốc nào.'}</span>}
      {run.status === 'ACTIVE' && <button className="training-button" type="button" onClick={onReload}>Cập nhật</button>}
    </div>
    {open && last && <TrainingTrack horseName={session.horseName} samples={data} />}
  </>
}

// BE locks the writer account. Web Locks also prevents two tabs of that account writing the same run.
function SimulationRun({ ref, run, session, token, userId, canWrite, blocked, onReload, onStart, starting }) {
  const [lock, setLock] = useState(navigator.locks ? 'waiting' : 'acquired')
  const [resumeExpired, setResumeExpired] = useState(false)
  // A planned session may be edited in another tab. Keep one profile for display, storage and resume.
  const [profile] = useState(() => run.points?.[0]?.payload?.profile ?? {
    distanceM: session.distanceM,
    intensity: session.intensity,
    exercise: readSessionVolume(session.volume).exercise,
  })
  const mine = sameTrainingId(run.writerUserId, userId)
  const writable = (canWrite || blocked) && ['PLANNED', 'IN_PROGRESS'].includes(session.status) && mine && (run.status === 'ACTIVE' || resumeExpired)
  useEffect(() => {
    if (!writable || !navigator.locks) return
    const controller = new AbortController()
    navigator.locks.request('training-simulation-' + run.runId, { ifAvailable: true }, async granted => {
      if (controller.signal.aborted) return
      setLock(granted ? 'acquired' : 'other')
      if (granted) await new Promise(resolve => controller.signal.addEventListener('abort', resolve, { once: true }))
    }).catch(() => setLock('other'))
    return () => controller.abort()
  }, [run.runId, writable])

  const saved = useMemo(() => savedTimeline(run.points), [run.points])
  const compatible = saved.length === (run.points?.length ?? 0)
    && saved.every((point, i) => point.elapsedMs === i * stepMs)
    && (saved.at(-1)?.elapsedMs ?? null) === (run.lastSavedElapsedMs ?? null)
  const samples = useMemo(() => {
    if (!writable || !compatible) return []
    const timeline = buildTimeline(profile)
    if (!timeline.length || saved.length >= timeline.length) return []
    if (!saved.length) timeline[0].profile = profile
    return saved.concat(timeline.slice(saved.length))
  }, [profile, saved, writable, compatible])
  if (!samples.length || lock === 'other') {
    return <>
      <Replay run={run} session={session} onReload={onReload} />
      {run.status === 'EXPIRED' && canWrite && <div className="training-session-actions training-session-feedback">
        <span>Lượt ghi đã hết hạn.</span>
        {mine && compatible && saved.length < buildTimeline(profile).length && !resumeExpired
          ? <button type="button" className="training-button" onClick={() => setResumeExpired(true)}>Tiếp tục ghi</button>
          : <button type="button" className="training-button" disabled={starting} onClick={onStart}>Bắt đầu lượt mới</button>}
      </div>}
    </>
  }
  if (lock === 'waiting') return <p role="status">Đang kiểm tra quyền ghi…</p>
  const changed = profile.distanceM !== session.distanceM || profile.intensity !== session.intensity
    || profile.exercise !== readSessionVolume(session.volume).exercise
  return <>
    {changed && <p role="status" className="training-session-feedback">Lịch đã thay đổi. Lượt này vẫn dùng thông số lúc bắt đầu với cự ly {profile.distanceM} m.</p>}
    <Recording ref={ref} token={token} session={session} run={run} profile={profile} samples={samples} blocked={blocked} onReload={onReload} />
  </>
}

export default function SessionSimulation({ ref, token, session, userId, canWrite, autoStart, blocked }) {
  const id = session.id
  const load = useCallback(options => loadSessionRun(getTrainingSimulation, options, userId, session.status),
    [userId, session.status])
  const query = useApiQuery(load, token, { id })
  const [created, setCreated] = useState(null)
  const [error, setError] = useState(null)
  const [starting, setStarting] = useState(false)
  const attempted = useRef(false)
  const writing = useRef(null)
  const validTarget = validSimulationTarget(session)
  const run = created || query.data
  // hasData describes saved points. A run can already own the writer lock before its first point.
  const mayStart = canWrite && !run?.runId && run?.hasData === false && validTarget
  const start = useCallback(async () => {
    setError(null)
    setStarting(true)
    try {
      const result = await startSimulationRun({ id, token })
      rememberRun(userId, id, result.runId)
      setCreated({ ...result, writerUserId: result.writerUserId ?? userId, points: [] })
    } catch (failure) {
      setError(failure)
    } finally {
      setStarting(false)
    }
  }, [id, token, userId])

  useEffect(() => {
    if (!autoStart || !mayStart || attempted.current) return
    const timer = setTimeout(() => {
      attempted.current = true
      start()
    }, 0)
    return () => clearTimeout(timer)
  }, [autoStart, mayStart, start])

  useImperativeHandle(ref, () => ({
    resume() { writing.current?.resume() },
    finish() {
      if (starting) throw new Error('Đang mở lượt mô phỏng. Vui lòng chờ trong giây lát.')
      return writing.current?.finish()
    },
  }), [starting])

  function reload() {
    setCreated(null)
    setError(null)
    query.reload()
  }

  if (!run) return <QueryFeedback query={query} loadingText="Đang tải dữ liệu mô phỏng…" />
  if (!run.runId && session.status === 'PLANNED' && !canWrite) return null
  if (!run.runId) return <div className="training-session-actions training-session-feedback">
    <span>{error?.message || (canWrite && !validTarget ? 'Thiếu cự ly hoặc cường độ để mô phỏng.' : run.message || 'Chưa có dữ liệu mô phỏng.')}</span>
    {mayStart && !error && <button className="training-button" type="button" disabled={starting} onClick={start}>{starting ? 'Đang mở…' : 'Chạy mô phỏng 3D'}</button>}
    {error && <button className="training-button" type="button" onClick={reload}>Tải lại lượt</button>}
  </div>
  return <Suspense fallback={<p role="status">Đang dựng trường đua…</p>}>
    {error && <div role="alert" className="training-error">{error.message} <button className="training-button" onClick={reload}>Tải lại lượt</button></div>}
    <SimulationRun key={run.runId} ref={writing} token={token} session={session} run={run} userId={userId}
      onStart={start} starting={starting} canWrite={canWrite && validTarget} blocked={blocked} onReload={reload} />
  </Suspense>
}
