import { useRef, useState } from 'react'
import { getHorse, horseHealthStatuses } from '../../../../api/horseService.js'
import { getHorseFitness, listAllClubTrainingHorses } from '../../../../api/trainingService.js'
import { updateTrainingLock } from '../../../../api/trainingLockService.js'
import { VetDialog, VetIcon } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths } from '../../../routes/workspaceRoutes.js'
import './TrainingLocks.css'

async function loadLockDetails(options) {
  const [horse, fitness] = await Promise.all([getHorse(options), getHorseFitness(options)])
  return { horse, fitness }
}

function LockDetails({ token, horseId }) {
  const query = useApiQuery(loadLockDetails, token, { id: horseId, keepPreviousData: true })
  const [action, setAction] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const { horse, fitness } = query.data ?? {}
  const locked = query.loading || query.error ? result?.trainingLocked ?? fitness?.trainingLocked : fitness?.trainingLocked
  const placing = action === 'place'
  const actionLabel = placing ? 'Đặt khóa tập' : 'Gỡ khóa tập'

  function closeDialog() {
    if (submitting.current) return
    setAction(null)
    setError('')
  }

  async function save(event) {
    event.preventDefault()
    if (submitting.current) return
    const reason = new FormData(event.currentTarget).get('reason').trim()
    if (!reason) {
      setError('Vui lòng nhập lý do.')
      return
    }
    submitting.current = true
    setPending(true)
    setError('')
    try {
      const saved = await updateTrainingLock({ id: horseId, locked: placing, reason, token })
      setResult(saved)
      setAction(null)
      query.reload()
    } catch (err) {
      setError(err.message)
      if (err.status === 409) query.reload()
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <section className="vet-panel" aria-labelledby="lock-details-title">
      <header className="vet-panel-header">
        <h2 id="lock-details-title">{horse ? horse.name : 'Trạng thái khóa tập'}</h2>
        {typeof locked === 'boolean' && <span className="vet-badge" data-tone={locked ? 'injured' : 'ready'}>
          <VetIcon name={locked ? 'lock' : 'unlock'} /> {locked ? 'Đang khóa huấn luyện' : 'Không khóa huấn luyện'}
        </span>}
      </header>
      <div className="vet-lock-body">
        {query.loading && <p role="status">Đang kiểm tra trạng thái khóa…</p>}
        {query.error && <div className="vet-lock-body-feedback">
          <p className="vet-message vet-error" role="alert">{query.error.message}</p>
          <button type="button" className="vet-button" onClick={query.reload}>Tải lại trạng thái</button>
        </div>}
        {horse && (
          <>
            <dl className="vet-lock-facts">
              <div><dt>Mã ngựa</dt><dd>{horse.code}</dd></div>
              <div><dt>Sức khỏe</dt><dd>{horseHealthStatuses[fitness?.healthStatus] || 'Chưa đánh giá'}</dd></div>
              <div><dt>Ô chuồng</dt><dd>{horse.stallCode || 'Chưa xếp chuồng'}</dd></div>
            </dl>
            <div className="vet-actions">
              {!query.error && typeof locked === 'boolean' && (locked || horse.lifeStatus === 'ACTIVE') && (
                <button type="button" className={`vet-button ${locked ? 'vet-primary' : 'vet-danger-button'}`}
                  onClick={() => { setError(''); setAction(locked ? 'lift' : 'place') }} disabled={query.loading}>
                  <VetIcon name={locked ? 'unlock' : 'lock'} />{locked ? 'Gỡ khóa tập' : 'Đặt khóa tập'}
                </button>
              )}
              <a className="vet-button" href={`${medicalPaths.health}?horseId=${horseId}`}>Xem hồ sơ y tế</a>
            </div>
          </>
        )}
        {result && (
          <div className="vet-lock-body-feedback">
            <p className="vet-message" role="status">{result.trainingLocked
              ? `Đã đặt khóa tập. Số buổi được tạm chặn: ${result.blockedSessions ?? 0}.`
              : 'Đã gỡ khóa tập.'}</p>
            {(result.warnings?.length > 0 || result.inProgressSessionIds?.length > 0) && (
              <div className="vet-message vet-error" role="alert">
                {result.warnings?.length > 0 && <ul>{result.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
                {result.inProgressSessionIds?.length > 0 && <p>Buổi tập đang diễn ra: {result.inProgressSessionIds.map((id) => `#${id}`).join(', ')}. Hãy kiểm tra với HLV phụ trách.</p>}
              </div>
            )}
          </div>
        )}
      </div>
      {action && <VetDialog title={actionLabel} onClose={closeDialog}>
        <form onSubmit={save}>
          <p>{horse?.name} · {horse?.code}</p>
          <label className="vet-field">
            <span>{placing ? 'Lý do đặt khóa' : 'Lý do gỡ khóa'}</span>
            <textarea name="reason" required maxLength={500} rows={4} autoFocus disabled={pending} />
          </label>
          {error && <p className="vet-message vet-error" role="alert">{error}</p>}
          <div className="vet-actions">
            <button type="button" className="vet-button" onClick={closeDialog} disabled={pending}>Hủy</button>
            <button type="submit" className={`vet-button ${placing ? 'vet-danger-button' : 'vet-primary'}`} disabled={pending}>
              {pending ? 'Đang lưu…' : `Xác nhận ${actionLabel.toLocaleLowerCase('vi')}`}
            </button>
          </div>
        </form>
      </VetDialog>}
    </section>
  )
}

export default function TrainingLockWorkspace({ token, horseId }) {
  const roster = useApiQuery(listAllClubTrainingHorses, token)
  const [selected, setSelected] = useState(horseId ?? '')
  const horses = roster.data ?? []
  const hasDirectHorse = selected && !horses.some((horse) => String(horse.id) === selected)

  return (
    <div className="vet-lock-workspace">
      <DashboardHeading title="Khóa huấn luyện" description="Đặt hoặc gỡ lệnh khóa tập cho từng ngựa và xem các buổi bị ảnh hưởng." />
      <section className="vet-panel vet-lock-body" aria-label="Chọn ngựa">
        <label className="vet-field">
          <span>Ngựa trong câu lạc bộ</span>
          <select value={selected} onChange={(event) => setSelected(event.target.value)} disabled={roster.loading}>
            <option value="">Chọn ngựa</option>
            {hasDirectHorse && <option value={selected}>Hồ sơ ngựa #{selected}</option>}
            {horses.map((horse) => <option value={horse.id} key={horse.id}>{horse.name} · {horse.code}</option>)}
          </select>
        </label>
        {roster.loading && <p role="status">Đang tải danh sách ngựa…</p>}
        {roster.error && <div className="vet-lock-body-feedback">
          <p className="vet-message vet-error" role="alert">{roster.error.message}</p>
          <button className="vet-button" type="button" onClick={roster.reload}>Thử lại</button>
        </div>}
        {!roster.loading && !roster.error && horses.length === 0 && <p>Chưa có ngựa trong câu lạc bộ.</p>}
      </section>
      {selected && <LockDetails key={selected} token={token} horseId={selected} />}
    </div>
  )
}
