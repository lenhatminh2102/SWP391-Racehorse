import { useEffect, useRef, useState } from 'react'
import { changeAdmission, getAdmission, getOwnerHorseAdmission } from '../../../../api/admissionService.js'
import { canEditOwnerHorse } from '../../../../api/horseForm.js'
import {
  deleteHorse, getHorse, horseBreeds, horseHealthStatuses, horseLifeStatuses,
  horseSexes,
} from '../../../../api/horseService.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import HorsePortrait from '../HorsePortrait.jsx'
import { HealthBadge, RegistrationBadge } from '../OwnerLayout.jsx'
import { mapOwnerHorse } from '../../../../api/ownerService.js'
import { HorseRegistration } from './HorseRegistration.jsx'
import { HorseMedicalHistory, HorseDocumentLink } from './HorseRecords.jsx'
import { PreviousRacesHistory } from './PreviousRaces.jsx'

const dateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })
const numberFormat = new Intl.NumberFormat('vi-VN')
const healthTones = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'danger', QUARANTINE: 'danger' }
const admissionTones = { ADMITTED: 'ready', SCHEDULED: 'watch', WAITING_STALL: 'watch', RETURNED: 'watch', REJECTED: 'danger', CANCELLED: 'danger' }
const cancellable = ['DRAFT', 'SUBMITTED', 'RETURNED', 'WAITING_STALL', 'SCHEDULED']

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

export default function HorseDetails({ id, admissionId, token, user, horses, onEdit, editPending, onClose, onDeleted, onUpdated, maxFileBytes, documentsOpen, onToggleDocuments }) {
  const sectionRef = useRef(null)
  useEffect(() => {
    sectionRef.current.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [id])
  const detail = useApiQuery(getHorse, token, { id })
  const review = useApiQuery(admissionId == null ? getOwnerHorseAdmission : getAdmissionById, token, {
    id: admissionId ?? id,
  })
  const horse = detail.data
  const dossier = review.data
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState(null)
  async function updateAdmission(action, body) {
    if (!dossier || pending) return
    setPending(true)
    setFeedback(null)
    try {
      await changeAdmission({ token, id: dossier.id, action, body })
      setConfirmCancel(false)
      setFeedback({ message: action === 'cancel' ? 'Đã huỷ hồ sơ nhập chuồng.' : 'Đã xác nhận tiếp tục chờ.' })
      detail.reload()
      review.reload()
      onUpdated()
    } catch (error) {
      setFeedback({ error: error.message })
    } finally {
      setPending(false)
    }
  }
  async function removeHorse() {
    if (pending) return
    setPending(true)
    setDeleteError('')
    try {
      await deleteHorse({ id, token })
      onDeleted(horse.name)
    } catch (error) {
      setDeleteError(error.message)
    } finally {
      setPending(false)
    }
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
  const outcome = exam?.approvedForAdmission == null ? 'Chờ kết luận'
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
  const decision = dossier?.returnReason || dossier?.decisionReason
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
                <RegistrationBadge status={horse.registrationStatus} />
                {horseLifeStatuses[horse.lifeStatus] && <span className="owner-detail-life-status">{horseLifeStatuses[horse.lifeStatus]}</span>}
              </div>}
            </div>
          </div>
          <div className="owner-horse-controls">
            {canEditOwnerHorse(horse, user) && (
              <button type="button" className="owner-secondary-button" disabled={editPending} onClick={() => onEdit(id)}>Sửa hồ sơ</button>
            )}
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
        <h2 id="owner-detail-documents">Giấy tờ hồ sơ</h2>
        {admissionId == null ? <HorseRegistration horse={mapOwnerHorse(horse)} user={user} token={token} maxFileBytes={maxFileBytes}
          horseEditable={canEditOwnerHorse(horse, user)}
          onStatusRefresh={() => { detail.reload(); review.reload(); onUpdated() }}
          onSubmitted={() => {
            setFeedback({ message: 'Đã nộp hồ sơ nhập chuồng.' })
            detail.reload()
            review.reload()
            onUpdated()
          }} /> : review.loading ? <p role="status">Đang tải giấy tờ…</p> : review.error
            ? <p role="alert">{review.error.message}</p>
            : dossier?.documents?.length ? <ul className="owner-document-list">{dossier.documents.map((file) => (
              <li key={file.id}><HorseDocumentLink token={token} className="owner-secondary-button" file={{ ...file, source: 'ADMISSION', admissionId, fileName: file.originalName }}>{file.originalName}</HorseDocumentLink></li>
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
          {dossier && <>
            <DetailFacts fields={admissionFields} />
            {(dossier.queue?.confirmRequestedAt || (!confirmCancel && cancellable.includes(dossier.status))) && (
              <div className="owner-horse-controls owner-detail-actions">
                {dossier.queue?.confirmRequestedAt && <button type="button" className="owner-secondary-button" disabled={pending} onClick={() => updateAdmission('stay-in-queue')}>Xác nhận tiếp tục chờ</button>}
                {!confirmCancel && cancellable.includes(dossier.status) && <button type="button" className="owner-secondary-button owner-delete-button" disabled={pending} onClick={() => { setFeedback(null); setConfirmCancel(true) }}>Huỷ hồ sơ nhập chuồng</button>}
              </div>
            )}
            {confirmCancel && <form className="owner-delete-confirm owner-detail-cancel" onSubmit={(event) => { event.preventDefault(); updateAdmission('cancel', { reason: new FormData(event.currentTarget).get('reason').trim() || null }) }}>
              <label className="owner-form-field">Lý do huỷ (không bắt buộc)<textarea name="reason" maxLength={500} /></label>
              <div className="owner-horse-controls">
                <button type="submit" className="owner-primary-button owner-delete-button" disabled={pending}>Xác nhận huỷ</button>
                <button type="button" className="owner-secondary-button" disabled={pending} onClick={() => setConfirmCancel(false)}>Giữ hồ sơ</button>
              </div>
            </form>}
          </>}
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
      {(dossier || horse) && <div className="owner-detail-columns owner-detail-histories">
        {horse && <div className="owner-detail-card"><HorseMedicalHistory id={id} token={token} buttonClass="owner-secondary-button" /></div>}
        {dossier && <div className="owner-detail-card"><PreviousRacesHistory races={dossier.previousRaces} /></div>}
      </div>}
      {canEditOwnerHorse(horse, user) && horse.lifeStatus !== 'ACTIVE' && horse.stallId == null && <div className="owner-detail-delete">
        {confirmDelete ? <div className="owner-delete-confirm" role="group" aria-label="Xác nhận xóa hồ sơ">
          <p>Xóa hồ sơ <strong>{horse.name}</strong> khỏi danh sách?</p>
          <div className="owner-horse-controls">
            <button type="button" className="owner-secondary-button" disabled={pending} onClick={() => { setConfirmDelete(false); setDeleteError('') }}>Giữ hồ sơ</button>
            <button type="button" className="owner-primary-button owner-delete-button" disabled={pending} onClick={removeHorse}>{pending ? 'Đang xóa…' : 'Xác nhận xóa'}</button>
          </div>
          {deleteError && <p className="owner-form-error" role="alert">{deleteError}</p>}
        </div> : <button type="button" className="owner-secondary-button owner-delete-button" onClick={() => setConfirmDelete(true)}>Xóa hồ sơ</button>}
      </div>}
    </section>
  )
}
