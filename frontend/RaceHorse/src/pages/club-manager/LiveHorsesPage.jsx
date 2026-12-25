import { useWithdrawal } from '../../features/horses/useWithdrawal.js'
import { Commitment } from '../../features/horses/Commitment.jsx'
import { useEffect, useId, useRef, useState } from 'react'
import { admissionShiftLabels, assignAdmissionVet, changeAdmission, checkAdmissionPapers, getAdmission, listVetShifts, listWaitingAdmissions } from '../../../client-api/admissionService.js'
import { apiAssetUrl } from '../../../client-api/apiClient.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import RescheduleSummary from '../../components/common/RescheduleSummary.jsx'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import {
  getHorse, getHorseReview, horseBreeds, horseDocumentTypes, horseHealthStatuses, horseLifeStatuses,
  horseRegistrationStatuses, horseSexes, listHorseDocuments,
} from '../../../client-api/horseService.js'
import { getStaffAccount, listHorseStalls, listManagedStalls, listManagerHorses, listOpenAdmissionsByHorse, listStaffWorkload, reviewHorse } from '../../../client-api/managerService.js'
import StallSelect from './StallSelect.jsx'
import { admissionProgressLabel, canAdmit, canCheckOriginals, rosterReviewStep, stallChoices, submittedReviewActions } from './stallRules.js'
import { isSubmissionDocument } from '../../../client-api/ownerRegistrationDocuments.js'
import { getOwnerToday } from '../horse-owner/horseDates.js'
import { HorseMedicalHistory, HorseDocumentLink } from '../horse-owner/MyHorses/HorseRecords.jsx'
import { ReassignHorseStaff, ResponsibleStaffFields } from './HorseStaffFields.jsx'
import { ListSearch, PageControls, PageHeading, Panel, QueryFeedback, Status } from './ManagerPanels.jsx'
import HorseDeparture from './HorseDeparture.jsx'
import ManagerHorseForm from './ManagerHorseForm.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { useDashboardNavigation } from '../../routes/dashboardNavigation.js'

const declineReschedule = 'reschedule-request/decline'
const reviewActions = {
  retrySchedule: ['Hẹn lại khi có ô', 'Đã xử lý yêu cầu hẹn khám.', 'Xác nhận lịch hẹn'],
  'approve-dossier': ['Duyệt hồ sơ', 'Đã duyệt hồ sơ. Bạn có thể hẹn khám cho ngựa.', 'Xác nhận duyệt hồ sơ'],
  'papers-check': ['Duyệt giấy tờ gốc', 'Đã duyệt giấy tờ gốc và chuyển hồ sơ cho bác sĩ khám.', 'Duyệt giấy tờ và chuyển cho bác sĩ khám'],
  wait: ['Đưa vào hàng chờ', 'Đã đưa hồ sơ vào hàng chờ và thông báo cho chủ ngựa.'],
  admit: ['Nhập chuồng', 'Đã nhận ngựa vào CLB và xếp ô chuồng.', 'Xác nhận nhập chuồng'],
  reject: ['Từ chối hồ sơ', 'Đã từ chối hồ sơ.'],
  return: ['Trả hồ sơ để bổ sung', 'Đã trả hồ sơ để chủ ngựa bổ sung.'],
  schedule: ['Hẹn khám nhập chuồng', 'Đã hẹn khám và thông báo cho chủ ngựa. Khi ngựa đến, hãy đối chiếu giấy tờ gốc trước khi chuyển cho bác sĩ.', 'Xác nhận lịch hẹn'],
  reschedule: ['Đổi lịch khám', 'Đã đổi lịch khám nhập chuồng.'],
  [declineReschedule]: ['Từ chối yêu cầu đổi lịch', 'Đã từ chối yêu cầu đổi lịch và giữ lịch khám hiện tại.'],
  'assigned-vet': ['Đổi bác sĩ khám', 'Đã cập nhật bác sĩ khám nhập chuồng.'],
}

const examActions = ['schedule', 'retrySchedule']
const arrivalActions = [...examActions, 'reschedule']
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

function loadReviewOptions(request) {
  return async (options) => {
    const timeout = AbortSignal.timeout(10000)
    const signal = AbortSignal.any([options.signal, timeout])
    try {
      return await request({ ...options, signal })
    } catch (error) {
      if (timeout.aborted && !options.signal.aborted) {
        throw new Error('Hệ thống phản hồi chậm. Vui lòng thử lại.', { cause: error })
      }
      throw error
    }
  }
}

const loadExamStalls = loadReviewOptions(listHorseStalls)
const loadExamShifts = loadReviewOptions(listVetShifts)

function HorseReview({ token, horse, admissionId, shortcut, onClose, onSaved }) {
  const registrationOnly = Boolean(onClose)
  const statusDialog = useRef(null)
  const submitting = useRef(false)
  const titleId = useId()
  const [chosenAction, setAction] = useState(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [arrivalDate, setArrivalDate] = useState(getOwnerToday)
  const [shiftType, setShiftType] = useState('')
  const [savedReview, setSavedReview] = useState(null)
  const review = useApiQuery(admissionId == null ? getHorseReview : loadAdmission, token, {
    id: admissionId ?? horse.id, keepPreviousData: true,
  })
  const dossier = savedReview && ((review.loading && review.data === savedReview.previous) || review.error)
    ? savedReview.result : review.data
  const today = getOwnerToday()
  // Mở đúng bước sau khi tải lại hồ sơ. Nếu người khác vừa xử lý, hiển thị các thao tác mới.
  const shortcutMatches = shortcut?.action && !review.error && dossier?.id === shortcut.id
    && rosterReviewStep(dossier, today).action === shortcut.action
  const action = chosenAction ?? (shortcutMatches ? shortcut.action : '')
  const reservedStall = dossier?.reservedStall
  const sendingForExam = examActions.includes(action)
  const approvingDossier = action === 'approve-dossier'
  const checkingOriginals = action === 'papers-check'
  const [stallId, setStallId] = useState('')
  const requestPending = dossier?.status === 'SCHEDULED' && dossier.rescheduleRequest?.status === 'PENDING'
  const approvingRequest = requestPending && action === 'reschedule'
  const unchangedSlot = approvingRequest && arrivalDate === dossier.arrivalDate && shiftType === dossier.shiftType
  const actionLabel = approvingRequest ? 'Chấp thuận và đổi lịch' : reviewActions[action]?.[0]
  const admitting = action === 'admit'
  const stalls = useApiQuery(listManagedStalls, token, { enabled: admitting })
  const examStalls = useApiQuery(loadExamStalls, token, { enabled: sendingForExam, showPageLoading: false })
  const noExamStalls = examStalls.data?.length === 0
  const examStallUnavailable = Boolean(examStalls.data && stallId && !examStalls.data.some((stall) => String(stall.id) === stallId))
  const examStallPending = sendingForExam && (!examStalls.data || examStallUnavailable)
  const workload = useApiQuery(listStaffWorkload, token, { enabled: admitting })
  const trainersFull = workload.data?.trainers.length > 0 && workload.data.trainers.every(person => person.full)
  const staffReady = workload.data && !workload.loading && !workload.error && !trainersFull
  const availableStalls = stallChoices(stalls.data ?? [], dossier)
  const target = availableStalls.find((stall) => String(stall.id) === stallId)
  const selectsArrivalDate = arrivalActions.includes(action)
  const changesVet = action === 'assigned-vet'
  const usesVetShifts = selectsArrivalDate || changesVet
  const emergencyOnly = new Date(arrivalDate).getUTCDay() === 0
  const shifts = useApiQuery(loadExamShifts, token, {
    id: arrivalDate, enabled: usesVetShifts && !emergencyOnly && Boolean(arrivalDate && shiftType), showPageLoading: false,
  })
  const onDuty = shifts.data?.filter((shift) => shift.shiftDate === arrivalDate && shift.shiftType === shiftType) ?? []
  const shiftUnavailable = usesVetShifts && (!onDuty.length || shifts.loading || Boolean(shifts.error))
  const examApproved = canAdmit(dossier, today)
  const waitingForStall = dossier?.status === 'WAITING_STALL' && dossier.queue?.reason === 'NO_STALL'
  const waitingForExam = dossier?.status === 'SCHEDULED' && dossier.exam?.approvedForAdmission == null
  const { reload, loading } = review
  useEffect(() => {
    if (!waitingForExam || action || loading) return
    function refreshIfVisible() {
      if (!document.hidden) reload()
    }
    const timer = window.setTimeout(refreshIfVisible, 15000)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [waitingForExam, action, loading, reload])
  const availableActions = []

  useEffect(() => {
    const dialog = statusDialog.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [registrationOnly])
  if ((dossier || !review.loading) && !review.error) {
    if (!dossier && horse.registrationStatus === 'SUBMITTED' && !horse.external) availableActions.push('approve-dossier', 'reject')
    availableActions.push(...submittedReviewActions(dossier))
    if (dossier?.status === 'WAITING_STALL') {
      if (examApproved) availableActions.push('admit')
      else if (dossier.queue?.reason !== 'NO_STAFF') availableActions.push(waitingForStall ? 'retrySchedule' : 'schedule')
      availableActions.push('reject')
    }
    if (dossier?.status === 'SCHEDULED') {
      if (requestPending) availableActions.push(declineReschedule)
      if (canCheckOriginals(dossier, today)) availableActions.push('papers-check')
      if (!dossier.exam) {
        if (requestPending || !dossier.papersChecked || !dossier.shiftType) availableActions.push('reschedule')
        if (dossier.arrivalDate && dossier.shiftType) availableActions.push('assigned-vet')
      }
      if (examApproved) availableActions.push('admit', 'wait')
      availableActions.push('reject')
    }
  }

  const needsDocuments = availableActions.includes('approve-dossier') || availableActions.includes('papers-check')
  const documents = useApiQuery(listHorseDocuments, token, {
    id: horse.id, enabled: needsDocuments || !registrationOnly, showPageLoading: false,
  })
  const reviewDocuments = { ...documents, data: documents.data?.filter(file => isSubmissionDocument(file, dossier?.id)) }
  const documentsPending = (approvingDossier || checkingOriginals)
    && (documents.loading || Boolean(documents.error) || !Array.isArray(reviewDocuments.data))
  const otherActions = requestPending
    ? availableActions.filter((value) => value !== declineReschedule && value !== 'reschedule')
    : availableActions

  function openAction(value) {
    setError('')
    setConfirmation('')
    setArrivalDate(value === 'assigned-vet' || dossier?.arrivalDate >= today ? dossier?.arrivalDate ?? '' : today)
    setShiftType(dossier?.shiftType ?? '')
    setStallId('')
    if (value === 'admit') {
      stalls.reload()
      workload.reload()
    }
    if (examActions.includes(value)) examStalls.reload()
    setAction(value)
  }

  async function submit(event) {
    event.preventDefault()
    if (submitting.current || unchangedSlot || !availableActions.includes(action)) return
    if (documentsPending) return
    const fields = new FormData(event.currentTarget)
    let body
    if (approvingDossier) {
      if (!fields.has('dossierRead')) return
    } else if (action === 'wait') {
      body = { queueReason: fields.get('queueReason') }
    } else if (checkingOriginals) {
      body = { papersMatch: fields.has('papersMatch'), scannedMicrochipId: fields.get('scannedMicrochipId') || null }
    } else if (admitting) {
      if (!staffReady) return
      if (!examApproved || !target) {
        setError('Vui lòng chọn ô chuồng còn trống.')
        return
      }
      body = {
        stallId: target.id,
        trainerId: Number(fields.get('trainerId')) || null,
      }
    } else if (usesVetShifts) {
      const vetId = changesVet ? Number(fields.get('vetId')) : null
      if (shiftUnavailable || examStallPending || (changesVet && !vetId)) return
      body = changesVet ? { vetId } : { arrivalDate, shiftType, vetId }
      if (sendingForExam) {
        body.stallId = stallId ? Number(stallId) : null
        body.skipReason = fields.get('skipReason').trim() || null
      }
    } else {
      const reason = fields.get('reason').trim()
      if (!reason) {
        setError('Vui lòng nhập lý do.')
        return
      }
      body = { reason }
    }
    submitting.current = true
    setPending(true)
    setError('')
    try {
      const result = checkingOriginals
        ? await checkAdmissionPapers({ token, id: dossier.id, body })
        : changesVet ? await assignAdmissionVet({ token, id: dossier.id, body })
          : dossier ? await changeAdmission({ token, id: dossier.id, action: action === 'retrySchedule' ? 'schedule' : action, body })
        : await reviewHorse({ token, id: horse.id, action, body })
      const message = sendingForExam && result?.status === 'WAITING_STALL'
        ? 'Hồ sơ vẫn đang chờ ô chuồng. Bác sĩ chưa được giao ca khám.'
        : reviewActions[action][1]
      const vetMessage = selectsArrivalDate && result?.assignedVetName ? `Bác sĩ khám: ${result.assignedVetName}.` : ''
      const messages = result?.warnings || []
      const feedback = [message, vetMessage, ...messages].filter(Boolean).join(' ')
      if (result?.status && result.horse) setSavedReview({ previous: review.data, result })
      setAction('')
      review.reload()
      if (registrationOnly) setConfirmation(feedback)
      onSaved(feedback)
    } catch (requestError) {
      setError(requestError.message)
      if (sendingForExam && [400, 404, 409].includes(requestError.status)) examStalls.reload()
      if (requestError.status === 409 && (approvingDossier || checkingOriginals || sendingForExam)) {
        setAction('')
        review.reload()
      }
      if (admitting && [400, 404, 409].includes(requestError.status)) {
        setStallId('')
        stalls.reload()
        workload.reload()
        setAction('')
        review.reload()
      }
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  const content = (
    <>
      {(!dossier || review.error) && <QueryFeedback query={review} loadingLabel="Đang tải thông tin xét duyệt…" />}
      <div className="mgr-live-content">
        {!action && waitingForStall
          ? <p className="mgr-live-message" role="status">Hồ sơ đang chờ ô chuồng và chưa được giao cho bác sĩ. Hẹn lại khi đã có ô phù hợp.</p>
          : confirmation && <p className="mgr-live-message" role="status">{confirmation}</p>}
        {registrationOnly && !dossier && (
          <dl className="mgr-details">
            <div><dt>Trạng thái hiện tại</dt><dd>{horseRegistrationStatuses[horse.registrationStatus] || 'Chưa cập nhật'}</dd></div>
          </dl>
        )}
        {registrationOnly && !review.loading && !review.error && !availableActions.length && <p>{statusUnavailable}</p>}
        {dossier?.status === 'SCHEDULED' && !dossier.papersChecked && dossier.arrivalDate > today && (
          <p>Từ ngày {dateLabel(dossier.arrivalDate)}, hãy đối chiếu giấy tờ gốc khi ngựa đến để chuyển cho bác sĩ khám.</p>
        )}
        {dossier && (
          <dl className="mgr-details">
            <div><dt>Chủ ngựa</dt><dd>{dossier.owner?.fullName || '—'}</dd></div>
            {registrationOnly && needsDocuments && dossier.horse && <>
              <div><dt>Ngày sinh</dt><dd>{dateLabel(dossier.horse.birthDate)}</dd></div>
              <div><dt>Giới tính</dt><dd>{horseSexes[dossier.horse.sex] || '—'}</dd></div>
              <div><dt>Số đăng ký</dt><dd>{dossier.horse.registrationNo || '—'}</dd></div>
              <div><dt>Mã microchip</dt><dd>{dossier.horse.microchipId || '—'}</dd></div>
            </>}
            <div><dt>Trạng thái nhập chuồng</dt><dd>{admissionProgressLabel(dossier)}</dd></div>
            {dossier.status === 'RETURNED' && dossier.returnReason && <div><dt>Lý do trả lại</dt><dd>{dossier.returnReason}</dd></div>}
            {dossier.queue && <div><dt>Hàng chờ</dt><dd>Vị trí {dossier.queue.position} · {dossier.queue.reasonLabel}</dd></div>}
            <div><dt>Ngày hẹn</dt><dd>{dateLabel(dossier.arrivalDate)}</dd></div>
            {dossier.shiftType && <div><dt>Buổi khám</dt><dd>{admissionShiftLabels[dossier.shiftType]}</dd></div>}
            {dossier.assignedVetName && <div><dt>Bác sĩ khám</dt><dd>{dossier.assignedVetName}</dd></div>}
            {(reservedStall || dossier.status === 'SCHEDULED') && <div><dt>Ô chuồng</dt><dd>{reservedStall?.code || 'Chưa xếp ô'}</dd></div>}
            <div><dt>Giấy tờ gốc</dt><dd>{dossier.papersChecked ? 'Đã đối chiếu' : 'Chưa đối chiếu'}</dd></div>
            <div><dt>Kết quả khám</dt><dd>{dossier.exam?.approvedForAdmission == null ? 'Chưa có quyết định' : dossier.exam.approvedForAdmission ? 'Đủ điều kiện tiếp nhận' : 'Không đủ điều kiện tiếp nhận'}</dd></div>
          </dl>
        )}
        {dossier && <Commitment key={dossier.id} token={token} dossier={dossier} />}
        {needsDocuments && (
          <section className="mgr-fields mgr-paper-review" aria-label="Giấy tờ trong hồ sơ đăng ký">
            <h3>Giấy tờ đã nộp</h3>
            <DocumentList documents={reviewDocuments} token={token} />
            <p>{availableActions.includes('approve-dossier')
              ? 'Đọc hồ sơ và kiểm tra giấy tờ đã nộp trước khi duyệt để hẹn khám.'
              : 'Khi ngựa đến, đối chiếu từng giấy tờ gốc với hồ sơ đã nộp. Chỉ chuyển cho bác sĩ khi thông tin khớp.'}</p>
          </section>
        )}
        <RescheduleSummary request={dossier?.rescheduleRequest}>
          {!action && requestPending && <div className="mgr-list-tools">
            {availableActions.includes('reschedule') && <button type="button" className="mgr-primary-button"
              onClick={() => openAction('reschedule')}>Chọn lịch mới</button>}
            <button type="button" className="mgr-secondary-button mgr-danger"
              onClick={() => openAction(declineReschedule)}>{reviewActions[declineReschedule][0]}</button>
          </div>}
        </RescheduleSummary>
        {!action && (!review.loading || dossier === savedReview?.result) && availableActions.length > 0 && (
          <div className="mgr-list-tools">
            {otherActions.map((value, index) => (
              <button key={value} type="button" onClick={() => openAction(value)}
                className={value === 'reject' ? 'mgr-secondary-button mgr-danger' : index === 0 ? 'mgr-primary-button' : 'mgr-secondary-button'}>
                {reviewActions[value][0]}
              </button>
            ))}
          </div>
        )}
        {!action && error && <p className="mgr-form-error" role="alert">{error}</p>}
        {action && (
          <form key={action} className="mgr-fields" onSubmit={submit}>
            <h3>{actionLabel}</h3>
            {approvingDossier && (
              <label className="mgr-check-field mgr-field-full">
                <input name="dossierRead" type="checkbox" required disabled={documentsPending} />
                Tôi đã đọc và xác nhận hồ sơ đủ điều kiện hẹn khám.
              </label>
            )}
            {sendingForExam && noExamStalls && <p className="mgr-form-error" role="status">
              <strong>Hiện tại không có ô chuồng trống.</strong> Nếu vẫn hết ô khi gửi, hồ sơ sẽ nằm trong hàng chờ và bác sĩ chưa được giao ca khám.
            </p>}
            {unchangedSlot && <p role="status">Chọn ngày hoặc buổi khác với lịch hiện tại để chấp thuận yêu cầu.</p>}
            {requestPending && checkingOriginals && <p>Đối chiếu giấy tờ theo lịch hiện tại sẽ đóng yêu cầu đổi lịch.</p>}
            {action === 'wait' && <label>Lý do chờ
              <select name="queueReason" required>
                {dossier.status === 'SUBMITTED' && <option value="NO_STALL">Hết ô chuồng</option>}
                <option value="NO_STAFF">Thiếu nhân sự</option>
              </select>
            </label>}
            {checkingOriginals && (
              <>
                <label className="mgr-check-field"><input name="papersMatch" type="checkbox" required disabled={documentsPending} />Tôi đã đối chiếu và xác nhận giấy tờ gốc khớp với hồ sơ.</label>
                <label>Mã microchip đã quét<input name="scannedMicrochipId" inputMode="numeric" pattern="[0-9]{15}" title="Gồm 15 chữ số" disabled={!dossier.horse?.microchipId} /></label>
              </>
            )}
            {admitting && (
              <>
                <QueryFeedback query={stalls} loadingLabel="Đang tải danh sách ô chuồng trống…" />
                {stalls.data && !availableStalls.length && (
                  <p>Chưa có ô chuồng trống để tiếp nhận ngựa.</p>
                )}
                {stalls.data && <StallSelect stalls={availableStalls} value={target ? stallId : ''} onChange={setStallId}
                  disabled={pending} />}
                <ResponsibleStaffFields query={workload} pending={pending} />
                {trainersFull && <p role="alert">Tất cả HLV đã đạt giới hạn. Hãy đưa hồ sơ vào hàng chờ thiếu nhân sự.</p>}
              </>
            )}
            {selectsArrivalDate && <>
              <label>Ngày ngựa đến<input type="date" name="arrivalDate" min={today} value={arrivalDate} onChange={(event) => setArrivalDate(event.target.value)} required /></label>
              <label>Buổi khám<select name="shiftType" value={shiftType} onChange={(event) => setShiftType(event.target.value)} required>
                <option value="">Chọn buổi khám</option>
                {Object.entries(admissionShiftLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
              {sendingForExam && <>
                <QueryFeedback query={examStalls} loadingLabel="Đang tải danh sách ô chuồng trống…" />
                {examStalls.data && <>
                  <StallSelect label="Ô chuồng giữ chỗ" stalls={examStalls.data} value={stallId}
                    onChange={setStallId} disabled={pending || (noExamStalls && !stallId)}
                    placeholder={noExamStalls && !stallId ? 'Không có ô trống' : undefined}
                    allowAuto unavailable={examStallUnavailable} />
                </>}
                <label>Lý do bỏ qua hàng chờ (nếu còn hồ sơ đứng trước)<textarea name="skipReason" maxLength={500} /></label>
              </>}
            </>}
            {usesVetShifts && emergencyOnly && <p role="alert">Chủ nhật chỉ trực cấp cứu. Vui lòng chọn ngày khác để khám nhập chuồng.</p>}
            {usesVetShifts && shiftType && !emergencyOnly && <>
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
            {['reject', 'return', declineReschedule].includes(action) && <label className="mgr-field-full">
              {action === declineReschedule ? 'Lý do giữ lịch hiện tại' : 'Lý do'}
              <textarea name="reason" maxLength={500} required />
            </label>}
            {error && <p className="mgr-form-error" role="alert">{error}</p>}
            <div className="mgr-list-tools mgr-field-actions">
              <button className={action === 'reject' ? 'mgr-primary-button mgr-danger' : 'mgr-primary-button'} type="submit" disabled={pending || documentsPending || unchangedSlot || (admitting && (!examApproved || !target || !staffReady)) || shiftUnavailable || examStallPending}>
                {pending ? 'Đang lưu…' : reviewActions[action][2] || actionLabel}
              </button>
              <button className="mgr-secondary-button" type="button" disabled={pending} onClick={() => { setAction(''); setError('') }}>
                {chosenAction == null && shortcutMatches ? 'Thao tác khác' : 'Hủy'}
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  )

  if (!registrationOnly) return <>
    <Panel title="Xét duyệt hồ sơ">{content}</Panel>
    {!needsDocuments && <DocumentPanel token={token} documents={documents} />}
  </>

  return (
    <dialog ref={statusDialog} className="mgr-registration-dialog" aria-labelledby={titleId} onCancel={(event) => {
      event.preventDefault()
      if (!pending) onClose()
    }}>
      <header className="mgr-panel-heading">
        <div><h2 id={titleId}>Xét hồ sơ nhập chuồng</h2><p>{horse.name} · {horse.code}</p></div>
        <button type="button" className="mgr-secondary-button" onClick={onClose} disabled={pending}>Đóng</button>
      </header>
      {content}
    </dialog>
  )
}

function horseIdFromUrl() {
  const value = new URLSearchParams(window.location.search).get('horseId')
  const id = Number(value)
  return /^[1-9]\d*$/.test(value ?? '') && Number.isSafeInteger(id) ? id : null
}

function HorseDetails({ token, id, admissionId, onSaved, onClose }) {
  const detail = useApiQuery(getHorse, token, { id })
  const [changingStaff, setChangingStaff] = useState(false)
  const listButton = useRef(null)
  const privateDraft = detail.data?.registrationStatus === 'DRAFT'
  const horse = privateDraft ? null : detail.data
  const previous = useApiQuery(getHorseReview, token, {
    id, enabled: !!horse && !canReviewAdmission(horse) && admissionId == null, showPageLoading: false,
  })
  const trainer = useApiQuery(getStaffAccount, token, { id: horse?.trainerId, enabled: horse?.trainerId != null })
  const vet = useApiQuery(getStaffAccount, token, { id: horse?.vetId, enabled: horse?.vetId != null })

  useEffect(() => { listButton.current?.focus() }, [])
  function refresh(message) {
    setChangingStaff(false)
    detail.reload()
    onSaved(message)
  }
  const fields = horse && [
    ['Mã ngựa', horse.code], ['Giống', horseBreeds[horse.breed]], ['Giới tính', horseSexes[horse.sex]],
    ['Gói dịch vụ', horse.lifeStatus === 'ACTIVE' && horse.servicePackage && <ServicePackageBadge code={horse.servicePackage} />],
    ['Ngày sinh', dateLabel(horse.birthDate)], ['Màu lông', horse.color],
    ['Cân nặng', horse.weightKg != null && `${horse.weightKg} kg`], ['Mã microchip', horse.microchipId],
    ['Số đăng ký', horse.registrationNo], ['Chủ ngựa', horse.ownerName ?? (horse.ownerId != null ? `Chủ #${horse.ownerId}` : null)],
    ['Ngựa bố', horse.sire?.name ?? (horse.sireId == null ? null : `Ngựa #${horse.sireId}`)],
    ['Ngựa mẹ', horse.dam?.name ?? (horse.damId == null ? null : `Ngựa #${horse.damId}`)],
    ['Ô chuồng', horse.stallCode ? [horse.stallCode, horse.stableAreaName].filter(Boolean).join(' · ') : horse.stallId != null && `#${horse.stallId}`],
    ['Sức khỏe', horseHealthStatuses[horse.healthStatus]], ['Tình trạng', horseLifeStatuses[horse.lifeStatus]],
    ['Đăng ký', previous.data?.status === 'RETURNED' ? 'Cần bổ sung hồ sơ' : horseRegistrationStatuses[horse.registrationStatus]],
    ['Khóa huấn luyện', horse.trainingLocked == null ? null : horse.trainingLocked ? 'Đang khóa' : 'Không khóa'],
    ['Tiền sử sức khỏe', horse.declaredMedicalHistory],
    ['Người phụ trách (HLV)', trainer.data?.fullName || (horse.trainerId == null ? 'Chưa phân công' : trainer.loading ? 'Đang tải…' : `HLV #${horse.trainerId}`)],
    ['Bác sĩ phụ trách', vet.data?.fullName || (horse.vetId == null ? 'Chưa phân công' : vet.loading ? 'Đang tải…' : `Bác sĩ #${horse.vetId}`)],
  ]
  return (
    <>
      <Panel title={horse?.name || 'Chi tiết hồ sơ'} action={
        <div className="mgr-list-tools">
          {horse?.registrationStatus === 'REJECTED' && horse.lifeStatus !== 'ACTIVE' && !horse.stallId &&
            <ManagerHorseForm horse={horse} token={token} onSaved={refresh} />}
          {horse?.lifeStatus === 'ACTIVE' && <button type="button" className="mgr-secondary-button" onClick={() => setChangingStaff(true)}>Đổi người phụ trách</button>}
          {horse?.lifeStatus === 'ACTIVE' && horse.stallId != null &&
            <a className="mgr-secondary-button" href={'/manager/groom-leaves?' + new URLSearchParams({ horseId: horse.id })}>Phân công Groom</a>}
          {horse && <HorseDeparture horse={horse} token={token} onSaved={refresh} />}
          <button ref={listButton} className="mgr-secondary-button" type="button" onClick={onClose}><VetIcon name="chevronLeft" />Danh sách ngựa</button>
        </div>
      }>
        <QueryFeedback query={detail} loadingLabel="Đang tải hồ sơ ngựa…" />
        {privateDraft && <p className="mgr-empty" role="alert">Không tìm thấy hồ sơ ngựa có thể xem.</p>}
        {fields && (
          <div className="mgr-profile">
            {horse.photoUrl && <img className="mgr-horse-detail-photo" src={apiAssetUrl(horse.photoUrl)} alt={`Ảnh của ${horse.name}`} />}
            <dl className="mgr-live-content mgr-details">
              {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value === false || value == null || value === '' ? '—' : value}</dd></div>)}
              {horse.reviewReason && <div className="mgr-field-full"><dt>Lý do xét duyệt</dt><dd>{horse.reviewReason}</dd></div>}
            </dl>
          </div>
        )}
      </Panel>
      {changingStaff && <ReassignHorseStaff token={token} id={id} onClose={() => setChangingStaff(false)} onSaved={() => refresh('Đã cập nhật người phụ trách.')} />}
      {horse && (canReviewAdmission(horse) || admissionId != null) &&
        <HorseReview token={token} horse={horse} admissionId={admissionId} onSaved={refresh} />}
      {previous.data?.commitmentVersion && <Commitment key={previous.data.id} token={token} dossier={previous.data} />}
      {horse && !canReviewAdmission(horse) && admissionId == null && <HorseDocuments token={token} id={horse.id} />}
      {horse && <Panel title="Bệnh án"><div className="mgr-live-content"><HorseMedicalHistory token={token} id={horse.id} buttonClass="mgr-small-button" /></div></Panel>}
    </>
  )
}

function HorseDocuments({ token, id }) {
  const query = useApiQuery(listHorseDocuments, token, { id })
  return <DocumentPanel token={token} documents={query} />
}

function DocumentPanel({ token, documents }) {
  return <Panel title="Giấy tờ hồ sơ ngựa">
    <div className="mgr-live-content"><DocumentList documents={documents} token={token} /></div>
  </Panel>
}

function DocumentList({ documents, token }) {
  return <>
    <QueryFeedback query={documents} loadingLabel="Đang tải giấy tờ…" />
    {documents.data?.length === 0 && <p>Chưa có giấy tờ đính kèm.</p>}
    {documents.data?.map((file) => {
      const label = file.fileName || horseDocumentTypes[file.docType] || file.docType
      return <HorseDocumentLink key={`${file.source || 'HORSE'}:${file.admissionId || ''}:${file.id}`} file={file} token={token} className={file.source === 'ADMISSION' ? 'mgr-small-button' : 'mgr-link'}>{label}</HorseDocumentLink>
    })}
  </>
}

export default function LiveHorsesPage({ token, initialHorseId, initialAdmissionId }) {
  const { navigate } = useDashboardNavigation()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [healthFilter, setHealthFilter] = useState('all')
  const [registrationFilter, setRegistrationFilter] = useState('all')
  const [selectedId, setSelectedId] = useState(() => initialHorseId ?? horseIdFromUrl())
  const [statusHorse, setStatusHorse] = useState(null)
  const statusOpener = useRef(null)
  const registrationFilterControl = useRef(null)
  const [list, setList] = useState('all')
  const [withdrawalPage, setWithdrawalPage] = useState(0)
  const withdrawals = useWithdrawal(token, null, withdrawalPage, !selectedId)
  const showWaiting = list === 'waiting'
  const today = getOwnerToday()
  const [message, setMessage] = useState('')
  const horses = useApiQuery(listManagerHorses, token, { keepPreviousData: true })
  const openAdmissions = useApiQuery(listOpenAdmissionsByHorse, token, {
    enabled: list === 'all' && !selectedId && Boolean(horses.data?.some(canReviewAdmission)),
    showPageLoading: false,
  })
  const selectedHorse = horses.data?.find((horse) => horse.apiId === selectedId)
  const waiting = useApiQuery(listWaitingAdmissions, token, { enabled: showWaiting && !selectedId })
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
    openAdmissions.reload()
    waiting.reload()
    setWithdrawalPage(0)
    withdrawals.reload()
  }

  function closeHorse() {
    if (initialAdmissionId != null) {
      navigate('/manager/horses', { replace: true })
      return
    }
    selectHorse(null)
  }

  return (
    <>
      <PageHeading page="horses" />
      {!selectedId && <div className="mgr-switcher mgr-horse-tabs" role="group" aria-label="Danh sách ngựa">
        <button type="button" aria-pressed={list === 'all'} onClick={() => setList('all')}>Tất cả hồ sơ</button>
        <button type="button" aria-pressed={showWaiting} onClick={() => setList('waiting')}>Hàng chờ nhập chuồng</button>
        <button type="button" aria-pressed={list === 'withdrawals'} onClick={() => setList('withdrawals')}>
          Yêu cầu rút ngựa {withdrawals.data && <span className="mgr-request-count">{withdrawals.data.totalItems}</span>}
        </button>
      </div>}
      {statusHorse && <HorseReview key={statusHorse.id} token={token} horse={statusHorse} shortcut={statusHorse.shortcut}
        onClose={() => closeStatus()}
        onSaved={handleSaved} />}
      {message && <p className="mgr-live-message" role="status">{message}</p>}
      {selectedHorse ? (
        <HorseDetails key={selectedId} token={token} id={selectedId} admissionId={selectedId === initialHorseId ? initialAdmissionId : undefined} onSaved={handleSaved}
          onClose={closeHorse} />
      ) : selectedId ? (
        <Panel title="Hồ sơ ngựa" action={<button type="button" className="mgr-secondary-button" onClick={closeHorse}>Danh sách ngựa</button>}>
          <QueryFeedback query={horses} loadingLabel="Đang tải hồ sơ ngựa…" />
          {!horses.loading && !horses.error && <p className="mgr-empty" role="alert">Không tìm thấy hồ sơ ngựa có thể xem.</p>}
        </Panel>
      ) : list === 'withdrawals' ? (
        <Panel title="Yêu cầu rút ngựa" className="mgr-withdrawals"
          subtitle="Chủ ngựa báo trước ít nhất 30 ngày. CLB chỉ bàn giao từ ngày rút dự kiến."
          action={<button className="mgr-secondary-button" type="button" disabled={withdrawals.loading} onClick={() => { setWithdrawalPage(0); withdrawals.reload() }}>Làm mới</button>}>
          <QueryFeedback query={withdrawals} loadingLabel="Đang tải yêu cầu…" />
          {withdrawals.data && <>
            {withdrawals.data.totalItems === 0 ? (
              <div className="mgr-empty">
                <strong>Chưa có yêu cầu rút ngựa</strong>
                <p>Khi chủ ngựa gửi yêu cầu, ngày bàn giao và lý do sẽ hiện ở đây.</p>
              </div>
            ) : <>
              <p className="mgr-handover-help">Khi đã bàn giao, mở hồ sơ, chọn “Ghi nhận rời trung tâm” rồi chọn “Chủ ngựa rút về”.</p>
              {withdrawals.data.items.map(item => (
                <article className="mgr-handover" key={item.id}>
                  <div>
                    <h3>{item.horseName} <small>{item.horseCode}</small></h3>
                    <p>Chủ ngựa · {item.ownerName}</p>
                    {item.reason && <p>Lý do · {item.reason}</p>}
                  </div>
                  <div>
                    <strong>Ngày rút {dateLabel(item.withdrawalDate)}</strong>
                    <Status tone={item.readyForHandover ? 'green' : 'amber'}>{item.readyForHandover ? 'Đã đến hạn bàn giao' : 'Chưa đến hạn'}</Status>
                  </div>
                  <button type="button" className="mgr-secondary-button" onClick={() => selectHorse(item.horseId)}>Xem hồ sơ</button>
                </article>
              ))}
              <PageControls data={withdrawals.data} page={withdrawalPage} onPage={setWithdrawalPage} />
            </>}
          </>}
        </Panel>
      ) : showWaiting ? (
        <Panel title="Hàng chờ nhập chuồng" subtitle={waiting.data && `${waiting.data.length} hồ sơ`}>
          <QueryFeedback query={waiting} loadingLabel="Đang tải hàng chờ…" />
          {waiting.data?.length === 0 && <p className="mgr-empty">Chưa có hồ sơ trong hàng chờ.</p>}
          {waiting.data?.length > 0 && <ol className="mgr-queue">
            {waiting.data.map((entry) => <li key={entry.id}>
              <button type="button" onClick={() => selectHorse(entry.horse.id)}>
                <span className="mgr-initials">{entry.queue?.position ?? <VetIcon name="horse" />}</span>
                <span><b>{entry.horse.name}</b><small>{[entry.horse.code, entry.queue?.reasonLabel].filter(Boolean).join(' · ')}</small></span>
                <VetIcon name="chevronRight" />
              </button>
            </li>)}
          </ol>}
        </Panel>
      ) : (
        <Panel className="mgr-records" title="Danh sách hồ sơ" subtitle={filtered ? `${filtered.length} hồ sơ` : undefined} action={<ListSearch label="Tìm tên hoặc mã ngựa" value={search} onSearch={(term) => { setSearch(term); setPage(0) }} />}>
          <QueryFeedback query={horses} loadingLabel="Đang tải danh sách ngựa…" />
          <div className="mgr-filters">
            <label>Sức khỏe<select aria-label="Lọc sức khỏe" value={healthFilter} onChange={(event) => { setHealthFilter(event.target.value); setPage(0) }}>
              <option value="all">Tất cả sức khỏe</option><option value="UNASSESSED">Chưa đánh giá</option>
              {Object.entries(horseHealthStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label>Hồ sơ<select ref={registrationFilterControl} aria-label="Lọc trạng thái hồ sơ" value={registrationFilter} onChange={(event) => { setRegistrationFilter(event.target.value); setPage(0) }}>
              <option value="all">Tất cả hồ sơ</option>
              {Object.entries(horseRegistrationStatuses).filter(([value]) => value !== 'DRAFT').map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            {(search || healthFilter !== 'all' || registrationFilter !== 'all') &&
              <button className="mgr-link" type="button" onClick={() => { setSearch(''); setHealthFilter('all'); setRegistrationFilter('all'); setPage(0) }}>
                <VetIcon name="close" />Xóa lọc
              </button>}
          </div>
          {visible?.length === 0 && <p className="mgr-empty">Không tìm thấy hồ sơ phù hợp.</p>}
          {visible?.length > 0 && (
            <div className="mgr-table-wrap">
              <table className="mgr-table">
                <thead><tr><th>Ngựa</th><th>Chủ và ô chuồng</th><th>Sức khỏe</th><th>Đăng ký</th><th>Thao tác</th></tr></thead>
                <tbody>{visible.map((horse) => {
                  const dossier = openAdmissions.data?.get(horse.apiId)
                  const step = canReviewAdmission(horse) ? rosterReviewStep(dossier, today) : null
                  return (
                    <tr key={horse.apiId} className="mgr-horse-row" onClick={(event) => {
                      if (event.target.closest('a, button') || window.getSelection()?.type === 'Range') return
                      selectHorse(horse.apiId)
                    }}>
                      <td><div className="mgr-horse-summary">
                        {horse.photo ? <img className="mgr-horse-thumb" src={apiAssetUrl(horse.photo)} alt={`Ảnh của ${horse.name}`} loading="lazy" />
                          : <span className="mgr-horse-thumb"><VetIcon name="horse" /></span>}
                        <div><b>{horse.name}</b> <span className="mgr-horse-code">{horse.id}</span><small>{horse.breed} · {horse.age} · {horse.gender}</small>{horse.lifeStatus === 'ACTIVE' && <ServicePackageBadge code={horse.servicePackage} />}</div>
                      </div></td>
                      <td data-label="Chủ và ô"><span>{horse.ownerName ?? (horse.ownerId == null ? 'Chưa có chủ' : `Chủ #${horse.ownerId}`)}</span><small>{horse.stallCode ?? (horse.stallId == null ? 'Chưa xếp chuồng' : `Ô #${horse.stallId}`)}{horse.stableAreaName && ` · ${horse.stableAreaName}`}</small></td>
                      <td data-label="Sức khỏe"><Status tone={horse.healthStatus === 'ELIGIBLE' ? 'green' : horse.healthStatus === 'INJURED' ? 'red' : 'amber'}>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</Status>{horse.trainingLocked && <small>Đang khóa tập</small>}</td>
                      <td data-label="Đăng ký">
                        <span>{step?.status || horseRegistrationStatuses[rosterRegistrationStatus(horse)] || '—'}</span>
                        {step && dossier?.arrivalDate && <small>Hẹn {dateLabel(dossier.arrivalDate)}</small>}
                        {['RETIRED', 'SOLD', 'WITHDRAWN', 'DECEASED'].includes(horse.lifeStatus) && <small>{horseLifeStatuses[horse.lifeStatus]}</small>}</td>
                      <td><div className="mgr-list-tools mgr-horse-row-actions">
                        <a className="mgr-small-button" href={`/manager/horses?horseId=${horse.apiId}`} aria-label={`Xem hồ sơ ${horse.name}`} onClick={(event) => {
                          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
                          event.preventDefault()
                          selectHorse(horse.apiId)
                        }}>Xem hồ sơ</a>
                        {step && <button className={step.action ? 'mgr-primary-button' : 'mgr-small-button'} type="button"
                          disabled={horses.loading || openAdmissions.loading}
                          aria-haspopup="dialog" aria-label={`${step.button} cho ${horse.name}`}
                          onClick={(event) => {
                            statusOpener.current = event.currentTarget
                            setStatusHorse({
                              ...horse, id: horse.apiId, code: horse.id,
                              shortcut: step.action ? { id: dossier.id, action: step.action } : null,
                            })
                          }}><VetIcon name={step.icon} />{step.button}</button>}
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
