import { useEffect, useRef, useState } from 'react'
import { changeAdmission, getAdmission, getOwnerHorseAdmission } from '../../../../api/admissionService.js'
import { apiAssetUrl } from '../../../../api/apiClient.js'
import {
  getHorse, horseBreeds, horseHealthStatuses, horseLifeStatuses,
  horseRegistrationStatuses, horseSexes,
} from '../../../../api/horseService.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { HorseMedicalHistory } from './HorseRecords.jsx'
import { PreviousRacesHistory } from './PreviousRaces.jsx'

function dateLabel(value) {
  return value ? new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) : 'Chưa cập nhật'
}

function getAdmissionById({ id, token, signal }) {
  return getAdmission(id, { token, signal })
}

export default function HorseDetails({ id, admissionId, token, user, horses, onClose, onUpdated }) {
  const sectionRef = useRef(null)
  useEffect(() => {
    sectionRef.current.focus({ preventScroll: true })
    sectionRef.current.scrollIntoView({ block: 'start' })
  }, [id])
  const detail = useApiQuery(getHorse, token, { id })
  const review = useApiQuery(admissionId == null ? getOwnerHorseAdmission : getAdmissionById, token, {
    id: admissionId ?? id,
  })
  const horse = detail.data
  const dossier = review.data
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
  function parentLabel(parentId, relationship) {
    if (relationship?.name) return [relationship.name, relationship.code].filter(Boolean).join(' · ')
    if (parentId == null) return 'Chưa cập nhật'
    const parent = horses.find((item) => item.apiId === parentId)
    return parent ? `${parent.name} · ${parent.id}` : `Ngựa #${parentId}`
  }
  const fields = horse && [
    ['Mã ngựa', horse.code], ['Tên ngựa', horse.name],
    ['Giống', horseBreeds[horse.breed]], ['Giới tính', horseSexes[horse.sex]],
    ['Ngày sinh', dateLabel(horse.birthDate)], ['Màu lông', horse.color],
    ['Microchip', horse.microchipId], ['Số đăng ký', horse.registrationNo],
    ['Ngựa bố', parentLabel(horse.sireId, horse.sire)], ['Ngựa mẹ', parentLabel(horse.damId, horse.dam)],
    ['Chủ ngựa', horse.ownerName ?? (horse.ownerId === user.id ? user.fullName : null)],
    ['Ô chuồng', horse.stallCode ? [horse.stallCode, horse.stableAreaName].filter(Boolean).join(' · ') : horse.stallId == null ? 'Chưa xếp chuồng' : `Ô chuồng #${horse.stallId}`],
    ['Cân nặng hiện tại', horse.weightKg == null ? null : `${horse.weightKg} kg`],
    ['Sức khỏe', horseHealthStatuses[horse.healthStatus]],
    ['Khóa huấn luyện', horse.trainingLocked == null ? null : horse.trainingLocked ? 'Đang khóa' : 'Không khóa'],
    ['Trạng thái hồ sơ', horseRegistrationStatuses[horse.registrationStatus]],
    ['Trạng thái ngựa', horseLifeStatuses[horse.lifeStatus]],
    ['Tiền sử sức khỏe', horse.declaredMedicalHistory], ['Lý do xét duyệt', horse.reviewReason],
  ]
  return (
    <section ref={sectionRef} tabIndex={-1} className="owner-section owner-horse-details" aria-labelledby="owner-detail-heading">
      <div className="owner-section-heading">
        <h2 id="owner-detail-heading">{horse?.name || 'Chi tiết hồ sơ ngựa'}</h2>
        <button type="button" className="owner-secondary-button" onClick={onClose}>Đóng chi tiết</button>
      </div>
      {detail.loading && <p role="status">Đang tải hồ sơ…</p>}
      {detail.error && <div role="alert"><p>{detail.error.message}</p><button type="button" className="owner-secondary-button" onClick={detail.reload}>Thử lại</button></div>}
      {horse && <>
        {horse.photoUrl && <img className="owner-detail-photo" src={apiAssetUrl(horse.photoUrl)} alt={`Ảnh của ${horse.name}`} />}
        <dl className="owner-horse-detail-grid">
          {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Chưa cập nhật'}</dd></div>)}
        </dl>
      </>}
      {!review.loading && !review.error && !dossier && horse?.registrationStatus === 'SUBMITTED' && <p>Đã nộp hồ sơ ngựa. Chờ câu lạc bộ mở hồ sơ nhập chuồng.</p>}
      {dossier && <div className="owner-review-summary">
        <h3>Tiến độ nhập chuồng</h3>
        <dl className="owner-horse-detail-grid">
          <div><dt>Trạng thái</dt><dd>{dossier.statusLabel}</dd></div>
          {dossier.queue && <div><dt>Hàng chờ</dt><dd>Vị trí {dossier.queue.position} · {dossier.queue.reasonLabel}</dd></div>}
          <div><dt>Ngày hẹn</dt><dd>{dateLabel(review.data.arrivalDate)}</dd></div>
          <div><dt>Giấy tờ gốc</dt><dd>{review.data.papersChecked ? 'Đã đối chiếu' : 'Chưa đối chiếu'}</dd></div>
          <div><dt>Kết luận thú y</dt><dd>{review.data.exam?.approvedForAdmission == null ? 'Chờ kết luận' : review.data.exam.approvedForAdmission ? 'Đủ điều kiện nhập chuồng' : 'Chưa đủ điều kiện nhập chuồng'}</dd></div>
          {review.data.exam && <div><dt>Chẩn đoán</dt><dd>{review.data.exam.diagnosis}</dd></div>}
          {(dossier.returnReason || dossier.decisionReason) && <div><dt>Lý do</dt><dd>{dossier.returnReason || dossier.decisionReason}</dd></div>}
        </dl>
        <div className="owner-horse-controls">
          {dossier.queue?.confirmRequestedAt && <button type="button" className="owner-secondary-button" disabled={pending} onClick={() => updateAdmission('stay-in-queue')}>Xác nhận tiếp tục chờ</button>}
          {!confirmCancel && ['DRAFT', 'SUBMITTED', 'RETURNED', 'WAITING_STALL', 'SCHEDULED'].includes(dossier.status) && <button type="button" className="owner-secondary-button" disabled={pending} onClick={() => { setFeedback(null); setConfirmCancel(true) }}>Huỷ hồ sơ nhập chuồng</button>}
        </div>
        {confirmCancel && <form className="owner-delete-confirm" onSubmit={(event) => { event.preventDefault(); updateAdmission('cancel', { reason: new FormData(event.currentTarget).get('reason').trim() || null }) }}>
          <label className="owner-form-field">Lý do huỷ (không bắt buộc)<textarea name="reason" maxLength={500} /></label>
          <button type="submit" className="owner-primary-button" disabled={pending}>Xác nhận huỷ</button>
          <button type="button" className="owner-secondary-button" disabled={pending} onClick={() => setConfirmCancel(false)}>Giữ hồ sơ</button>
        </form>}
      </div>}
      {feedback?.message && <p role="status">{feedback.message}</p>}
      {feedback?.error && <p role="alert">{feedback.error}</p>}
      {review.error && <p role="alert">Không tải được tiến độ nhập chuồng: {review.error.message} <button type="button" className="owner-secondary-button" onClick={review.reload}>Thử lại</button></p>}
      {dossier && <PreviousRacesHistory races={dossier.previousRaces} />}
      {horse && <HorseMedicalHistory id={id} token={token} buttonClass="owner-secondary-button" />}
    </section>
  )
}
