import { lazy, Suspense, useCallback, useState } from 'react'
import { getTrainingSimulation, listHorseSimulations } from '../../../client-api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { OwnerPagination, QueryFeedback } from './SessionFeedback.jsx'
import { formatDate } from './sessionFormat.js'
import { clock, savedTimeline } from './trainingTimeline.js'
import SimulationSummary from './SimulationSummary.jsx'

const TrainingTrack = lazy(() => import('./TrainingTrack.jsx'))

function HistoricalReplay({ token, item, horseName }) {
  const load = useCallback(options => getTrainingSimulation({ ...options, runId: item.runId }), [item.runId])
  const query = useApiQuery(load, token, { id: item.sessionId })
  const run = query.data
  if (!run) return <QueryFeedback query={query} loadingText="Đang mở lượt mô phỏng…" />
  // Older servers ignore runId and return the current run.
  if (run.runId !== item.runId) return <p role="status">Máy chủ chưa trả về đúng lượt đã chọn. Chưa thể phát lại lượt này.</p>
  if (!run.points?.length) return <div className="training-row-actions">
    <span role="status">{run.status === 'ACTIVE' ? 'Đang chờ mốc đầu tiên.' : 'Lượt này chưa lưu mốc nào.'}</span>
    {run.status === 'ACTIVE' && <button type="button" className="training-button" onClick={query.reload}>Cập nhật</button>}
  </div>
  const samples = savedTimeline(run.points)
  return <>
    <SimulationSummary points={run.points} />
    {samples.length !== run.points.length ? <p role="status">Lượt này chưa có đủ dữ liệu để phát lại.</p> :
      <Suspense fallback={<p role="status">Đang dựng trường đua…</p>}>
        <TrainingTrack horseName={horseName} samples={samples} />
      </Suspense>}
  </>
}

export default function SimulationHistory({ token, horseId, horseName, onSession }) {
  const [selected, setSelected] = useState(null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(0)
  const valid = !from || !to || from <= to
  const request = useCallback(options => listHorseSimulations({ ...options, from, to }), [from, to])
  const query = useApiQuery(request, token, { enabled: valid, id: horseId, page, size: 10 })
  const rows = query.data?.content ?? query.data?.items
  const replay = rows?.find(item => item.runId === selected)
  return <section className="training-distance" aria-label="Lịch sử mô phỏng">
    <h3>Lịch sử mô phỏng</h3>
    <div className="training-row-actions">
      <label className="training-field">Từ ngày
        <input type="date" value={from} max={to} onChange={e => { setFrom(e.target.value); setPage(0) }} />
      </label>
      <label className="training-field">Đến ngày
        <input type="date" value={to} min={from} onChange={e => { setTo(e.target.value); setPage(0) }} />
      </label>
    </div>
    {!valid && <p role="alert" className="training-error">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p>}
    <QueryFeedback query={query} loadingText="Đang tải lịch sử mô phỏng…" />
    {rows?.length === 0 && <p>Chưa có lượt mô phỏng trong khoảng này.</p>}
    <ul>{rows?.map(item => <li key={item.runId}>
      <span>{formatDate(item.sessionDate)} {item.startedAt?.slice(11, 19)}</span>
      <span>{item.lastSavedElapsedMs != null && clock(item.lastSavedElapsedMs / 1000) + ' · '}{item.pointCount} mốc</span>
      <div className="training-row-actions">
        <button type="button" className="training-button" aria-expanded={item === replay}
          onClick={() => setSelected(item === replay ? null : item.runId)}>{item === replay ? 'Thu gọn' : 'Phát lại lượt này'}</button>
        <button type="button" className="training-button" onClick={() => onSession(item.sessionId)}>Xem buổi tập</button>
      </div>
    </li>)}</ul>
    {replay && <HistoricalReplay key={replay.runId} token={token} item={replay} horseName={horseName} />}
    <OwnerPagination page={page} setPage={setPage} totalPages={query.data?.page?.totalPages ?? query.data?.totalPages} />
  </section>
}
