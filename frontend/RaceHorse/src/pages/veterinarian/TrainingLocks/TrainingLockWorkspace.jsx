import { useRef, useState } from 'react'
import { getHorse, getHorseMedicalHistory, horseHealthStatuses } from '../../../../api/horseService.js'
import { listAllClubTrainingHorses } from '../../../../api/trainingService.js'
import { getTrainingLockHistory, updateTrainingLock } from '../../../../api/trainingLockService.js'
import { VetDialog, VetIcon } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths } from '../../../routes/workspaceRoutes.js'
import { HorsePhoto, LockImpact, MedicalError, QueryNotice } from '../../../features/medical/MedicalFeedback.jsx'
import { LockHistoryRows } from '../../../features/medical/MedicalReadViews.jsx'
import { canLiftTrainingLock } from '../../../features/medical/medicalRules.js'
import { checkTemplateForSlot, clearanceRecorded, currentShift } from '../../../features/medical/monitoring.js'
import CheckDialog from '../../../features/medical/CheckDialog.jsx'
import { getCheckWeek } from '../../../../api/medicalRecordsService.js'
import { getOwnerToday } from '../../horse-owner/horseDates.js'
import './TrainingLocks.css'

function LockDetails({ token, horseId }) {
  const query = useApiQuery(getHorse, token, { id: horseId, keepPreviousData: true })
  const history = useApiQuery(getTrainingLockHistory, token, { id: horseId, keepPreviousData: true })
  const exams = useApiQuery(getHorseMedicalHistory, token, { id: horseId, keepPreviousData: true })
  const [action, setAction] = useState(null)
  const [checkForm, setCheckForm] = useState(null)
  const [checkMessage, setCheckMessage] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const horse = query.data
  const activeLocks = history.data?.filter((entry) => !entry.liftedAt) ?? []
  const locked = activeLocks.length > 0 || horse?.trainingLocked
  const ready = !!query.data && !query.loading && !!history.data && !history.loading
  const checks = useApiQuery(getCheckWeek, token, { id: horseId, search: getOwnerToday(), enabled: Boolean(locked) })
  const cleared = clearanceRecorded(checks.data, activeLocks)
  const recoveryConfirmed = !!exams.data && !exams.loading && activeLocks.length > 0
    && activeLocks.every((entry) => canLiftTrainingLock(horse, entry, exams.data.items[0]))
  const readyToLift = ready && cleared && recoveryConfirmed
  const canRecordCheck = ready && horse.lifeStatus === 'ACTIVE' && activeLocks.length > 0 && !!checks.data && !checks.loading
  const placing = action === 'place'
  const actionLabel = placing ? 'Khóa khẩn cấp' : 'Gỡ khóa tập'
  const allowed = placing ? ready && !locked && horse.lifeStatus === 'ACTIVE' : readyToLift

  function closeDialog() {
    if (submitting.current) return
    setAction(null)
    setError(null)
  }

  function refreshConditions() {
    checks.reload()
    exams.reload()
    query.reload()
    history.reload()
  }

  function openCheckForm() {
    if (!canRecordCheck) return
    const today = getOwnerToday()
    const shift = currentShift()
    const lockId = Math.max(...activeLocks.map(entry => entry.id))
    const previous = checks.data.history?.find(entry => entry.lockId === lockId && !entry.supplemental)
    setCheckMessage('')
    setCheckForm({
      today, shift, template: checkTemplateForSlot(checks.data, today, shift),
      previous: previous?.answers.items?.map(item => item.label) ?? [],
    })
  }

  function finishCheckForm(message = '') {
    setCheckForm(null)
    setCheckMessage(message)
    refreshConditions()
  }

  async function save(event) {
    event.preventDefault()
    if (submitting.current || !allowed) return
    if (!placing && !clearanceRecorded(checks.data, activeLocks)) {
      setError(new Error('Đã chuyển ngày hoặc ca. Kiểm tra lại phiếu theo dõi.'))
      checks.reload()
      return
    }
    const reason = new FormData(event.currentTarget).get('reason').trim()
    if (!reason) {
      setError(new Error('Vui lòng nhập lý do.'))
      return
    }
    submitting.current = true
    setPending(true)
    setError(null)
    try {
      const saved = await updateTrainingLock({ id: horseId, locked: placing, reason, token })
      setResult(saved)
      setAction(null)
    } catch (err) {
      setError(err)
      setResult(null)
    } finally {
      refreshConditions()
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <section className="vet-panel" aria-labelledby="lock-details-title">
      <header className="vet-panel-header">
        <div className="tw:flex tw:items-center tw:gap-3">
          {horse && <HorsePhoto horse={horse} />}
          <h2 id="lock-details-title">{horse ? horse.name : 'Trạng thái khóa tập'}</h2>
        </div>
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
              <div><dt>Sức khỏe</dt><dd>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</dd></div>
              <div><dt>Ô chuồng</dt><dd>{horse.stallCode || 'Chưa xếp chuồng'}</dd></div>
            </dl>
            <div className="vet-actions">
              {!query.error && typeof locked === 'boolean' && (locked || horse.lifeStatus === 'ACTIVE') && (
                <button type="button" className={`vet-button ${locked ? 'vet-primary' : 'vet-danger-button'}`}
                  onClick={() => { setError(null); setAction(locked ? 'lift' : 'place') }} disabled={!ready || (locked && !readyToLift)}>
                  <VetIcon name={locked ? 'unlock' : 'lock'} />{locked ? 'Gỡ khóa tập' : 'Khóa khẩn cấp'}
                </button>
              )}
              <a className="vet-button" href={`${medicalPaths.health}?horseId=${horseId}`}><VetIcon name="clipboard" />Xem hồ sơ y tế</a>
            </div>
          </>
        )}
        {checkMessage && <p className="vet-message" role="status">{checkMessage}</p>}
        {locked && <QueryNotice query={checks} />}
        {locked && !readyToLift && <div className="vet-message vet-warning">
          {!recoveryConfirmed && <p>Cần kết quả tái khám xác nhận hồi phục sau lần đặt khóa hiện tại.</p>}
          {!cleared && <p>Cần phiếu kiểm tra hôm nay của đúng đợt khóa với kết luận đề nghị gỡ khóa.</p>}
          <div className="vet-actions">
            {!cleared && horse?.lifeStatus === 'ACTIVE' && activeLocks.length > 0 &&
              <button type="button" className="vet-button vet-primary" disabled={!canRecordCheck} onClick={openCheckForm}>
                <VetIcon name="clipboard" />Lập phiếu gỡ khóa
              </button>}
            <a className="vet-button" href={`${medicalPaths.health}?horseId=${horseId}#monitoring`}>Xem phiếu theo dõi</a>
            <button type="button" className="vet-button" disabled={checks.loading} onClick={refreshConditions}>Kiểm tra lại</button>
          </div>
        </div>}
        {locked && <QueryNotice query={exams} />}
        {result?.trainingLocked === false && <p className="vet-message" role="status">Đã gỡ khóa tập.</p>}
        <LockImpact result={result} />
        <header className="vet-area-header"><h3>Lịch sử khóa tập</h3></header>
        <QueryNotice query={history} empty={!history.data?.length && 'Chưa có lịch sử khóa.'} />
        <LockHistoryRows locks={history.data ?? []} />
      </div>
      {checkForm && <CheckDialog {...checkForm} token={token} horse={horse} clearance
        onClose={() => setCheckForm(null)} onSaved={finishCheckForm} onReload={() => finishCheckForm()} />}
      {action && <VetDialog title={actionLabel} onClose={closeDialog}>
        <form onSubmit={save}>
          <p>{horse?.name} · {horse?.code}</p>
          {placing && <p>Các buổi Vừa/Nặng từ hôm nay và lượt đăng ký đua còn hiệu lực của giải chưa diễn ra sẽ bị hủy. Buổi Nhẹ vẫn có trên lịch.</p>}
          <label className="vet-field">
            <span>{placing ? 'Lý do đặt khóa' : 'Lý do gỡ khóa'}</span>
            <textarea name="reason" required maxLength={500} rows={4} autoFocus disabled={pending} />
          </label>
          <MedicalError error={error} />
          <div className="vet-actions">
            <button type="button" className="vet-button" onClick={closeDialog} disabled={pending}>Hủy</button>
            <button type="submit" className={`vet-button ${placing ? 'vet-danger-button' : 'vet-primary'}`} disabled={pending || !allowed}>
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
      <div className="vet-lock-grid">
        <section className="vet-panel vet-lock-body" aria-label="Chọn ngựa">
          <header className="tw:flex tw:gap-3 tw:items-center">
            <span className="vet-row-symbol"><VetIcon name="horse" /></span><h2>Chọn ngựa</h2>
          </header>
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
        {selected ? <LockDetails key={selected} token={token} horseId={selected} /> :
          <section className="vet-panel vet-lock-placeholder">
            <span className="vet-row-symbol"><VetIcon name="lock" /></span>
            <h2>Trạng thái khóa tập</h2>
            <p>Chọn ngựa để kiểm tra lệnh khóa hiện tại và lịch sử thay đổi.</p>
          </section>}
      </div>
    </div>
  )
}
