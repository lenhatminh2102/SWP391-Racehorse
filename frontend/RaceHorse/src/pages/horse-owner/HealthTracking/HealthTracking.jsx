import { useEffect, useState } from 'react'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import OwnerLayout, { HealthBadge } from '../OwnerLayout.jsx'

export default function HealthTracking({ user }) {
  const { horses, loading, error } = useOwnerHorses()
  const [selectedId, setSelectedId] = useState('')
  const selectedHorse = horses.find((horse) => horse.id === selectedId)

  useEffect(() => {
    if (!selectedId && horses[0]) setSelectedId(horses[0].id)
  }, [horses, selectedId])

  return (
    <OwnerLayout user={user} page="health" horseCount={horses.length}>
      <section className="owner-page-heading">
        <div><p className="owner-eyebrow">THÔNG TIN SỨC KHỎE</p><h1>Sức khỏe</h1><p className="owner-page-subtitle">Theo dõi tình trạng và các cập nhật do câu lạc bộ ghi nhận.</p></div>
        <label className="owner-filter owner-health-horse-filter"><span className="owner-sr-only">Chọn ngựa</span><select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>{horses.map((horse) => <option value={horse.id} key={horse.id}>{horse.name} · {horse.id}</option>)}</select></label>
      </section>

      {loading ? (
        <section className="owner-section owner-empty-state"><h2>Đang tải hồ sơ</h2><p>Đang lấy dữ liệu sức khỏe từ BE.</p></section>
      ) : error ? (
        <section className="owner-section owner-empty-state"><h2>Không tải được dữ liệu</h2><p>{error}</p></section>
      ) : selectedHorse ? (
        <>
          <section className="owner-health-overview">
            <article className="owner-health-overview-card"><span className="owner-eyebrow">TRẠNG THÁI HIỆN TẠI</span><HealthBadge tone={selectedHorse.tone}>{selectedHorse.status}</HealthBadge><p>{selectedHorse.note}</p></article>
            <article className="owner-health-overview-card"><span className="owner-eyebrow">CÂN NẶNG GẦN NHẤT</span><strong>{selectedHorse.weight ?? '—'} <small>{selectedHorse.weight ? 'kg' : ''}</small></strong><p>{selectedHorse.change} trong 30 ngày</p></article>
            <article className="owner-health-overview-card"><span className="owner-eyebrow">HỒ SƠ NGỰA</span><strong>{selectedHorse.name}</strong><p>{selectedHorse.breed} · {selectedHorse.age}</p></article>
          </section>

          <section className="owner-section owner-health-chart-card" aria-labelledby="owner-health-records-title">
            <div className="owner-section-heading"><div><p className="owner-eyebrow">HỒ SƠ SỨC KHỎE</p><h2 id="owner-health-records-title">Lịch sử khám và chăm sóc</h2></div></div>
            <div className="owner-empty-state"><h3>BE chưa có API cho lịch sử khám của chủ ngựa</h3><p>Trạng thái sức khỏe và cân nặng phía trên được lấy từ hồ sơ ngựa. Bác sĩ thú y hiện ghi kết quả khám trong quy trình nhập chuồng.</p></div>
          </section>
        </>
      ) : (
        <section className="owner-section owner-empty-state"><h2>Chưa có hồ sơ ngựa</h2><p>Thêm ngựa trong mục “Ngựa của tôi” để xem thông tin sức khỏe.</p><a className="owner-primary-button" href="/owner/horses">Mở Ngựa của tôi</a></section>
      )}
    </OwnerLayout>
  )
}
