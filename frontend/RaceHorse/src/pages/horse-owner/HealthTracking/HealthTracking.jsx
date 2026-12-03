import { useState } from 'react'
import { getOwnerHorses } from '../../../../demo/ownerData.js'
import OwnerLayout, { HealthBadge } from '../OwnerLayout.jsx'

function WeightChart({ horse }) {
  return (
    <svg className="owner-weight-chart owner-health-chart-large" viewBox="0 0 520 150" role="img" aria-label={`Biểu đồ cân nặng của ${horse.name} trong 30 ngày`}>
      <defs><linearGradient id="owner-health-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#a56c45" stopOpacity=".2" /><stop offset="100%" stopColor="#a56c45" stopOpacity="0" /></linearGradient></defs>
      <path d="M12 110 C52 100 69 103 100 88 S154 92 184 78 S245 82 275 64 S337 72 365 53 S430 57 508 28 L508 142 L12 142 Z" fill="url(#owner-health-fill)" />
      <path d="M12 110 C52 100 69 103 100 88 S154 92 184 78 S245 82 275 64 S337 72 365 53 S430 57 508 28" fill="none" stroke="#9b6542" strokeWidth="3" strokeLinecap="round" />
      <circle cx="508" cy="28" r="5" fill="#9b6542" stroke="#fffaf4" strokeWidth="3" />
      <path d="M12 142H508M12 96H508M12 50H508" stroke="#e9dfd4" strokeDasharray="3 6" />
    </svg>
  )
}

const checkups = [
  { date: '03/12/2026', title: 'Kiểm tra thể trạng định kỳ', note: 'Thể trạng ổn định, tiếp tục theo dõi cân nặng sau các buổi tập.', by: 'Bác sĩ thú y' },
  { date: '25/11/2026', title: 'Đánh giá sau huấn luyện', note: 'Khả năng hồi phục tốt. Chưa ghi nhận dấu hiệu cần hạn chế vận động.', by: 'Đội ngũ chuyên môn' },
  { date: '12/11/2026', title: 'Cân nặng và thể lực', note: 'Ghi nhận cân nặng ban đầu cho chu kỳ theo dõi mới.', by: 'Nhân viên chăm sóc' },
]

export default function HealthTracking({ user }) {
  const horses = getOwnerHorses()
  const [selectedId, setSelectedId] = useState(horses[0]?.id || '')
  const selectedHorse = horses.find((horse) => horse.id === selectedId)

  return (
    <OwnerLayout user={user} page="health">
      <section className="owner-page-heading">
        <div><p className="owner-eyebrow">THÔNG TIN SỨC KHỎE</p><h1>Sức khỏe</h1><p className="owner-page-subtitle">Theo dõi tình trạng và các cập nhật do câu lạc bộ ghi nhận.</p></div>
        <label className="owner-filter owner-health-horse-filter"><span className="owner-sr-only">Chọn ngựa</span><select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>{horses.map((horse) => <option value={horse.id} key={horse.id}>{horse.name} · {horse.id}</option>)}</select></label>
      </section>

      {selectedHorse ? (
        <>
          <section className="owner-health-overview">
            <article className="owner-health-overview-card"><span className="owner-eyebrow">TRẠNG THÁI HIỆN TẠI</span><HealthBadge tone={selectedHorse.tone}>{selectedHorse.status}</HealthBadge><p>{selectedHorse.note}</p></article>
            <article className="owner-health-overview-card"><span className="owner-eyebrow">CÂN NẶNG GẦN NHẤT</span><strong>{selectedHorse.weight} <small>kg</small></strong><p>{selectedHorse.change} trong 30 ngày</p></article>
            <article className="owner-health-overview-card"><span className="owner-eyebrow">HỒ SƠ NGỰA</span><strong>{selectedHorse.name}</strong><p>{selectedHorse.breed} · {selectedHorse.age}</p></article>
          </section>

          <section className="owner-section owner-health-chart-card" aria-labelledby="owner-health-chart-title">
            <div className="owner-section-heading"><div><p className="owner-eyebrow">THEO DÕI 30 NGÀY</p><h2 id="owner-health-chart-title">Diễn biến cân nặng</h2></div><span className="owner-section-count">Đơn vị: kg</span></div>
            <div className="owner-chart-label"><span>{selectedHorse.name} <small>· Cân nặng</small></span><strong>{selectedHorse.weight} <small>kg</small></strong></div>
            <WeightChart horse={selectedHorse} />
            <div className="owner-chart-axis"><span>04 THG 11</span><span>18 THG 11</span><span>03 THG 12</span></div>
            <p className="owner-chart-note">Biểu đồ minh họa từ dữ liệu demo, không thay thế đánh giá của bác sĩ thú y.</p>
          </section>

          <section className="owner-section owner-checkups" aria-labelledby="owner-checkups-title">
            <div className="owner-section-heading"><div><p className="owner-eyebrow">LỊCH SỬ CẬP NHẬT</p><h2 id="owner-checkups-title">Kiểm tra và chăm sóc</h2></div><span className="owner-section-count">{checkups.length} bản ghi</span></div>
            <div className="owner-checkup-list">{checkups.map((item) => <article className="owner-checkup" key={item.date}><div className="owner-checkup-date">{item.date}</div><div><h3>{item.title}</h3><p>{item.note}</p><span>{item.by}</span></div></article>)}</div>
          </section>
        </>
      ) : (
        <section className="owner-section owner-empty-state"><h2>Chưa có hồ sơ ngựa</h2><p>Thêm ngựa trong mục “Ngựa của tôi” để xem thông tin sức khỏe.</p><a className="owner-primary-button" href="/owner/horses">Mở Ngựa của tôi</a></section>
      )}
    </OwnerLayout>
  )
}
