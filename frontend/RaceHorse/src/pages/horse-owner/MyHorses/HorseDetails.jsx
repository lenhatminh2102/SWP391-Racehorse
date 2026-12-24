import { Commitment } from '../../../features/horses/Commitment.jsx'
import { Withdrawal } from '../../../features/horses/Withdrawal.jsx'
import { useEffect, useRef, useState } from 'react'
import ServicePackageBadge from '../../../components/ui/ServicePackageBadge.jsx'
import { admissionShiftLabels, changeAdmission, getAdmission } from '../../../../client-api/admissionService.js'
import { canDeleteOwnerHorse, canAmendOwnerHorse, isAdmittedOwnerHorse } from '../../../../client-api/horseForm.js'
import {
  getHorse, getHorseReview, horseBreeds, horseHealthStatuses, horseLifeStatuses,
  horseSexes,
} from '../../../../client-api/horseService.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { canRequestReschedule } from '../../../features/horses/admissionReschedule.js'
import { readOperations } from '../../../../client-api/operationsService.js'
import { getOwnerToday } from '../horseDates.js'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import HorsePortrait from '../HorsePortrait.jsx'
import { HealthBadge, RegistrationBadge } from '../OwnerLayout.jsx'
import DraftDelete from './DraftDelete.jsx'
import { HorseRegistration } from './HorseRegistration.jsx'
import RequestReschedule from './RequestReschedule.jsx'
import { HorseMedicalHistory } from './HorseRecords.jsx'
import { HorseRaceHistory } from './PreviousRaces.jsx'

const dateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })
const numberFormat = new Intl.NumberFormat('vi-VN')
const healthTones = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'danger', QUARANTINE: 'danger' }
const admissionTones = { ADMITTED: 'ready', SCHEDULED: 'watch', WAITING_STALL: 'watch', RETURNED: 'watch', REJECTED: 'danger', CANCELLED: 'danger' }
const cancellableStatuses = ['DRAFT', 'RETURNED']

function dateLabel(value) {
  if (!value) return null
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? null : dateFormat.format(date)
}

function getAdmissionById({ id, token, signal }) {
  return getAdmission(id, { token, signal })
}

function DetailFacts({ fields }) {
  return (
    <dl className="owner-horse-detail-grid">
      {fields.map(([label, value, width]) => {
        const missing = value == null || value === ''
        return <div className={width ? `owner-detail-field-${width}` : undefined} key={label}>
          <dt>{label}</dt>
          <dd className={missing ? 'owner-detail-missing' : undefined}>{missing ? 'Chưa cập nhật' : value}</dd>
        </div>
      })}
    </dl>
  )
}

export default function HorseDetails({ id, admissionId, token, user, horses, onEdit, editPending, onClose, onDeleted, onUpdated,
  maxFileBytes, documentsOpen, onToggleDocuments, focusSubmission, onOpenSubmission, rescheduleOpen, onRescheduleOpenChange }) {
  const sectionRef = useRef(null)
  const documentsHeading = useRef(null)
  useEffect(() => {
    sectionRef.current.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [id])
  const detail = useApiQuery(getHorse, token, { id })
  const review = useApiQuery(admissionId == null ? getHorseReview : getAdmissionById, token, {
    id: admissionId ?? id,
    keepPreviousData: true,
  })
  const horse = detail.data
  const basicOwnerHorse = user?.role === 'HORSE_OWNER' && horse?.lifeStatus === 'ACTIVE' && horse.servicePackage === 'BASIC'
  const packageDue = useApiQuery(readOperations, token, { id: 'packages/due', enabled: basicOwnerHorse })
  const canUpgrade = packageDue.data?.some(item => String(item.horseId) === String(id) &&
    item.servicePackage === 'BASIC' && item.dueDate >= getOwnerToday())
  useEffect(() => {
    if (horse && documentsOpen && focusSubmission) documentsHeading.current?.focus()
  }, [horse, documentsOpen, focusSubmission])
  const dossier = review.data
  const editableByOwner = admissionId == null && !review.error && canAmendOwnerHorse(horse, user, dossier)
  const editable = !review.loading && editableByOwner
  const resubmitting = horse?.registrationStatus === 'REJECTED' || dossier?.status === 'RETURNED'
  const ownsAdmission = user?.role === 'HORSE_OWNER' && (dossier?.owner?.id ?? horse?.ownerId) === user.id
  const canCancel = !review.loading && !review.error && ownsAdmission && cancellableStatuses.includes(dossier?.status)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [pendingAction, setPendingAction] = useState('')
  const [feedback, setFeedback] = useState(null)
  const cancelButton = useRef(null)
  const keepButton = useRef(null)

  useEffect(() => {
    if (confirmCancel && canCancel) keepButton.current?.focus()
  }, [confirmCancel, canCancel])

  function refreshHorse() {
    detail.reload()
    onUpdated()
  }

  async function cancelAdmission() {
    if (pendingAction || !canCancel) return
    setPendingAction('cancel')
    setFeedback(null)
    try {
      await changeAdmission({ id: dossier.id, token, action: 'cancel' })
      setConfirmCancel(false)
      setFeedback({ message: 'Đã hủy hồ sơ nhập chuồng.' })
      review.reload()
      refreshHorse()
    } catch (error) {
      setFeedback({ error: error.message })
      if (error.status === 409) review.reload()
    } finally {
      setPendingAction('')
    }
  }

  function keepAdmission() {
    setConfirmCancel(false)
    requestAnimationFrame(() => cancelButton.current?.focus())
  }

  function parentLabel(parentId, relationship) {
    if (relationship?.name) return [relationship.name, relationship.code].filter(Boolean).join(' · ')
    if (parentId == null) return null
    const parent = horses.find((item) => item.apiId === parentId)
    return parent ? `${parent.name} · ${parent.id}` : `Ngựa #${parentId}`
  }

  const profileFields = horse && [
    ['Giống', horseBreeds[horse.breed]], ['Giới tính', horseSexes[horse.sex]],
    ['Ngày sinh', dateLabel(horse.birthDate)], ['Màu lông', horse.color],
    ['Microchip', horse.microchipId, 'mobile-wide'], ['Số đăng ký', horse.registrationNo, 'mobile-wide'],
  ]
  const stall = horse?.stallCode ? [horse.stallCode, horse.stableAreaName].filter(Boolean).join(' · ')
    : horse?.stallId == null ? 'Chưa xếp chuồng' : `Ô chuồng #${horse.stallId}`
  const exam = dossier?.exam
  const outcome = !exam ? 'Chưa có kết quả khám' : exam.approvedForAdmission == null ? 'Chờ kết luận'
    : exam.approvedForAdmission ? 'Đủ điều kiện nhập chuồng' : 'Chưa đủ điều kiện nhập chuồng'
  const admissionFields = dossier && [
    ['Trạng thái', <HealthBadge tone={admissionTones[dossier.status] || 'pending'}>{dossier.statusLabel || 'Chưa cập nhật'}</HealthBadge>],
    ['Ngày hẹn', dateLabel(dossier.arrivalDate) || 'Chưa hẹn'],
    ...(dossier.shiftType ? [['Buổi khám', admissionShiftLabels[dossier.shiftType]]] : []),
    ['Giấy tờ gốc', dossier.papersChecked ? 'Đã đối chiếu' : 'Chưa đối chiếu'],
    ['Kết luận thú y', outcome],
  ]
  if (dossier?.queue) admissionFields.push(['Hàng chờ', [dossier.queue.position != null && `Vị trí ${dossier.queue.position}`, dossier.queue.reasonLabel].filter(Boolean).join(' · '), 'wide'])
  if (dossier?.reservedStall?.code) admissionFields.push(['Ô chuồng đã giữ', dossier.reservedStall.code, 'wide'])
  if (exam?.diagnosis) admissionFields.push(['Chẩn đoán', exam.diagnosis, 'wide'])
  const decision = dossier?.status === 'RETURNED' ? dossier.returnReason : dossier?.decisionReason
  if (decision) admissionFields.push(['Lý do', decision, 'wide'])

  return (
    <section id="owner-horse-details" className="owner-horse-details" aria-labelledby="owner-detail-heading">
      <button type="button" className="owner-detail-back" onClick={onClose}><VetIcon name="chevronLeft" /> Danh sách ngựa</button>
      <header className="owner-detail-hero">
        <div className="owner-detail-hero-top">
          <div className="owner-detail-identity">
            <HorsePortrait photo={horse?.photoUrl} name={horse?.name} className="owner-detail-portrait" />
            <div>
              {horse?.code && <p className="owner-detail-code">Mã ngựa <strong>{horse.code}</strong></p>}
              <h1 id="owner-detail-heading" ref={sectionRef} tabIndex={-1}>{horse?.name || 'Chi tiết hồ sơ ngựa'}</h1>
              {horse?.lifeStatus === 'ACTIVE' && <ServicePackageBadge code={horse.servicePackage} />}
              {horse && <div className="owner-detail-badges">
                <span className="owner-sr-only">Trạng thái hồ sơ</span>
                <RegistrationBadge status={horse.registrationStatus} admission={dossier} />
                {horseLifeStatuses[horse.lifeStatus] && <span className="owner-detail-life-status">{horseLifeStatuses[horse.lifeStatus]}</span>}
              </div>}
            </div>
          </div>
          <div className="owner-horse-controls owner-detail-tools">
            {canUpgrade && <a className="owner-primary-button" href={`/owner/package-fees?upgradeHorse=${id}`}>Nâng cấp lên Adv</a>}
            {editable && (
              <button type="button" className="owner-secondary-button" disabled={editPending} onClick={() => onEdit(id)}><VetIcon name="edit" />Chỉnh sửa</button>
            )}
            {editable && canDeleteOwnerHorse(horse, user, dossier) && <DraftDelete id={id} name={horse.name} token={token} user={user} onDeleted={onDeleted} />}
            {admissionId != null && canAmendOwnerHorse(horse, user, dossier) &&
              <a className="owner-primary-button" href={`/owner/horses?horseId=${id}`}>Mở hồ sơ để bổ sung</a>}
            {editable && !documentsOpen && <button type="button" className="owner-primary-button" onClick={onOpenSubmission}>{resubmitting ? 'Nộp lại hồ sơ' : 'Nộp hồ sơ'}</button>}
            {!rescheduleOpen && canRequestReschedule(dossier, user, horse) && (
              <button type="button" className="owner-primary-button" disabled={review.loading} onClick={() => onRescheduleOpenChange(true)}>
                <VetIcon name="calendar" />Yêu cầu đổi ngày
              </button>
            )}
            <button type="button" className="owner-secondary-button" aria-expanded={documentsOpen} onClick={onToggleDocuments}>Giấy tờ hồ sơ<VetIcon name={documentsOpen ? 'close' : 'chevronDown'} /></button>
          </div>
        </div>
        {basicOwnerHorse && !packageDue.loading && !packageDue.error && !canUpgrade &&
          <p>Liên hệ quản lý câu lạc bộ nếu bạn muốn nâng cấp ngựa lên Adv.</p>}
        {basicOwnerHorse && packageDue.error && <p role="status">Chưa kiểm tra được điều kiện nâng cấp gói.</p>}
        {horse && <dl className="owner-detail-snapshot">
          <div><dt>Sức khỏe</dt><dd><HealthBadge tone={healthTones[horse.healthStatus] || 'pending'}>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</HealthBadge></dd></div>
          <div><dt>Cân nặng hiện tại</dt><dd>{horse.weightKg == null ? 'Chưa cập nhật' : `${numberFormat.format(horse.weightKg)} kg`}</dd></div>
          <div><dt>Ô chuồng</dt><dd>{stall}</dd></div>
        </dl>}
        {horse && !review.loading && !review.error && isAdmittedOwnerHorse(horse, dossier) && <nav className="owner-detail-related" aria-label="Thông tin liên quan của ngựa">
          <a href={`/owner/health?horseId=${id}`}>Theo dõi sức khỏe <VetIcon name="arrowRight" /></a>
          <a href={`/owner/training?horse=${id}&view=fitness`}>Theo dõi huấn luyện <VetIcon name="arrowRight" /></a>
        </nav>}
      </header>
      {documentsOpen && horse && <section className="owner-detail-card" aria-labelledby="owner-detail-documents">
        <h2 id="owner-detail-documents" ref={documentsHeading} tabIndex={-1}><VetIcon name="clipboard" />Giấy tờ hồ sơ</h2>
        <HorseRegistration horse={horse} admission={review} token={token} maxFileBytes={maxFileBytes}
          onlyAdmission={admissionId != null} horseEditable={editableByOwner}
          onStatusRefresh={refreshHorse}
          onSubmitted={() => {
            setFeedback({ message: 'Đã nộp hồ sơ nhập chuồng.' })
            refreshHorse()
          }} />
      </section>}

      {detail.loading && <p className="owner-detail-message" role="status">Đang tải hồ sơ…</p>}
      {detail.error && <div className="owner-detail-message" role="alert"><p>{detail.error.message}</p><button type="button" className="owner-secondary-button" onClick={detail.reload}>Thử lại</button></div>}
      <div className="owner-detail-columns">
        {horse && <section className="owner-detail-card" aria-labelledby="owner-detail-profile">
          <h2 id="owner-detail-profile"><VetIcon name="horse" />Thông tin nhận dạng</h2>
          <DetailFacts fields={profileFields} />
        </section>}
        <section className="owner-detail-card owner-detail-admission" aria-labelledby="owner-detail-admission">
          <h2 id="owner-detail-admission"><VetIcon name="calendar" />Tiến độ nhập chuồng</h2>
          {dossier && <Commitment key={dossier.id} token={token} dossier={dossier} />}
          {user?.role === 'HORSE_OWNER' && horse?.lifeStatus === 'ACTIVE' && <Withdrawal token={token} id={id} />}
          {review.loading && <p role="status">Đang tải tiến độ nhập chuồng…</p>}
          {review.error && <div role="alert"><p>{review.error.message}</p><button type="button" className="owner-secondary-button" onClick={review.reload}>Thử lại</button></div>}
          {!review.loading && !review.error && !dossier && <p>{horse?.registrationStatus === 'SUBMITTED'
            ? 'Đã nộp hồ sơ ngựa. Chờ câu lạc bộ mở hồ sơ nhập chuồng.' : 'Chưa có hồ sơ nhập chuồng.'}</p>}
          {dossier && <DetailFacts fields={admissionFields} />}
          {dossier && ownsAdmission && <RequestReschedule key={dossier.id} review={review} horse={horse} user={user} token={token}
            open={rescheduleOpen} setOpen={onRescheduleOpenChange} onUpdated={onUpdated} />}
          {!confirmCancel && canCancel && (
            <div className="owner-horse-controls owner-detail-actions">
              <button ref={cancelButton} type="button" className="owner-secondary-button owner-delete-button" disabled={Boolean(pendingAction)}
                onClick={() => { setFeedback(null); setConfirmCancel(true) }}>Hủy hồ sơ</button>
            </div>
          )}
          {confirmCancel && canCancel && (
            <div className="owner-delete-confirm owner-detail-cancel" role="group" aria-label="Xác nhận hủy hồ sơ">
              <p>Hủy hồ sơ nhập chuồng này? Hồ sơ sẽ dừng xử lý.</p>
              <div className="owner-horse-controls">
                <button ref={keepButton} type="button" className="owner-secondary-button" disabled={Boolean(pendingAction)} onClick={keepAdmission}>Giữ hồ sơ</button>
                <button type="button" className="owner-primary-button owner-delete-button" disabled={Boolean(pendingAction)}
                  onClick={cancelAdmission}>{pendingAction ? 'Đang hủy…' : 'Xác nhận hủy'}</button>
              </div>
            </div>
          )}
          {feedback?.message && <p className="owner-detail-feedback" role="status">{feedback.message}</p>}
          {feedback?.error && <p className="owner-detail-feedback owner-detail-feedback-error" role="alert">{feedback.error}</p>}
        </section>
        {horse && <>
          <section className="owner-detail-card" aria-labelledby="owner-detail-pedigree">
            <h2 id="owner-detail-pedigree"><VetIcon name="farrier" />Chủ ngựa và phả hệ</h2>
            <DetailFacts fields={[
              ['Chủ ngựa', horse.ownerName ?? (horse.ownerId === user?.id ? user?.fullName : null), 'wide'],
              ['Ngựa bố', parentLabel(horse.sireId, horse.sire)],
              ['Ngựa mẹ', parentLabel(horse.damId, horse.dam)],
            ]} />
          </section>
          <section className="owner-detail-card" aria-labelledby="owner-detail-health">
            <h2 id="owner-detail-health"><VetIcon name="cross" />Sức khỏe và huấn luyện</h2>
            <DetailFacts fields={[
              ['Khóa huấn luyện', horse.trainingLocked == null ? null : horse.trainingLocked ? 'Đang khóa' : 'Không khóa', 'wide'],
              ['Tiền sử sức khỏe', horse.declaredMedicalHistory, 'wide'],
              ['Lý do xét duyệt', horse.reviewReason, 'wide'],
            ]} />
          </section>
        </>}
      </div>
      {horse && <div className="owner-detail-columns owner-detail-histories">
        <div className="owner-detail-card"><HorseMedicalHistory id={id} token={token} buttonClass="owner-secondary-button" /></div>
        <div className="owner-detail-card"><HorseRaceHistory id={id} token={token} /></div>
      </div>}
    </section>
  )
}
