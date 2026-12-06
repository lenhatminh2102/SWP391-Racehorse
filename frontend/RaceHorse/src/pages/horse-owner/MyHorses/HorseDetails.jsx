import { useEffect, useRef } from 'react'
import { apiAssetUrl } from '../../../../api/apiClient.js'
import {
  getHorse, getHorseReview, horseBreeds, horseHealthStatuses, horseLifeStatuses,
  horseRegistrationStatuses, horseSexes,
} from '../../../../api/horseService.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'

function dateLabel(value) {
  return value ? new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) : 'Chưa cập nhật'
}

export default function HorseDetails({ id, token, user, horses, onClose }) {
  const sectionRef = useRef(null)
  useEffect(() => {
    sectionRef.current.focus({ preventScroll: true })
    sectionRef.current.scrollIntoView({ block: 'start' })
  }, [id])
  const detail = useApiQuery(getHorse, token, { id })
  const review = useApiQuery(getHorseReview, token, { id })
  const horse = detail.data
  function parentLabel(parentId) {
    if (parentId == null) return 'Chưa cập nhật'
    const parent = horses.find((item) => item.apiId === parentId)
    return parent ? `${parent.name} · ${parent.id}` : `Ngựa #${parentId}`
  }
  const fields = horse && [
    ['Mã ngựa', horse.code], ['Tên ngựa', horse.name],
    ['Giống', horseBreeds[horse.breed]], ['Giới tính', horseSexes[horse.sex]],
    ['Ngày sinh', dateLabel(horse.birthDate)], ['Màu lông', horse.color],
    ['Microchip', horse.microchipId], ['Số đăng ký', horse.registrationNo],
    ['Ngựa bố', parentLabel(horse.sireId)], ['Ngựa mẹ', parentLabel(horse.damId)],
    ['Chủ ngựa', horse.ownerId === user.id ? user.fullName : horse.ownerId != null ? `Chủ ngựa #${horse.ownerId}` : null],
    ['Ô chuồng', horse.stallId == null ? 'Chưa xếp chuồng' : `Ô chuồng #${horse.stallId}`],
    ['Cân nặng hiện tại', horse.weightKg == null ? null : `${horse.weightKg} kg`],
    ['Sức khỏe', horseHealthStatuses[horse.healthStatus]],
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
      {review.data && <div className="owner-review-summary">
        <h3>Tiến độ nhập chuồng</h3>
        <dl className="owner-horse-detail-grid">
          <div><dt>Ngày hẹn</dt><dd>{dateLabel(review.data.arrivalDate)}</dd></div>
          <div><dt>Giấy tờ gốc</dt><dd>{review.data.papersChecked ? 'Đã đối chiếu' : 'Chưa đối chiếu'}</dd></div>
          <div><dt>Kết luận thú y</dt><dd>{review.data.exam?.approvedForAdmission == null ? 'Chờ kết luận' : review.data.exam.approvedForAdmission ? 'Đủ điều kiện nhập chuồng' : 'Chưa đủ điều kiện nhập chuồng'}</dd></div>
          {review.data.exam && <div><dt>Chẩn đoán</dt><dd>{review.data.exam.diagnosis}</dd></div>}
        </dl>
      </div>}
      {review.error && <p role="alert">Không tải được tiến độ nhập chuồng: {review.error.message} <button type="button" className="owner-secondary-button" onClick={review.reload}>Thử lại</button></p>}
    </section>
  )
}
