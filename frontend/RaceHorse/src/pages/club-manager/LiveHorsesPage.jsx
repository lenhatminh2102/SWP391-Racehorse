import { useEffect, useId, useRef, useState } from 'react'
import { admissionShiftLabels, assignAdmissionVet, changeAdmission, checkAdmissionPapers, getAdmission, listVetShifts, listWaitingAdmissions } from '../../../api/admissionService.js'
import { apiAssetUrl } from '../../../api/apiClient.js'
import {
  getHorse, getHorseReview, horseBreeds, horseDocumentTypes, horseHealthStatuses, horseLifeStatuses,
  horseRegistrationStatuses, horseSexes, listHorseDocuments,
} from '../../../api/horseService.js'
import { listHorseStalls, listManagerHorses, listStaffWorkload, reviewHorse } from '../../../api/managerService.js'
import { getOwnerToday } from '../horse-owner/horseDates.js'
import { HorseMedicalHistory, HorseDocumentLink } from '../horse-owner/MyHorses/HorseRecords.jsx'
import { ManagedHorseForm, ReassignHorseStaff, ResponsibleStaffFields } from './ManagedHorseForm.jsx'
import { ListSearch, PageControls, PageHeading, Panel, QueryFeedback, Status } from './ManagerPanels.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'

const reviewActions = {
  'refer-to-vet': ['Hẹn khám nhập chuồng', 'Đã xử lý yêu cầu chuyển thú y. Kiểm tra trạng thái nhập chuồng để xem kết quả.'],
  'papers-check': ['Xác nhận giấy tờ', 'Đã xác nhận giấy tờ gốc.'],
  admit: ['Duyệt hồ sơ', 'Đã duyệt hồ sơ và xếp ô chuồng.'],
  reject: ['Từ chối hồ sơ', 'Đã từ chối hồ sơ.'],
  return: ['Trả hồ sơ để bổ sung', 'Đã trả hồ sơ để chủ ngựa bổ sung.'],
  schedule: ['Hẹn khám nhập chuồng', 'Đã hẹn khám nhập chuồng và thông báo cho bác sĩ được giao.'],
  reschedule: ['Đổi lịch khám', 'Đã đổi lịch khám nhập chuồng.'],
  'assigned-vet': ['Đổi bác sĩ khám', 'Đã cập nhật bác sĩ khám nhập chuồng.'],
  wait: ['Đưa vào hàng chờ', 'Đã đưa hồ sơ vào hàng chờ.'],
  cancel: ['Huỷ hồ sơ', 'Đã huỷ hồ sơ nhập chuồng.'],
}

const arrivalActions = ['schedule', 'reschedule', 'refer-to-vet']
const reservedStallOption = 'reserved'
const registrationDecisions = { admit: 'Đã duyệt', reject: 'Bị từ chối' }
const rosterActions = ['refer-to-vet', 'schedule', 'reschedule', 'assigned-vet', 'papers-check', 'admit', 'reject']
const statusUnavailable = 'Chỉ hồ sơ đang được xử lý mới có thao tác chỉnh sửa trạng thái.'

function canReviewAdmission(horse) {
  return rosterRegistrationStatus(horse) === 'SUBMITTED'
}

function rosterRegistrationStatus(horse) {
  if (horse.lifeStatus === 'PENDING_ADMISSION' && horse.registrationStatus === 'APPROVED') return 'SUBMITTED'
  return horse.registrationStatus
}

function dateLabel(date) {
  return date ? date.split('-').reverse().join('/') : '—'
}

function loadAdmission({ id, token, signal }) {
  return getAdmission(id, { token, signal })
}

function HorseReview({ token, horse, admissionId, onClose, onSaved }) {
  const registrationOnly = Boolean(onClose)
  const statusDialog = useRef(null)
  const titleId = useId()
  const [action, setAction] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [arrivalDate, setArrivalDate] = useState('')
  const [shiftType, setShiftType] = useState('')
  const review = useApiQuery(admissionId == null ? getHorseReview : loadAdmission, token, { id: admissionId ?? horse.id })
  const dossier = review.data
  const reservedStall = dossier?.reservedStall
  const canReserveStall = action === 'schedule' || action === 'refer-to-vet'
  const usesReservedStall = registrationOnly && Boolean(reservedStall)
  const needsStallOptions = canReserveStall || (action === 'admit' && !usesReservedStall)
  const stalls = useApiQuery(listHorseStalls, token, { enabled: needsStallOptions })
  const workload = useApiQuery(listStaffWorkload, token, { enabled: action === 'admit' && !registrationOnly })
  const availableStalls = stalls.data ?? []
  const canChooseStall = reservedStall != null || availableStalls.length > 0
  const today = getOwnerToday()
  const arrived = dossier?.arrivalDate && dossier.arrivalDate <= today
  const selectsArrivalDate = arrivalActions.includes(action)
  const changesVet = action === 'assigned-vet'
  const usesVetShifts = selectsArrivalDate || changesVet
  const shifts = useApiQuery(listVetShifts, token, { id: arrivalDate, enabled: usesVetShifts && Boolean(arrivalDate && shiftType) })
  const onDuty = shifts.data?.filter((shift) => shift.shiftDate === arrivalDate && shift.shiftType === shiftType) ?? []
  const shiftUnavailable = usesVetShifts && (!onDuty.length || shifts.loading || Boolean(shifts.error))
  const examApproved = Boolean(arrived && dossier.papersChecked && dossier.exam?.approvedForAdmission === true)
  const waitingForStaff = dossier?.status === 'WAITING_STALL' && dossier.queue?.reason === 'NO_STAFF' && examApproved
  const actions = []

  useEffect(() => {
    const dialog = statusDialog.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [registrationOnly])
  if (!review.loading && !review.error) {
    if (!dossier && horse.registrationStatus === 'SUBMITTED' && !horse.external) actions.push('refer-to-vet', 'reject')
    if (dossier?.status === 'SUBMITTED') actions.push('schedule', 'wait', 'return', 'reject', 'cancel')
    if (dossier?.status === 'WAITING_STALL') actions.push(waitingForStaff ? 'admit' : 'schedule', 'reject', 'cancel')
    if (dossier?.status === 'SCHEDULED') {
      if (arrived && !dossier.papersChecked) actions.push('papers-check')
      if (!dossier.exam) {
        if (!dossier.papersChecked || !dossier.shiftType) actions.push('reschedule')
        if (dossier.arrivalDate && dossier.shiftType) actions.push('assigned-vet')
      }
      if (examApproved) actions.push('admit', 'wait')
      actions.push('reject', 'cancel')
    }
  }

  const availableActions = registrationOnly ? actions.filter((value) => rosterActions.includes(value)) : actions

  function openAction(value) {
    setError('')
    setArrivalDate(value === 'assigned-vet' || dossier?.arrivalDate >= today ? dossier?.arrivalDate ?? '' : today)
    setShiftType(dossier?.shiftType ?? '')
    setAction(value)
  }

  async function submit(event) {
    event.preventDefault()
    if (pending || !availableActions.includes(action)) return
    const fields = new FormData(event.currentTarget)
    let body
    if (action === 'papers-check') {
      body = { papersMatch: true, scannedMicrochipId: fields.get('scannedMicrochipId') || null }
    } else if (action === 'admit') {
      const selection = usesReservedStall ? reservedStallOption : fields.get('stallId')
      if (!canChooseStall || !selection) {
        setError('Vui lòng chọn ô chuồng.')
        return
      }
      body = {
        stallId: selection === reservedStallOption ? null : Number(selection),
        trainerId: Number(fields.get('trainerId')) || null,
        vetId: Number(fields.get('vetId')) || null,
      }
    } else if (usesVetShifts) {
      const vetId = changesVet ? Number(fields.get('vetId')) : null
      if (shiftUnavailable || (changesVet && !vetId)) return
      body = changesVet ? { vetId } : { arrivalDate, shiftType, vetId }
      if (canReserveStall) {
        body.skipReason = fields.get('skipReason').trim() || null
        body.stallId = Number(fields.get('stallId')) || null
      }
    } else if (action === 'wait') {
      body = { queueReason: fields.get('queueReason') }
    } else {
      const reason = fields.get('reason').trim()
      if (!reason) {
        setError('Vui lòng nhập lý do.')
        return
      }
      body = { reason }
    }
    setPending(true)
    setError('')
    try {
      const result = action === 'papers-check'
        ? await checkAdmissionPapers({ token, id: dossier.id, body })
        : changesVet ? await assignAdmissionVet({ token, id: dossier.id, body })
          : dossier ? await changeAdmission({ token, id: dossier.id, action, body })
        : await reviewHorse({ token, id: horse.id, action, body })
      const message = action === 'schedule' && result?.status === 'WAITING_STALL'
        ? 'Hồ sơ đang trong hàng chờ nhập chuồng.'
        : reviewActions[action][1]
      const vetMessage = selectsArrivalDate && result?.assignedVetName ? `Bác sĩ khám: ${result.assignedVetName}.` : ''
      const messages = result?.warnings || []
      if (!registrationOnly) {
        setAction('')
        review.reload()
      }
      onSaved([message, vetMessage, ...messages].filter(Boolean).join(' '))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  const content = (
    <>
      <QueryFeedback query={review} loadingLabel="Đang tải thông tin xét duyệt…" />
      <div className="mgr-live-content">
        {!dossier && availableActions.includes('refer-to-vet') && <p>Hồ sơ ngựa này chưa có mã nhập chuồng. Chọn ngày ngựa đến để chuyển thú y.</p>}
        {registrationOnly && !dossier && (
          <dl className="mgr-details">
            <div><dt>Trạng thái hiện tại</dt><dd>{horseRegistrationStatuses[horse.registrationStatus] || 'Chưa cập nhật'}</dd></div>
          </dl>
        )}
        {registrationOnly && !review.loading && !review.error && (
          availableActions.length === 0 ? <p>{statusUnavailable}</p>
            : !availableActions.includes('admit') && <p>Quản lý có thể duyệt từ ngày hẹn, sau khi đối chiếu giấy tờ và có kết luận đủ điều kiện của bác sĩ.</p>
        )}
        {dossier && (
          <dl className="mgr-details">
            <div><dt>Chủ ngựa</dt><dd>{dossier.owner?.fullName || '—'}</dd></div>
            <div><dt>Trạng thái nhập chuồng</dt><dd>{dossier.statusLabel}</dd></div>
            {dossier.status === 'RETURNED' && dossier.returnReason && <div><dt>Lý do trả lại</dt><dd>{dossier.returnReason}</dd></div>}
            {dossier.queue && <div><dt>Hàng chờ</dt><dd>Vị trí {dossier.queue.position} · {dossier.queue.reasonLabel}</dd></div>}
            <div><dt>Ngày hẹn</dt><dd>{dateLabel(dossier.arrivalDate)}</dd></div>
            {dossier.shiftType && <div><dt>Buổi khám</dt><dd>{admissionShiftLabels[dossier.shiftType]}</dd></div>}
            {dossier.assignedVetName && <div><dt>Bác sĩ khám</dt><dd>{dossier.assignedVetName}</dd></div>}
            {reservedStall && <div><dt>Ô chuồng đã giữ</dt><dd>{reservedStall.code}</dd></div>}
            <div><dt>Giấy tờ gốc</dt><dd>{dossier.papersChecked ? 'Đã đối chiếu' : 'Chưa đối chiếu'}</dd></div>
            <div><dt>Kết quả khám</dt><dd>{dossier.exam?.approvedForAdmission == null ? 'Chưa có quyết định' : dossier.exam.approvedForAdmission ? 'Đủ điều kiện tiếp nhận' : 'Không đủ điều kiện tiếp nhận'}</dd></div>
          </dl>
        )}
        {!action && (
          <div className="mgr-list-tools">
            {availableActions.map((value) => (
              <button className="mgr-secondary-button" type="button" key={value} onClick={() => openAction(value)}>
                {registrationOnly ? registrationDecisions[value] ?? reviewActions[value][0] : reviewActions[value][0]}
              </button>
            ))}
            {!registrationOnly && dossier && <button className="mgr-secondary-button" type="button" onClick={review.reload}>Làm mới kết quả</button>}
          </div>
        )}
        {!action && error && <p className="mgr-form-error" role="alert">{error}</p>}
        {action && (
          <form key={action} className="mgr-fields" onSubmit={submit}>
            {action === 'papers-check' && (
              <>
                <label className="mgr-check-field"><input type="checkbox" required />Giấy tờ gốc khớp với hồ sơ</label>
                <label>Mã microchip đã quét<input name="scannedMicrochipId" inputMode="numeric" pattern="[0-9]{15}" title="Gồm 15 chữ số" disabled={!horse.microchipId} /></label>
              </>
            )}
            {action === 'admit' && usesReservedStall && <p>Sử dụng ô chuồng đã giữ · {reservedStall.code}</p>}
            {needsStallOptions && (
              <>
                <QueryFeedback query={stalls} loadingLabel="Đang tải danh sách ô chuồng trống…" />
                {stalls.data?.length === 0 && !reservedStall && (
                  <p>{canReserveStall ? 'Hiện chưa có ô trống. Hồ sơ sẽ vào hàng chờ nếu vẫn hết ô khi lưu.' : 'Hiện chưa có ô chuồng trống.'}</p>
                )}
                <label>Ô chuồng
                  <select name="stallId" defaultValue={action === 'admit' && reservedStall ? reservedStallOption : ''} required={action === 'admit'} disabled={action === 'admit' && !canChooseStall}>
                    {canReserveStall && <option value="">Để hệ thống tự chọn ô</option>}
                    {action === 'admit' && (reservedStall
                      ? <option value={reservedStallOption}>Dùng ô đã giữ · {reservedStall.code}</option>
                      : <option value="" disabled>Chọn ô chuồng</option>)}
                    {availableStalls.map((stall) => <option key={stall.id} value={stall.id}>{[stall.code, stall.areaName, stall.groomName].filter(Boolean).join(' · ')}</option>)}
                  </select>
                </label>
                {action === 'admit' && !registrationOnly && <ResponsibleStaffFields query={workload} />}
              </>
            )}
            {selectsArrivalDate && <>
              <label>Ngày ngựa đến<input type="date" name="arrivalDate" min={today} value={arrivalDate} onChange={(event) => setArrivalDate(event.target.value)} required /></label>
              <label>Buổi khám<select name="shiftType" value={shiftType} onChange={(event) => setShiftType(event.target.value)} required>
                <option value="">Chọn buổi khám</option>
                {Object.entries(admissionShiftLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
              {canReserveStall && <label>Lý do bỏ qua hàng chờ (nếu còn hồ sơ đứng trước)<textarea name="skipReason" maxLength={500} /></label>}
            </>}
            {usesVetShifts && shiftType && <>
              <QueryFeedback query={shifts} loadingLabel="Đang tải lịch trực thú y…" />
              {changesVet && <label>Bác sĩ khám<select name="vetId" defaultValue="" required disabled={shiftUnavailable}>
                <option value="" disabled>Chọn bác sĩ trực</option>
                {onDuty.map((shift) => <option key={shift.id} value={shift.vetId}>{shift.vetName}</option>)}
              </select></label>}
              {selectsArrivalDate && onDuty.length > 0 && (
                <dl className="mgr-shift-vets mgr-field-actions" aria-live="polite">
                  <dt>{onDuty.length === 1 ? 'Bác sĩ khám' : 'Bác sĩ trực ca'}</dt>
                  <dd>{onDuty.map((shift) => shift.vetName).join(', ')}</dd>
                  {onDuty.length > 1 && <dd className="mgr-shift-vets-note">Hệ thống sẽ tự phân công bác sĩ khi lưu.</dd>}
                </dl>
              )}
              {shifts.data && onDuty.length === 0 && <p>Chưa có bác sĩ trực buổi này. <a className="mgr-link" href={`/manager/vet-shifts?weekOf=${encodeURIComponent(arrivalDate)}`}>Mở lịch trực thú y</a></p>}
            </>}
            {action === 'wait' && <label>Lý do chờ<select name="queueReason" required defaultValue={examApproved ? 'NO_STAFF' : ''}>
              {!examApproved && <><option value="" disabled>Chọn lý do</option><option value="NO_STALL">Chưa có ô chuồng</option></>}
              <option value="NO_STAFF">Thiếu nhân sự</option>
            </select></label>}
            {['reject', 'return', 'cancel'].includes(action) && <label>Lý do<textarea name="reason" maxLength={500} required /></label>}
            {error && <p className="mgr-form-error" role="alert">{error}</p>}
            <div className="mgr-list-tools mgr-field-actions">
              <button className="mgr-primary-button" type="submit" disabled={pending || (action === 'admit' && !canChooseStall) || shiftUnavailable}>
                {pending ? 'Đang lưu…' : registrationOnly && action === 'admit' ? 'Xác nhận duyệt' : reviewActions[action][0]}
              </button>
              <button className="mgr-secondary-button" type="button" disabled={pending} onClick={() => { setAction(''); setError('') }}>Hủy</button>
            </div>
          </form>
        )}
      </div>
    </>
  )

  if (!registrationOnly) return <Panel title="Xét duyệt hồ sơ">{content}</Panel>

  return (
    <dialog ref={statusDialog} className="mgr-registration-dialog" aria-labelledby={titleId} onCancel={(event) => {
      event.preventDefault()
      if (!pending) onClose()
    }}>
      <header className="mgr-panel-heading">
        <div><h2 id={titleId}>Chỉnh sửa trạng thái</h2><p>{horse.name} · {horse.code}</p></div>
        <button type="button" className="mgr-secondary-button" onClick={onClose} disabled={pending}>Đóng</button>
      </header>
      {content}
    </dialog>
  )
}

function canEditManagedHorse(horse) {
  return horse?.registrationStatus === 'REJECTED'
    && horse.stallId == null && horse.lifeStatus !== 'ACTIVE'
}

function horseIdFromUrl() {
  const value = new URLSearchParams(window.location.search).get('horseId')
  const id = Number(value)
  return /^[1-9]\d*$/.test(value ?? '') && Number.isSafeInteger(id) ? id : null
}

function HorseDetails({ token, id, admissionId, onSaved, onClose }) {
  const detail = useApiQuery(getHorse, token, { id })
  const [editor, setEditor] = useState('')
  const listButton = useRef(null)
  const privateDraft = detail.data?.registrationStatus === 'DRAFT'
  const horse = privateDraft ? null : detail.data
  const editable = canEditManagedHorse(horse)

  useEffect(() => { listButton.current?.focus() }, [])
  function refresh(message) {
    setEditor('')
    detail.reload()
    onSaved(message)
  }
  const fields = horse && [
    ['Mã ngựa', horse.code], ['Giống', horseBreeds[horse.breed]], ['Giới tính', horseSexes[horse.sex]],
    ['Ngày sinh', dateLabel(horse.birthDate)], ['Màu lông', horse.color],
    ['Cân nặng', horse.weightKg != null && `${horse.weightKg} kg`], ['Mã microchip', horse.microchipId],
    ['Số đăng ký', horse.registrationNo], ['Chủ ngựa', horse.ownerName ?? (horse.ownerId != null ? `Chủ #${horse.ownerId}` : null)],
    ['Ngựa bố', horse.sire?.name ?? (horse.sireId == null ? null : `Ngựa #${horse.sireId}`)],
    ['Ngựa mẹ', horse.dam?.name ?? (horse.damId == null ? null : `Ngựa #${horse.damId}`)],
    ['Ô chuồng', horse.stallCode ? [horse.stallCode, horse.stableAreaName].filter(Boolean).join(' · ') : horse.stallId != null && `#${horse.stallId}`],
    ['Sức khỏe', horseHealthStatuses[horse.healthStatus]], ['Tình trạng', horseLifeStatuses[horse.lifeStatus]],
    ['Đăng ký', horseRegistrationStatuses[horse.registrationStatus]],
    ['Khóa huấn luyện', horse.trainingLocked == null ? null : horse.trainingLocked ? 'Đang khóa' : 'Không khóa'],
    ['Tiền sử sức khỏe', horse.declaredMedicalHistory],
  ]
  return (
    <>
      <Panel title={horse?.name || 'Chi tiết hồ sơ'} action={
        <div className="mgr-list-tools">
          {editable && <button type="button" className="mgr-secondary-button" onClick={() => setEditor('horse')}>Sửa hồ sơ</button>}
          {horse?.lifeStatus === 'ACTIVE' && <button type="button" className="mgr-secondary-button" onClick={() => setEditor('staff')}>Đổi người phụ trách</button>}
          <button ref={listButton} className="mgr-secondary-button" type="button" onClick={onClose}>Danh sách ngựa</button>
        </div>
      }>
        <QueryFeedback query={detail} loadingLabel="Đang tải hồ sơ ngựa…" />
        {privateDraft && <p className="mgr-empty" role="alert">Không tìm thấy hồ sơ ngựa có thể xem.</p>}
        {horse?.photoUrl && <img className="mgr-horse-detail-photo" src={apiAssetUrl(horse.photoUrl)} alt={`Ảnh của ${horse.name}`} />}
        {fields && (
          <dl className="mgr-live-content mgr-details">
            {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value === false || value == null || value === '' ? '—' : value}</dd></div>)}
            {horse.reviewReason && <div><dt>Lý do xét duyệt</dt><dd>{horse.reviewReason}</dd></div>}
          </dl>
        )}
      </Panel>
      {editor === 'horse' && editable && <ManagedHorseForm token={token} horse={horse} onClose={() => setEditor('')} onSaved={() => refresh('Đã lưu hồ sơ ngựa.')} />}
      {editor === 'staff' && <ReassignHorseStaff token={token} id={id} onClose={() => setEditor('')} onSaved={() => refresh('Đã cập nhật người phụ trách.')} />}
      {horse && (canReviewAdmission(horse) || admissionId != null) &&
        <HorseReview token={token} horse={horse} admissionId={admissionId} onSaved={refresh} />}
      {horse && <HorseDocuments token={token} id={horse.id} />}
      {horse && <Panel title="Bệnh án"><div className="mgr-live-content"><HorseMedicalHistory token={token} id={horse.id} buttonClass="mgr-small-button" /></div></Panel>}
    </>
  )
}

function HorseDocuments({ token, id }) {
  const documents = useApiQuery(listHorseDocuments, token, { id })
  return <Panel title="Giấy tờ hồ sơ ngựa">
    <QueryFeedback query={documents} loadingLabel="Đang tải giấy tờ…" />
    <div className="mgr-live-content">
      {documents.data?.length === 0 && <p>Chưa có giấy tờ đính kèm.</p>}
      {documents.data?.map((file) => {
        const label = file.fileName || horseDocumentTypes[file.docType] || file.docType
        return <HorseDocumentLink key={`${file.source || 'HORSE'}:${file.admissionId || ''}:${file.id}`} file={file} token={token} className={file.source === 'ADMISSION' ? 'mgr-small-button' : 'mgr-link'}>{label}</HorseDocumentLink>
      })}
    </div>
  </Panel>
}

export default function LiveHorsesPage({ token, initialHorseId, initialAdmissionId }) {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [healthFilter, setHealthFilter] = useState('all')
  const [registrationFilter, setRegistrationFilter] = useState('all')
  const [selectedId, setSelectedId] = useState(() => initialHorseId ?? horseIdFromUrl())
  const [statusHorse, setStatusHorse] = useState(null)
  const statusOpener = useRef(null)
  const registrationFilterControl = useRef(null)
  const [creating, setCreating] = useState(false)
  const [showWaiting, setShowWaiting] = useState(false)
  const [message, setMessage] = useState('')
  const horses = useApiQuery(listManagerHorses, token, { keepPreviousData: true })
  const selectedHorse = horses.data?.find((horse) => horse.apiId === selectedId)
  const waiting = useApiQuery(listWaitingAdmissions, token, { enabled: showWaiting && !selectedId && !creating })
  const term = search.trim().toLocaleLowerCase('vi')
  const filtered = horses.data?.filter((horse) => `${horse.name} ${horse.id}`.toLocaleLowerCase('vi').includes(term)
    && (registrationFilter === 'all' || rosterRegistrationStatus(horse) === registrationFilter)
    && (healthFilter === 'all' || (healthFilter === 'UNASSESSED' ? !horse.healthStatus : horse.healthStatus === healthFilter)))
  const totalPages = Math.ceil((filtered?.length ?? 0) / 20)
  const currentPage = Math.min(page, Math.max(0, totalPages - 1))
  const visible = filtered?.slice(currentPage * 20, (currentPage + 1) * 20)

  useEffect(() => {
    if (initialHorseId != null) return
    function restoreSelection() {
      setCreating(false)
      setMessage('')
      setStatusHorse(null)
      setSelectedId(horseIdFromUrl())
    }
    window.addEventListener('popstate', restoreSelection)
    return () => window.removeEventListener('popstate', restoreSelection)
  }, [initialHorseId])

  function selectHorse(id) {
    const url = new URL(window.location.href)
    if (id == null) url.searchParams.delete('horseId')
    else url.searchParams.set('horseId', id)
    if (url.href !== window.location.href) {
      if (id == null) window.history.replaceState(window.history.state, '', url)
      else window.history.pushState(window.history.state, '', url)
    }
    setSelectedId(id)
    setMessage('')
  }

  function closeStatus(focusTarget = statusOpener.current) {
    setStatusHorse(null)
    requestAnimationFrame(() => focusTarget?.focus({ preventScroll: true }))
  }

  function handleSaved(text) {
    setMessage(text)
    horses.reload()
    waiting.reload()
  }

  function closeHorse() {
    if (initialAdmissionId != null) {
      window.location.replace('/manager/horses')
      return
    }
    selectHorse(null)
  }

  return (
    <>
      <PageHeading page="horses" action={!selectedId && !creating && <div className="mgr-list-tools">
        <button type="button" className="mgr-secondary-button" aria-pressed={showWaiting} onClick={() => setShowWaiting(!showWaiting)}>Hàng chờ nhập chuồng</button>
        <button type="button" className="mgr-primary-button" onClick={() => { setMessage(''); setCreating(true) }}>Thêm hồ sơ ngựa</button>
      </div>} />
      {statusHorse && <HorseReview key={statusHorse.id} token={token} horse={statusHorse}
        onClose={() => closeStatus()}
        onSaved={(text) => { closeStatus(registrationFilterControl.current); handleSaved(text) }} />}
      {message && <p className="mgr-live-message" role="status">{message}</p>}
      {creating ? (
        <ManagedHorseForm token={token} onClose={() => setCreating(false)} onSaved={(horse) => {
          setCreating(false)
          if (horse.registrationStatus !== 'DRAFT') selectHorse(horse.id)
          handleSaved(horse.registrationStatus === 'DRAFT' ? 'Đã lưu bản nháp. Hồ sơ sẽ hiện trong danh sách sau khi được nộp.' : 'Đã tạo hồ sơ ngựa.')
        }} />
      ) : selectedHorse ? (
        <HorseDetails key={selectedId} token={token} id={selectedId} admissionId={selectedId === initialHorseId ? initialAdmissionId : undefined} onSaved={handleSaved}
          onClose={closeHorse} />
      ) : selectedId ? (
        <Panel title="Hồ sơ ngựa" action={<button type="button" className="mgr-secondary-button" onClick={closeHorse}>Danh sách ngựa</button>}>
          <QueryFeedback query={horses} loadingLabel="Đang tải hồ sơ ngựa…" />
          {!horses.loading && !horses.error && <p className="mgr-empty" role="alert">Không tìm thấy hồ sơ ngựa có thể xem.</p>}
        </Panel>
      ) : showWaiting ? (
        <Panel title="Hàng chờ nhập chuồng">
          <QueryFeedback query={waiting} loadingLabel="Đang tải hàng chờ…" />
          {waiting.data?.length === 0 && <p className="mgr-empty">Chưa có hồ sơ trong hàng chờ.</p>}
          {waiting.data?.length > 0 && <ol className="mgr-live-content">
            {waiting.data.map((entry) => <li key={entry.id}>
              <button className="mgr-secondary-button" type="button" onClick={() => selectHorse(entry.horse.id)}>{entry.horse.name} · {entry.horse.code}</button> {entry.queue?.reasonLabel}
            </li>)}
          </ol>}
        </Panel>
      ) : (
        <Panel title="Danh sách hồ sơ" subtitle={filtered ? `${filtered.length} hồ sơ` : undefined} action={<ListSearch label="Tìm tên hoặc mã ngựa" value={search} onSearch={(term) => { setSearch(term); setPage(0) }} />}>
          <QueryFeedback query={horses} loadingLabel="Đang tải danh sách ngựa…" />
          <div className="mgr-live-content mgr-list-tools mgr-horse-filters">
            <label>Sức khỏe<select aria-label="Lọc sức khỏe" value={healthFilter} onChange={(event) => { setHealthFilter(event.target.value); setPage(0) }}>
              <option value="all">Tất cả sức khỏe</option><option value="UNASSESSED">Chưa đánh giá</option>
              {Object.entries(horseHealthStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label>Hồ sơ<select ref={registrationFilterControl} aria-label="Lọc trạng thái hồ sơ" value={registrationFilter} onChange={(event) => { setRegistrationFilter(event.target.value); setPage(0) }}>
              <option value="all">Tất cả hồ sơ</option>
              {Object.entries(horseRegistrationStatuses).filter(([value]) => value !== 'DRAFT').map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
          </div>
          {visible?.length === 0 && <p className="mgr-empty">Không tìm thấy hồ sơ phù hợp.</p>}
          {visible?.length > 0 && (
            <div className="mgr-table-wrap">
              <table className="mgr-table">
                <thead><tr><th>MÃ NGỰA</th><th>NGỰA</th><th>CHỦ / CHUỒNG</th><th>SỨC KHỎE</th><th>ĐĂNG KÝ</th><th>THAO TÁC</th></tr></thead>
                <tbody>{visible.map((horse) => {
                  const canChangeStatus = canReviewAdmission(horse)
                  return (
                    <tr key={horse.apiId} className="mgr-horse-row" onClick={(event) => {
                      if (event.target.closest('a, button') || window.getSelection()?.type === 'Range') return
                      selectHorse(horse.apiId)
                    }}>
                      <td><b>{horse.id}</b></td>
                      <td><div className="mgr-horse-summary">{horse.photo && <img className="mgr-horse-thumb" src={apiAssetUrl(horse.photo)} alt={`Ảnh của ${horse.name}`} loading="lazy" />}<div><b>{horse.name}</b><small>{horse.breed} · {horse.age} · {horse.gender}</small></div></div></td>
                      <td><span>{horse.ownerName ?? (horse.ownerId == null ? 'Chưa có chủ' : `Chủ #${horse.ownerId}`)}</span><small>{horse.stallCode ?? (horse.stallId == null ? 'Chưa xếp chuồng' : `Ô #${horse.stallId}`)}{horse.stableAreaName && ` · ${horse.stableAreaName}`}</small></td>
                      <td><Status tone={horse.healthStatus === 'ELIGIBLE' ? 'green' : 'amber'}>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</Status>{horse.trainingLocked && <small>Đang khóa tập</small>}</td>
                      <td>{horseRegistrationStatuses[rosterRegistrationStatus(horse)] || '—'}</td>
                      <td><div className="mgr-list-tools mgr-horse-row-actions">
                        <a className="mgr-small-button" href={`/manager/horses?horseId=${horse.apiId}`} aria-label={`Xem hồ sơ ${horse.name}`} onClick={(event) => {
                          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
                          event.preventDefault()
                          selectHorse(horse.apiId)
                        }}>Xem hồ sơ</a>
                        <button className="mgr-small-button" type="button" disabled={horses.loading || !canChangeStatus} title={canChangeStatus ? undefined : statusUnavailable}
                          aria-haspopup="dialog" aria-label={`Chỉnh sửa trạng thái ${horse.name}`}
                          onClick={(event) => {
                            statusOpener.current = event.currentTarget
                            setStatusHorse({ ...horse, id: horse.apiId, code: horse.id })
                          }}>Chỉnh sửa trạng thái</button>
                      </div></td>
                    </tr>
                  )
                })}</tbody>
              </table>
            </div>
          )}
          {filtered && <PageControls data={{ totalPages }} page={currentPage} onPage={setPage} />}
        </Panel>
      )}
    </>
  )
}
