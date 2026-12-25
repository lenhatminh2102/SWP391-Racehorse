import { useRef, useState } from 'react'
import { getHorse, horseHealthStatuses } from '../../../../client-api/horseService.js'
import { loadAssignedHorses } from '../../../features/medical/assignedHorses.js'
import { isAssignedLockedHorse, isAssignedVet, wouldDuplicateRecovery } from '../../../features/medical/medicalRules.js'
import { readDailyExam, useDailyExam } from '../../../features/medical/useDailyExam.js'
import { getTrainingLockHistory, updateTrainingLock } from '../../../../client-api/trainingLockService.js'
import { VetDialog, VetIcon } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths } from '../../../routes/workspaceRoutes.js'
import { HorsePhoto, LockImpact, MedicalError, QueryNotice } from '../../../features/medical/MedicalFeedback.jsx'
import { LockHistoryRows } from '../../../features/medical/MedicalReadViews.jsx'
import { activeCheckShift, clearanceRecorded } from '../../../features/medical/monitoring.js'
import { useCheckWindow } from '../../../features/medical/useCheckWindow.js'
import CheckDialog from '../../../features/medical/CheckDialog.jsx'
import { getCheckWeek } from '../../../../client-api/medicalRecordsService.js'
import { getOwnerToday } from '../../horse-owner/horseDates.js'
import './TrainingLocks.css'

export function LockDetails({ token, horseId, vetId, onSaved, onRefresh, emergency = false, onCancel, embedded = false }) {
  const query = useApiQuery(getHorse, token, { id: horseId, keepPreviousData: true })
  const horse = emergency
    ? (isAssignedVet(query.data, vetId) && query.data.trainingLocked === false ? query.data : null)
    : (isAssignedLockedHorse(query.data, vetId) ? query.data : null)
  const history = useApiQuery(getTrainingLockHistory, token, { enabled: !!horse && !emergency, id: horseId, keepPreviousData: true })
  const [action, setAction] = useState(emergency ? 'place' : null)
  const [checkForm, setCheckForm] = useState(null)
  const [checkMessage, setCheckMessage] = useState('')
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const activeLocks = history.data?.filter((entry) => !entry.liftedAt) ?? []
  const daily = useDailyExam(token, horseId, !!horse && !emergency)
  const duplicate = wouldDuplicateRecovery(daily.data?.entry, horse, activeLocks)
  const locked = activeLocks.length > 0 || horse?.trainingLocked
  const ready = !!horse && !query.loading && !!history.data && !history.loading
  const checks = useApiQuery(getCheckWeek, token, { id: horseId, search: getOwnerToday(), enabled: Boolean(locked) })
  useCheckWindow(locked ? checks.reload : null)
  const cleared = clearanceRecorded(checks.data, activeLocks)
  const canReview = ready && !!daily.data && !duplicate && activeLocks.length > 0
  const readyToLift = canReview && cleared
  const clearance = checks.data?.clearance
  const canRecordCheck = canReview && horse.lifeStatus === 'ACTIVE' && clearance?.date === getOwnerToday()
    && clearance.shift === activeCheckShift()
  const placing = action === 'place'
  const actionLabel = placing ? 'Khóa khẩn cấp' : 'Gỡ khóa tập'
  const allowed = placing ? !query.loading && !query.error && horse?.lifeStatus === 'ACTIVE' : readyToLift

  function closeDialog() {
    if (submitting.current) return
    if (emergency) return onCancel()
    setAction(null)
    setError(null)
  }

  function refreshConditions() {
    daily.reload()
    checks.reload()
    query.reload()
    history.reload()
  }

  function openCheckForm() {
    if (!canRecordCheck) return
    const lockId = Math.max(...activeLocks.map(entry => entry.id))
    const previous = checks.data.history?.find(entry => entry.lockId === lockId && !entry.supplemental)
    setCheckMessage('')
    setCheckForm({
      today: clearance.date, shift: clearance.shift, template: clearance.template,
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
      if (!placing) {
        const { entry } = await readDailyExam({ id: horseId, token })
        if (wouldDuplicateRecovery(entry, horse, activeLocks)) {
          setAction(null)
          refreshConditions()
          return
        }
      }
      const saved = await updateTrainingLock({ id: horseId, locked: placing, reason, token })
      onSaved(saved, placing)
    } catch (err) {
      setError(err)
      refreshConditions()
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  if (!emergency && query.data && !horse) return <section className="vet-panel vet-lock-body">
    <p>Ngựa này không còn trong danh sách khóa tập của bạn.</p>
    <button type="button" className="vet-button" onClick={onRefresh}>Tải lại danh sách</button>
  </section>

  return <>
    {!emergency && <section className="vet-panel" aria-labelledby="lock-details-title">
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
              <button type="button" className="vet-button vet-primary"
                onClick={() => { setError(null); setAction('lift') }} disabled={!readyToLift}>
                <VetIcon name="unlock" />Gỡ khóa tập
              </button>
              {!embedded && <a className="vet-button" href={`${medicalPaths.health}?horseId=${horseId}`}><VetIcon name="clipboard" />Xem hồ sơ y tế</a>}
            </div>
          </>
        )}
        {checkMessage && <p className="vet-message" role="status">{checkMessage}</p>}
        {locked && <QueryNotice query={checks} />}
        <QueryNotice query={daily} />
        {duplicate && <p className="vet-message vet-warning">Đã có phiếu tái khám hôm nay. Gỡ khóa lúc này sẽ tạo thêm phiếu hồi phục. Vui lòng đánh giá lại vào ngày mai.</p>}
        {locked && daily.data && !duplicate && !readyToLift && <div className="vet-message vet-warning">
          <p>{canRecordCheck
            ? 'Cần lập phiếu gỡ khóa hôm nay, cả 5 mục chính đều bình thường. Phiếu này xác nhận luôn hồi phục.'
            : 'Cần phiếu hôm nay có kết luận đề nghị gỡ khóa. Hãy kiểm tra lịch và kết quả trong mục Khám theo ngày.'}</p>
          <div className="vet-actions">
            {!cleared && canRecordCheck &&
              <button type="button" className="vet-button vet-primary" onClick={openCheckForm}>
                <VetIcon name="clipboard" />Lập phiếu gỡ khóa
              </button>}
            {!embedded && <a className="vet-button" href={`${medicalPaths.health}?horseId=${horseId}#monitoring`}>Xem phiếu theo dõi</a>}
            <button type="button" className="vet-button" disabled={checks.loading} onClick={refreshConditions}>Kiểm tra lại</button>
          </div>
        </div>}

        <header className="vet-area-header"><h3>Lịch sử khóa tập</h3></header>
        <QueryNotice query={history} empty={!history.data?.length && 'Chưa có lịch sử khóa.'} />
        <LockHistoryRows locks={history.data ?? []} />
      </div>
      {checkForm && <CheckDialog {...checkForm} token={token} horse={horse} clearance
        onClose={() => setCheckForm(null)} onSaved={finishCheckForm} onReload={checks.reload} />}
    </section>}
    {action && <VetDialog title={actionLabel} onClose={closeDialog}>
        <form onSubmit={save}>
          {placing && <QueryNotice query={query} empty={!horse && 'Ngựa không còn đủ điều kiện đặt khóa.'} />}
          {horse && <p>{horse.name} · {horse.code}</p>}
          {!placing && <p>Khi gỡ khóa, hệ thống lưu kết quả hồi phục, chuyển ngựa sang Đủ điều kiện, đóng giáo án cũ và hủy các buổi chưa hoàn thành. HLV phải lập giáo án Hồi phục mới.</p>}
          {placing && <p>Các buổi Vừa/Nặng từ hôm nay và lượt đăng ký đua còn hiệu lực của giải chưa diễn ra sẽ bị hủy. Buổi Nhẹ vẫn hiện trên lịch nhưng không được tập trong thời gian khóa.</p>}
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
  </>
}

export default function TrainingLockWorkspace({ token, horseId, vetId }) {
  const roster = useApiQuery(loadAssignedHorses, token, { id: vetId, enabled: vetId != null })
  const [selected, setSelected] = useState(String(horseId ?? ''))
  const [emergency, setEmergency] = useState(false)
  const [code, setCode] = useState('')
  const [target, setTarget] = useState(null)
  const [result, setResult] = useState(null)
  const horses = (roster.data ?? []).filter(horse => isAssignedLockedHorse(horse, vetId))
  const activeId = horses.some(horse => String(horse.id) === selected) ? selected : ''
  const candidate = roster.data?.find(horse => horse.trainingLocked === false && horse.code &&
    horse.code.toUpperCase() === code.trim().toUpperCase())

  function refresh() {
    setSelected('')
    roster.reload()
  }

  function saved(response, placing) {
    setResult({ ...response, trainingLocked: placing })
    setTarget(null)
    refresh()
  }

  return (
    <div className="vet-lock-workspace">
      <DashboardHeading title="Khóa huấn luyện" description="Kiểm tra và gỡ khóa tập cho ngựa bạn phụ trách."
        controls={<button type="button" className="vet-button" disabled={!roster.data}
          onClick={() => { setCode(''); setEmergency(true) }}>Khóa khẩn cấp</button>} />
      {emergency && <VetDialog title="Khóa khẩn cấp" onClose={() => setEmergency(false)}>
        <form onSubmit={event => {
          event.preventDefault()
          if (!candidate) return
          setTarget(candidate.id)
          setEmergency(false)
        }}>
          <label className="vet-field">Mã ngựa bạn phụ trách
            <input required autoFocus value={code} onChange={event => setCode(event.target.value)} />
          </label>
          {code.trim() && !candidate && <p>Không tìm thấy ngựa có thể khóa với mã này.</p>}
          <div className="vet-actions">
            <button type="button" className="vet-button" onClick={() => setEmergency(false)}>Hủy</button>
            <button className="vet-button vet-primary" disabled={!candidate}>Tiếp tục</button>
          </div>
        </form>
      </VetDialog>}
      {target && <LockDetails emergency horseId={target} token={token} vetId={vetId}
        onSaved={saved} onCancel={() => setTarget(null)} />}
      {result?.trainingLocked === false && <p className="vet-message" role="status">Đã gỡ khóa tập và đóng giáo án cũ. Đã hủy {result.canceledSessions} buổi tập. HLV cần lập giáo án Hồi phục.</p>}
      <LockImpact result={result} />
      <div className="vet-lock-grid">
        <section className="vet-panel vet-lock-body" aria-label="Chọn ngựa">
          <header className="tw:flex tw:gap-3 tw:items-center">
            <span className="vet-row-symbol"><VetIcon name="horse" /></span><h2>Chọn ngựa</h2>
          </header>
          <label className="vet-field">
            <span>Ngựa đang bị khóa tập do bạn phụ trách</span>
            <select value={activeId} onChange={(event) => { setResult(null); setSelected(event.target.value) }} disabled={!horses.length}>
              <option value="">Chọn ngựa</option>
              {horses.map((horse) => <option value={horse.id} key={horse.id}>{horse.name} · {horse.code}</option>)}
            </select>
          </label>
          {roster.loading && <p role="status">Đang tải danh sách ngựa…</p>}
          {roster.error && <div className="vet-lock-body-feedback">
            <p className="vet-message vet-error" role="alert">{roster.error.message}</p>
            <button className="vet-button" type="button" onClick={roster.reload}>Thử lại</button>
          </div>}
          {!roster.loading && !roster.error && horses.length === 0 && <p>Bạn không có ngựa nào đang bị khóa tập.</p>}
        </section>
        {activeId ? <LockDetails key={activeId} token={token} horseId={activeId} vetId={vetId} onSaved={saved} onRefresh={refresh} /> :
          <section className="vet-panel vet-lock-placeholder">
            <span className="vet-row-symbol"><VetIcon name="lock" /></span>
            <h2>Trạng thái khóa tập</h2>
            {horses.length > 0 && <p>Chọn ngựa để kiểm tra lệnh khóa hiện tại và lịch sử thay đổi.</p>}
            <button type="button" className="vet-button" disabled={roster.loading} onClick={refresh}>Tải lại danh sách</button>
          </section>}
      </div>
    </div>
  )
}
