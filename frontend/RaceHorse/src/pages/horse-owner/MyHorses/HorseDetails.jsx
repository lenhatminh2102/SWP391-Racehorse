import { useEffect, useRef, useState } from 'react'
import { changeAdmission, getAdmission } from '../../../../api/admissionService.js'
import { canDeleteOwnerHorse, canAmendOwnerHorse } from '../../../../api/horseForm.js'
import {
  getHorse, getHorseReview, horseBreeds, horseHealthStatuses, horseLifeStatuses,
  horseSexes,
} from '../../../../api/horseService.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import HorsePortrait from '../HorsePortrait.jsx'
import { HealthBadge, RegistrationBadge } from '../OwnerLayout.jsx'
import DraftDelete from './DraftDelete.jsx'
import { HorseRegistration } from './HorseRegistration.jsx'
import { HorseMedicalHistory, HorseDocumentLink } from './HorseRecords.jsx'
import { HorseRaceHistory } from './PreviousRaces.jsx'

const dateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })
const numberFormat = new Intl.NumberFormat('vi-VN')
const healthTones = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'danger', QUARANTINE: 'danger' }
const admissionTones = { ADMITTED: 'ready', SCHEDULED: 'watch', WAITING_STALL: 'watch', RETURNED: 'watch', REJECTED: 'danger', CANCELLED: 'danger' }
const cancellableStatuses = ['DRAFT', 'SUBMITTED', 'RETURNED', 'WAITING_STALL', 'SCHEDULED']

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

export default function HorseDetails({ id, admissionId, token, user, horses, onEdit, editPending, onClose, onDeleted, onUpdated, maxFileBytes, documentsOpen, onToggleDocuments, focusSubmission, onOpenSubmission }) {
  const sectionRef = useRef(null)
  const documentsHeading = useRef(null)
  useEffect(() => {
    sectionRef.current.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [id])
  const detail = useApiQuery(getHorse, token, { id })
  const review = useApiQuery(admissionId == null ? getHorseReview : getAdmissionById, token, {
    id: admissionId ?? id,
  })
  const horse = detail.data
  useEffect(() => {
    if (horse && documentsOpen && focusSubmission) documentsHeading.current?.focus()
  }, [horse, documentsOpen, focusSubmission])
  const dossier = review.data
  const editable = admissionId == null && !review.loading && !review.error && canAmendOwnerHorse(horse, user, dossier)
  const resubmitting = horse?.registrationStatus === 'REJECTED' && dossier?.status !== 'RETURNED'
  const ownsAdmission = user?.role === 'HORSE_OWNER' && (dossier?.owner?.id ?? horse?.ownerId) === user.id
  const canCancel = ownsAdmission && cancellableStatuses.includes(dossier?.status)
  const canConfirmWait = ownsAdmission && dossier?.status === 'WAITING_STALL' && Boolean(dossier.queue?.confirmRequestedAt)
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

  async function handleAdmissionAction(action) {
    if (pendingAction || (action === 'cancel' ? !canCancel : !canConfirmWait)) return
    setPendingAction(action)
    setFeedback(null)
    try {
      await changeAdmission({ id: dossier.id, token, action })
      setConfirmCancel(false)
      setFeedback({ message: action === 'cancel' ? 'Đã hủy hồ sơ nhập chuồng.' : 'Đã xác nhận tiếp tục chờ ô chuồng.' })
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
      <button type="button" className="owner-detail-back" onClick={onClose}><span aria-hidden="true">←</span> Danh sách ngựa</button>
      <header className="owner-detail-hero">
        <div className="owner-detail-hero-top">
          <div className="owner-detail-identity">
            <HorsePortrait photo={horse?.photoUrl} name={horse?.name} className="owner-detail-portrait" />
            <div>
              {horse?.code && <p className="owner-detail-code">Mã ngựa <strong>{horse.code}</strong></p>}
              <h1 id="owner-detail-heading" ref={sectionRef} tabIndex={-1}>{horse?.name || 'Chi tiết hồ sơ ngựa'}</h1>
              {horse && <div className="owner-detail-badges">
                <span className="owner-sr-only">Trạng thái hồ sơ</span>
                <RegistrationBadge status={horse.registrationStatus} admission={dossier} />
                {horseLifeStatuses[horse.lifeStatus] && <span className="owner-detail-life-status">{horseLifeStatuses[horse.lifeStatus]}</span>}
              </div>}
            </div>
          </div>
          <div className="owner-horse-controls">
            {editable && (
              <button type="button" className="owner-secondary-button" disabled={editPending} onClick={() => onEdit(id)}>Chỉnh sửa</button>
            )}
            {editable && canDeleteOwnerHorse(horse, user, dossier) && <DraftDelete id={id} name={horse.name} token={token} user={user} onDeleted={onDeleted} />}
            {admissionId != null && canAmendOwnerHorse(horse, user, dossier) &&
              <a className="owner-primary-button" href={`/owner/horses?horseId=${id}`}>Mở hồ sơ để bổ sung</a>}
            {editable && !documentsOpen && <button type="button" className="owner-primary-button" onClick={onOpenSubmission}>{resubmitting ? 'Nộp lại hồ sơ' : 'Nộp hồ sơ'}</button>}
            <button type="button" className="owner-secondary-button" aria-expanded={documentsOpen} onClick={onToggleDocuments}>Giấy tờ hồ sơ</button>
          </div>
        </div>
        {horse && <dl className="owner-detail-snapshot">
          <div><dt>Sức khỏe</dt><dd><HealthBadge tone={healthTones[horse.healthStatus] || 'pending'}>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</HealthBadge></dd></div>
          <div><dt>Cân nặng hiện tại</dt><dd>{horse.weightKg == null ? 'Chưa cập nhật' : `${numberFormat.format(horse.weightKg)} kg`}</dd></div>
          <div><dt>Ô chuồng</dt><dd>{stall}</dd></div>
        </dl>}
        {horse && <nav className="owner-detail-related" aria-label="Thông tin liên quan của ngựa">
          <a href={`/owner/health?horseId=${id}`}>Theo dõi sức khỏe <span aria-hidden="true">↗</span></a>
          <a href={`/owner/training?horse=${id}&view=fitness`}>Theo dõi huấn luyện <span aria-hidden="true">↗</span></a>
        </nav>}
      </header>
      {documentsOpen && horse && <section className="owner-detail-card" aria-labelledby="owner-detail-documents">
        <h2 id="owner-detail-documents" ref={documentsHeading} tabIndex={-1}>Giấy tờ hồ sơ</h2>
        {admissionId == null ? <HorseRegistration horse={horse} admission={review} token={token} maxFileBytes={maxFileBytes}
          horseEditable={editable}
          onStatusRefresh={refreshHorse}
          onSubmitted={() => {
            setFeedback({ message: 'Đã nộp hồ sơ nhập chuồng.' })
            refreshHorse()
          }} /> : review.loading ? <p role="status">Đang tải giấy tờ…</p> : review.error
            ? <p role="alert">{review.error.message}</p>
            : dossier?.documents?.length ? <ul className="owner-document-list">{dossier.documents.map((file) => (
              <li key={file.id}><HorseDocumentLink token={token} className="owner-secondary-button" preview file={{ ...file, source: 'ADMISSION', admissionId, fileName: file.originalName }}>{file.originalName}</HorseDocumentLink></li>
            ))}</ul> : <p>Hồ sơ nhập chuồng này chưa có giấy tờ.</p>}
      </section>}

      {detail.loading && <p className="owner-detail-message" role="status">Đang tải hồ sơ…</p>}
      {detail.error && <div className="owner-detail-message" role="alert"><p>{detail.error.message}</p><button type="button" className="owner-secondary-button" onClick={detail.reload}>Thử lại</button></div>}
      <div className="owner-detail-columns">
        {horse && <section className="owner-detail-card" aria-labelledby="owner-detail-profile">
          <h2 id="owner-detail-profile">Thông tin nhận dạng</h2>
          <DetailFacts fields={profileFields} />
        </section>}
        <section className="owner-detail-card owner-detail-admission" aria-labelledby="owner-detail-admission">
          <h2 id="owner-detail-admission">Tiến độ nhập chuồng</h2>
          {review.loading && <p role="status">Đang tải tiến độ nhập chuồng…</p>}
          {review.error && <div role="alert"><p>{review.error.message}</p><button type="button" className="owner-secondary-button" onClick={review.reload}>Thử lại</button></div>}
          {!review.loading && !review.error && !dossier && <p>{horse?.registrationStatus === 'SUBMITTED'
            ? 'Đã nộp hồ sơ ngựa. Chờ câu lạc bộ mở hồ sơ nhập chuồng.' : 'Chưa có hồ sơ nhập chuồng.'}</p>}
          {dossier && <DetailFacts fields={admissionFields} />}
          {!confirmCancel && (canCancel || canConfirmWait) && (
            <div className="owner-horse-controls owner-detail-actions">
              {canConfirmWait && (
                <button type="button" className="owner-primary-button" disabled={Boolean(pendingAction)} onClick={() => handleAdmissionAction('stay-in-queue')}>
                  {pendingAction === 'stay-in-queue' ? 'Đang xác nhận…' : 'Xác nhận tiếp tục chờ'}
                </button>
              )}
              {canCancel && (
                <button ref={cancelButton} type="button" className="owner-secondary-button owner-delete-button" disabled={Boolean(pendingAction)}
                  onClick={() => { setFeedback(null); setConfirmCancel(true) }}>Hủy hồ sơ</button>
              )}
            </div>
          )}
          {confirmCancel && canCancel && (
            <div className="owner-delete-confirm owner-detail-cancel" role="group" aria-label="Xác nhận hủy hồ sơ">
              <p>Hủy hồ sơ nhập chuồng này? Hồ sơ sẽ dừng xử lý.</p>
              <div className="owner-horse-controls">
                <button ref={keepButton} type="button" className="owner-secondary-button" disabled={Boolean(pendingAction)} onClick={keepAdmission}>Giữ hồ sơ</button>
                <button type="button" className="owner-primary-button owner-delete-button" disabled={Boolean(pendingAction)}
                  onClick={() => handleAdmissionAction('cancel')}>{pendingAction === 'cancel' ? 'Đang hủy…' : 'Xác nhận hủy'}</button>
              </div>
            </div>
          )}
          {feedback?.message && <p className="owner-detail-feedback" role="status">{feedback.message}</p>}
          {feedback?.error && <p className="owner-detail-feedback owner-detail-feedback-error" role="alert">{feedback.error}</p>}
        </section>
        {horse && <>
          <section className="owner-detail-card" aria-labelledby="owner-detail-pedigree">
            <h2 id="owner-detail-pedigree">Chủ ngựa và phả hệ</h2>
            <DetailFacts fields={[
              ['Chủ ngựa', horse.ownerName ?? (horse.ownerId === user?.id ? user?.fullName : null), 'wide'],
              ['Ngựa bố', parentLabel(horse.sireId, horse.sire)],
              ['Ngựa mẹ', parentLabel(horse.damId, horse.dam)],
            ]} />
          </section>
          <section className="owner-detail-card" aria-labelledby="owner-detail-health">
            <h2 id="owner-detail-health">Sức khỏe và huấn luyện</h2>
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
