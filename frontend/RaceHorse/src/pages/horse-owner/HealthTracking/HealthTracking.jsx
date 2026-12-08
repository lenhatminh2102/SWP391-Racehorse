import { useState } from 'react'
import { horseHealthStatuses } from '../../../../api/horseService.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import OwnerLayout, { HealthBadge } from '../OwnerLayout.jsx'
import HorsePortrait from '../HorsePortrait.jsx'
import { HorseMedicalHistory } from '../MyHorses/HorseRecords.jsx'
import './HealthTracking.css'

const healthTone = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'danger', QUARANTINE: 'danger' }
const weightFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

export default function HealthTracking({ user, session }) {
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get('horseId') || '')
  const { horses, loading, error, refresh } = useOwnerHorses()
  const horse = !loading && !error && (selectedId ? horses.find((item) => String(item.apiId) === selectedId) : horses[0])

  function selectHorse(event) {
    const id = event.target.value
    setSelectedId(id)
    const url = new URL(window.location.href)
    url.searchParams.set('horseId', id)
    window.history.replaceState(window.history.state, '', url)
  }

  return (
    <OwnerLayout user={user} page="health" horseCount={loading || error ? undefined : horses.length}>
      <div className="owner-care-page">
        <header className="owner-care-heading">
          <div>
            <h1>Sức khỏe đàn ngựa</h1>
            <p>Tình trạng hiện tại, cân nặng và các lần khám được ghi trong hồ sơ thú y.</p>
          </div>
          {horse && <label className="owner-care-picker">
            Chọn ngựa
            <select name="horseId" value={horse.apiId} onChange={selectHorse}>
              {horses.map((item) => <option key={item.apiId} value={item.apiId}>{item.name} · {item.id}</option>)}
            </select>
          </label>}
        </header>
        {loading && <p className="owner-care-message" role="status">Đang tải thông tin sức khỏe…</p>}
        {!loading && error && <div className="owner-care-message"><p role="alert">{error}</p>
          <button className="owner-secondary-button" type="button" onClick={() => refresh().catch(() => {})}>Thử lại</button>
        </div>}
        {!loading && !error && selectedId && !horse && horses.length > 0 && <section className="owner-care-message">
          <h2>Không tìm thấy ngựa trong danh sách của bạn</h2>
          <a className="owner-secondary-button" href="/owner/health">Chọn lại ngựa</a>
        </section>}
        {horse && <article className="owner-care-record" aria-labelledby="owner-care-name">
          <header className="owner-care-identity">
            <HorsePortrait photo={horse.photo} name={horse.name} className="owner-care-photo" />
            <div>
              <p className="owner-care-code">{horse.id}</p>
              <h2 id="owner-care-name">{horse.name}</h2>
              <p>{[horse.breed, horse.age].filter((value) => value && value !== 'Chưa cập nhật').join(' · ')}</p>
            </div>
            <a className="owner-care-profile-link" href={'/owner/horses?horseId=' + encodeURIComponent(horse.apiId)}>Xem hồ sơ ngựa <span aria-hidden="true">↗</span></a>
          </header>
          <div className="owner-care-body">
            <div className="owner-care-findings">
              <h3>Ghi nhận hiện tại</h3>
              <dl>
                <div><dt>Sức khỏe</dt><dd><HealthBadge tone={healthTone[horse.healthStatus] || 'pending'}>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</HealthBadge></dd></div>
                <div><dt>Cân nặng gần nhất</dt><dd>{horse.weight == null ? 'Chưa cập nhật' : weightFormat.format(horse.weight) + ' kg'}</dd></div>
                <div><dt>Huấn luyện</dt><dd>{horse.trainingLocked == null ? 'Chưa cập nhật' : horse.trainingLocked ? 'Đang tạm khóa' : 'Không bị khóa'}</dd></div>
              </dl>
              <a className="owner-care-text-link" href={'/owner/training?view=fitness&horse=' + encodeURIComponent(horse.apiId)}>Xem thể trạng qua các buổi tập <span aria-hidden="true">→</span></a>
            </div>
            <div className="owner-care-history">
              <HorseMedicalHistory key={horse.apiId} id={horse.apiId} token={session.token} buttonClass="owner-secondary-button" />
            </div>
          </div>
        </article>}
        {!loading && !error && !horses.length && <section className="owner-care-message">
          <h2>Chưa có hồ sơ ngựa</h2>
          <p>Hồ sơ ngựa là nơi lưu lại tình trạng sức khỏe và kết quả khám.</p>
          <a className="owner-primary-button" href="/owner/horses">Mở danh sách ngựa</a>
        </section>}
      </div>
    </OwnerLayout>
  )
}
