import { lazy, Suspense, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { getTrainingSimulation, saveSimulationBatch, startSimulationRun } from '../../../client-api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { useTrainingRules } from './trainingConfig.js'
import { readSessionVolume, sameTrainingId, trainingConflictMessages } from './trainingRules.js'
import { buildTimeline, clock, completionProgress, savedTimeline, simulationProfile, validSimulationTarget } from './trainingTimeline.js'
import { createPointWriter } from './simulationWriter.js'
import { forgetRun, loadSessionRun, rememberRun } from './simulationRecovery.js'
import { QueryFeedback } from './SessionFeedback.jsx'
import SimulationSummary from './SimulationSummary.jsx'

const TrainingTrack = lazy(() => import('./TrainingTrack.jsx'))

function checkpointKey(session, run) {
  return ['training.pending.v1', run.writerUserId, session.id, run.runId].join('.')
}

function recordingProfile(session, run, fitness, rules) {
  if (run.points?.length) return run.points[0]?.payload?.profile
  // If the first upload failed, the server may have newer fitness data on reload.
  try {
    const pending = JSON.parse(localStorage.getItem(checkpointKey(session, run)))
    if (pending?.profile && pending.index >= 0) return pending.profile
  } catch { /* No usable offline checkpoint. */ }
  return simulationProfile(session, fitness, rules)
}
function recordingCheckpoint(session, run, profile, samples) {
  const key = checkpointKey(session, run)
  const signature = JSON.stringify(profile)
  const savedIndex = run.points?.length - 1
  let start = Math.max(0, savedIndex)
  try {
    const pending = JSON.parse(localStorage.getItem(key))
    if (JSON.stringify(pending?.profile) === signature && Number.isInteger(pending.index)
        && pending.index > start && pending.index < samples.length) start = pending.index
  } catch { /* Storage may be unavailable. The server checkpoint still works. */ }
  return {
    start,
    write(index) {
      try {
        localStorage.setItem(key, JSON.stringify({ profile, index }))
        return true
      } catch { return false }
    },
    acknowledge(ms) {
      if (ms != null && ms >= 0) forgetRun(run.writerUserId, session.id, run.runId)
      try {
        const pending = JSON.parse(localStorage.getItem(key))
        if (JSON.stringify(pending?.profile) === signature && samples[pending.index]?.elapsedMs <= ms) localStorage.removeItem(key)
      } catch { /* Never treat storage errors as failed server writes. */ }
    },
  }
}

function Recording({ ref, token, session, run, samples, profile, blocked, onReload }) {
  const [checkpoint] = useState(() => recordingCheckpoint(session, run, profile, samples))
  const { start } = checkpoint
  const [storageFailed, setStorageFailed] = useState(false)
  const index = useRef(start)
  const track = useRef(null)
  const [saved, setSaved] = useState(run.lastSavedElapsedMs)
  const [failure, setFailure] = useState(null)
  const [saving, setSaving] = useState(false)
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
      if (samples[start].elapsedMs > (run.lastSavedElapsedMs ?? -1)) {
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
  }, [flush, run.lastSavedElapsedMs, save, checkpoint, start, samples])

  useEffect(() => {
    if (!blocked) return
    const timer = setTimeout(save, 0)
    return () => clearTimeout(timer)
  }, [blocked, save])

  useImperativeHandle(ref, () => ({
    resume() {
      track.current?.resume()
    },
    async finish() {
      if (!await save()) {
        throw new Error('Chưa lưu hết mô phỏng. Hãy thử lại trước khi hoàn thành buổi tập.')
      }
    },
  }), [save])

  const closed = failure?.status === 409 || failure?.status === 403
  return <>
    <div className="training-session-feedback" role="status">
      {storageFailed && <p>Trình duyệt không lưu được bản tạm. Hãy đợi máy chủ xác nhận trước khi đóng trang.</p>}
      {failure ? <div className="training-error">{trainingConflictMessages[failure.code] || failure.message}{' '}
        <button className="training-button" type="button" disabled={saving} onClick={closed ? onReload : save}>
          {closed ? 'Tải lại lượt' : 'Thử lưu lại'}
        </button>
      </div> : saving || saved == null ? 'Đang lưu mô phỏng…' : 'Đã lưu mô phỏng đến ' + clock(saved / 1000)}
    </div>
    {saved === samples.at(-1)?.elapsedMs && <>
      <SimulationSummary points={samples} />
      <p className="training-session-feedback">Đã lưu mô phỏng. Bấm “Xác nhận hoàn thành” để kết thúc buổi tập.</p>
    </>}
    <Suspense fallback={<p role="status">Đang dựng trường đua…</p>}>
      <TrainingTrack ref={track} horseName={session.horseName} samples={samples} initialIndex={start} recording
        stopped={blocked || Boolean(failure)} onProgress={progress} onPause={save} />
    </Suspense>
  </>
}

function Replay({ session, run, onReload }) {
  const [open, setOpen] = useState(false)
  const data = useMemo(() => savedTimeline(run.points), [run.points])
  const playable = data.length > 0 && data.length === run.points?.length
  return <>
    <SimulationSummary points={run.points} />
    <div className="training-session-actions training-session-feedback">
      <strong>Mô phỏng 3D · Chỉ xem</strong>
      {playable ? (
        <button type="button" className="training-button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Thu gọn' : 'Xem lại mô phỏng'}</button>
      ) : <span>{run.points?.length ? 'Dữ liệu chưa hỗ trợ phát lại.'
        : run.status === 'ACTIVE' ? 'Đang chờ mốc đầu tiên.' : 'Lượt này chưa lưu mốc nào.'}</span>}
      {run.status === 'ACTIVE' && <button className="training-button" type="button" onClick={onReload}>Cập nhật</button>}
    </div>
    {open && playable && <TrainingTrack horseName={session.horseName} samples={data} />}
  </>
}

// BE locks the writer account. Web Locks also prevents two tabs of that account writing the same run.
function SimulationRun({ ref, run, session, fitness, token, userId, canWrite, blocked, onReload, onStart, starting, reviewing }) {
  const [lock, setLock] = useState(navigator.locks ? 'waiting' : 'acquired')
  const [resumeExpired, setResumeExpired] = useState(false)
  const rules = useTrainingRules()
  const [profile] = useState(() => recordingProfile(session, run, fitness, rules))
  const mine = sameTrainingId(run.writerUserId, userId)
  const writable = (canWrite || blocked) && session.status === 'IN_PROGRESS' && mine && (run.status === 'ACTIVE' || resumeExpired)
  useEffect(() => {
    if (!writable || !navigator.locks) return
    const controller = new AbortController()
    // StrictMode can dispose the first effect before Edge grants its pending lock.
    const timer = setTimeout(() => {
      const { signal } = controller
      if (signal.aborted) return
      navigator.locks.request('training-simulation-' + run.runId, { ifAvailable: true }, async granted => {
        if (signal.aborted) return
        setLock(granted ? 'acquired' : 'other')
        if (granted) await new Promise(resolve => signal.addEventListener('abort', resolve, { once: true }))
      }).catch(() => { if (!signal.aborted) setLock('other') })
    }, 0)
    return () => { clearTimeout(timer); controller.abort() }
  }, [run.runId, writable])

  const saved = useMemo(() => savedTimeline(run.points), [run.points])
  const compatible = Boolean(profile?.stepMs) && saved.length === (run.points?.length ?? 0)
    && saved.every((point, i) => point.elapsedMs === i * profile.stepMs)
    && (saved.at(-1)?.elapsedMs ?? null) === (run.lastSavedElapsedMs ?? null)
  const samples = useMemo(() => {
    if (!writable || !compatible) return []
    const timeline = buildTimeline(profile)
    if (!timeline.length || saved.length >= timeline.length) return []
    if (!saved.length) timeline[0].profile = profile
    return saved.concat(timeline.slice(saved.length))
  }, [profile, saved, writable, compatible])
  if (!samples.length || lock === 'other') {
    const expectedPoints = canWrite && mine && compatible ? buildTimeline(profile).length : 0
    return <>
      {mine && canWrite && !profile?.stepMs && <p className="training-session-feedback" role="status">
        {saved.length ? 'Lượt cũ chỉ hỗ trợ phát lại vì chưa lưu thông số mô phỏng.' : 'Chưa có đủ dữ liệu để mô phỏng.'}
      </p>}
      <Replay run={run} session={session} onReload={onReload} />
      {expectedPoints > 0 && saved.length === expectedPoints &&
        <p className="training-session-feedback">Đã lưu mô phỏng. Bấm “Xác nhận hoàn thành” để kết thúc buổi tập.</p>}
      {run.status === 'EXPIRED' && canWrite && !reviewing && <div className="training-session-actions training-session-feedback">
        <span>Lượt ghi đã hết hạn.</span>
        {saved.length < expectedPoints && !resumeExpired
          ? <button type="button" className="training-button" onClick={() => setResumeExpired(true)}>Tiếp tục ghi</button>
          : <button type="button" className="training-button" disabled={starting} onClick={onStart}>Bắt đầu lượt mới</button>}
      </div>}
    </>
  }
  if (lock === 'waiting') return <p role="status">Đang kiểm tra quyền ghi…</p>
  const changed = profile.distanceM !== session.distanceM || profile.intensity !== session.intensity
    || profile.exercise !== readSessionVolume(session).exercise
  return <>
    <p className="training-session-feedback">
      {profile.usesHistory || profile.usesWeight
        ? 'Mô phỏng theo ' + [profile.usesWeight && 'cân nặng', profile.usesHistory && 'nhịp tim sau tập cùng cường độ'].filter(Boolean).join(' và ') + ' của ' + session.horseName + '.'
        : 'Chưa có số đo phù hợp. Mô phỏng dùng cấu hình theo cường độ và trạng thái sức khỏe.'}
    </p>
    {changed && <p role="status" className="training-session-feedback">Lịch đã thay đổi. Lượt này vẫn dùng thông số lúc bắt đầu với cự ly {profile.distanceM} m.</p>}
    <Recording ref={ref} token={token} session={session} run={run} profile={profile} samples={samples} blocked={blocked || reviewing} onReload={onReload} />
  </>
}

export default function SessionSimulation({ ref, token, session, fitness, userId, canWrite, autoStart, blocked, reviewing }) {
  const rules = useTrainingRules()
  const id = session.id
  const load = useCallback(options => loadSessionRun(getTrainingSimulation, options, userId, session.status),
    [userId, session.status])
  const query = useApiQuery(load, token, { id })
  const [created, setCreated] = useState(null)
  const [error, setError] = useState(null)
  const [starting, setStarting] = useState(false)
  const attempted = useRef(false)
  const writing = useRef(null)
  const validTarget = validSimulationTarget(session, rules) && sameTrainingId(fitness?.horseId, session.horseId)
  const run = created || query.data
  // hasData describes saved points. A run can already own the writer lock before its first point.
  const mayStart = canWrite && !reviewing && !run?.runId && run?.hasData === false && validTarget
  const opening = useRef(false)
  const start = useCallback(async () => {
    if (opening.current) return
    opening.current = true
    setError(null)
    setStarting(true)
    try {
      const result = await startSimulationRun({ id, token })
      rememberRun(userId, id, result.runId)
      setCreated({ ...result, writerUserId: result.writerUserId ?? userId, points: [] })
    } catch (failure) {
      setError(failure)
    } finally {
      opening.current = false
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
    async finish() {
      if (opening.current || !run || error) {
        throw new Error('Chưa thể kiểm tra lượt mô phỏng. Hãy tải lại lượt rồi thử lại.')
      }
      await writing.current?.finish()
      let latest = await getTrainingSimulation({ id, token })
      // The default lookup skips expired runs with no points.
      if (run.status === 'EXPIRED' && !run.hasData && latest.status !== 'ACTIVE') {
        latest = await getTrainingSimulation({ id, token, runId: run.runId })
      }
      if ((latest.runId ?? null) !== (run.runId ?? null)) {
        throw new Error('Lượt mô phỏng đã thay đổi. Hãy tải lại buổi tập.')
      }
      return completionProgress(latest)
    },
  }), [id, token, run, error])

  function reload() {
    setCreated(null)
    setError(null)
    query.reload()
  }

  if (!run) return <QueryFeedback query={query} loadingText="Đang tải dữ liệu mô phỏng…" />
  if (run.runId && !run.points?.length && !fitness && session.status === 'IN_PROGRESS'
      && sameTrainingId(run.writerUserId, userId)) return <p role="status">Chưa có dữ liệu thể trạng để tiếp tục mô phỏng.</p>
  if (!run.runId) return <div className="training-session-actions training-session-feedback">
    <span>{trainingConflictMessages[error?.code] || error?.message || (canWrite && !validTarget ? 'Cần loại bài, cự ly và cường độ hợp lệ để mô phỏng.' : run.message || 'Chưa có dữ liệu mô phỏng.')}</span>
    {mayStart && !error && <button className="training-button" type="button" disabled={starting} onClick={start}>{starting ? 'Đang mở…' : 'Chạy mô phỏng 3D'}</button>}
    {error && <button className="training-button" type="button" onClick={reload}>Tải lại lượt</button>}
  </div>
  return <Suspense fallback={<p role="status">Đang dựng trường đua…</p>}>
    {error && <div role="alert" className="training-error">{error.message} <button className="training-button" onClick={reload}>Tải lại lượt</button></div>}
    <SimulationRun key={run.runId} ref={writing} fitness={fitness} token={token} session={session} run={run} userId={userId}
      onStart={start} starting={starting} canWrite={canWrite && (validTarget || run.hasData)} blocked={blocked} reviewing={reviewing} onReload={reload} />
  </Suspense>
}
