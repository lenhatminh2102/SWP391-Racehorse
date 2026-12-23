import { useState } from 'react'
import { horseHealthStatuses } from '../../../../client-api/horseService.js'
import { listOwnerClubHorses } from '../../../../client-api/ownerService.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import ServicePackageBadge from '../../../components/ui/ServicePackageBadge.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { ownerClubHorsesPath } from '../../../routes/workspaceRoutes.js'
import { HealthBadge } from '../OwnerLayout.jsx'
import HorsePortrait from '../HorsePortrait.jsx'
import { HorseMedicalHistory } from '../MyHorses/HorseRecords.jsx'
import { LockHistory, MedicalCosts } from '../../../features/medical/MedicalReadViews.jsx'
import { HorseRaceEntries } from '../../../features/medical/RaceEntryView.jsx'
import './HealthTracking.css'

const healthTone = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'danger', QUARANTINE: 'danger' }
const weightFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

export default function HealthTracking({ session }) {
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get('horseId') || '')
  const { data: horses = [], loading, error, reload } = useApiQuery(listOwnerClubHorses, session.token)
  const horse = selectedId ? horses.find((item) => String(item.apiId) === selectedId) : horses[0]

  function selectHorse(event) {
    const id = event.target.value
    setSelectedId(id)
    const url = new URL(window.location.href)
    url.searchParams.set('horseId', id)
    window.history.replaceState(window.history.state, '', url)
  }

  return (
      <div className="owner-care-page">
        <DashboardHeading title="Sức khỏe đàn ngựa" description="Xem tình trạng hiện tại, cân nặng và lịch sử khám của từng ngựa."
          controls={horses.length > 0 && <label className="owner-care-picker">
            Chọn ngựa
            <select name="horseId" value={horse?.apiId ?? ''} onChange={selectHorse}>
              {!horse && <option value="" disabled>Chọn ngựa trong CLB</option>}
              {horses.map((item) => <option key={item.apiId} value={item.apiId}>{item.name} · {item.id}</option>)}
            </select>
          </label>} />
        {loading && <p className="owner-care-message" role="status">Đang tải thông tin sức khỏe…</p>}
        {!loading && error && <div className="owner-care-message"><p role="alert">{error.message}</p>
          <button className="owner-secondary-button" type="button" onClick={reload}>Thử lại</button>
        </div>}
        {!loading && !error && selectedId && !horse && horses.length > 0 && <section className="owner-care-message">
          <h2>Chọn ngựa đã được CLB tiếp nhận để xem sức khỏe</h2>
          <a className="owner-secondary-button" href="/owner/health">Chọn lại ngựa</a>
        </section>}
        {horse && <article className="owner-care-record" aria-labelledby="owner-care-name">
          <header className="owner-care-identity">
            <HorsePortrait photo={horse.photo} name={horse.name} className="owner-care-photo" />
            <div>
              <p className="owner-care-code">{horse.id}</p>
              <h2 id="owner-care-name">{horse.name}</h2>
              <ServicePackageBadge code={horse.servicePackage} />
              <p>{[horse.breed, horse.age].filter((value) => value && value !== 'Chưa cập nhật').join(' · ')}</p>
            </div>
            <a className="owner-care-profile-link" href={'/owner/horses?horseId=' + encodeURIComponent(horse.apiId)}>Xem hồ sơ ngựa <VetIcon name="arrowRight" /></a>
          </header>
          <div className="owner-care-body">
            <div className="owner-care-findings">
              <h3 className="owner-sr-only">Ghi nhận hiện tại</h3>
              <dl aria-label="Ghi nhận hiện tại">
                <div><dt>Sức khỏe</dt><dd><HealthBadge tone={healthTone[horse.healthStatus] || 'pending'}>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</HealthBadge></dd></div>
                <div><dt>Cân nặng gần nhất</dt><dd>{horse.weight == null ? 'Chưa cập nhật' : weightFormat.format(horse.weight) + ' kg'}</dd></div>
                <div><dt>Huấn luyện</dt><dd>{horse.trainingLocked == null ? 'Chưa cập nhật' : horse.trainingLocked ? 'Đang tạm khóa' : 'Không bị khóa'}</dd></div>
              </dl>
              <a className="owner-care-text-link" href={'/owner/training?view=fitness&horse=' + encodeURIComponent(horse.apiId)}><VetIcon name="calendar" />Xem thể trạng qua các buổi tập <VetIcon name="arrowRight" /></a>
            </div>
            <div className="owner-care-history">
              <HorseMedicalHistory key={horse.apiId} id={horse.apiId} token={session.token} />
              <LockHistory key={`lock-${horse.apiId}`} horseId={horse.apiId} token={session.token} />
              <HorseRaceEntries key={`race-${horse.apiId}`} horseId={horse.apiId} token={session.token} />
              <MedicalCosts key={`cost-${horse.apiId}`} horseId={horse.apiId} token={session.token} />
            </div>
          </div>
        </article>}
        {!loading && !error && !horses.length && <section className="owner-empty-state">
          <span aria-hidden="true"><VetIcon name="cross" /></span>
          <h2>Chưa có ngựa trong CLB</h2>
          <p>Hồ sơ sức khỏe sẽ hiển thị khi câu lạc bộ tiếp nhận ngựa.</p>
          <div className="owner-horse-controls">
            <a className="owner-primary-button" href="/owner/horses">Xem hồ sơ ngựa</a>
            <a className="owner-secondary-button" href={ownerClubHorsesPath}>Xem ngựa trong CLB</a>
          </div>
        </section>}
      </div>
  )
}
