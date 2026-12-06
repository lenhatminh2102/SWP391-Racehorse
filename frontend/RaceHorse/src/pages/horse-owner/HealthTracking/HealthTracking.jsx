import { useState } from 'react'
import { horseHealthStatuses } from '../../../../api/horseService.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import OwnerLayout, { HealthBadge } from '../OwnerLayout.jsx'

const healthTone = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'danger', QUARANTINE: 'danger' }

export default function HealthTracking({ user }) {
  const [selectedId, setSelectedId] = useState('')
  const { horses, loading, error, refresh } = useOwnerHorses()
  const selectedHorse = !loading && !error && (horses.find((horse) => horse.id === selectedId) ?? horses[0])

  return (
    <OwnerLayout user={user} page="health" horseCount={loading || error ? undefined : horses.length}>
      <section className="owner-page-heading">
        <div><h1>Sức khỏe</h1><p className="owner-page-subtitle">Xem tình trạng sức khỏe và cân nặng hiện tại của ngựa.</p></div>
        {selectedHorse && (
          <label className="owner-filter owner-health-horse-filter">
            <span className="owner-sr-only">Chọn ngựa</span>
            <select value={selectedHorse.id} onChange={(event) => setSelectedId(event.target.value)}>
              {horses.map((horse) => <option value={horse.id} key={horse.apiId}>{horse.name} · {horse.id}</option>)}
            </select>
          </label>
        )}
      </section>
      {loading && <p role="status">Đang tải thông tin sức khỏe…</p>}
      {!loading && error && (
        <div className="owner-empty-state">
          <p role="alert">{error}</p>
          <button type="button" className="owner-secondary-button" onClick={() => refresh().catch(() => {})}>Thử lại</button>
        </div>
      )}
      {selectedHorse && (
        <section className="owner-health-overview" aria-label="Thông tin sức khỏe hiện tại">
          <article className="owner-health-overview-card">
            <span className="owner-eyebrow">TRẠNG THÁI HIỆN TẠI</span>
            <HealthBadge tone={healthTone[selectedHorse.healthStatus] || 'pending'}>
              {horseHealthStatuses[selectedHorse.healthStatus] || 'Chưa đánh giá'}
            </HealthBadge>
          </article>
          <article className="owner-health-overview-card">
            <span className="owner-eyebrow">CÂN NẶNG GẦN NHẤT</span>
            <strong>{selectedHorse.weight == null ? 'Chưa cập nhật' : <>{selectedHorse.weight} <small>kg</small></>}</strong>
          </article>
          <article className="owner-health-overview-card">
            <span className="owner-eyebrow">HỒ SƠ NGỰA</span><strong>{selectedHorse.name}</strong>
            <p>{selectedHorse.breed} · {selectedHorse.age}</p>
          </article>
        </section>
      )}
      {!loading && !error && horses.length === 0 && (
        <section className="owner-section owner-empty-state">
          <h2>Chưa có hồ sơ ngựa</h2>
          <a className="owner-primary-button" href="/owner/horses">Mở Ngựa của tôi</a>
        </section>
      )}
    </OwnerLayout>
  )
}
