import { horseHealthStatuses } from '../../../../api/horseService.js'
import { listOwnerAdmissions } from '../../../../api/admissionService.js'
import stablePhoto from '../../../assets/images/home-horse-groom.jpg'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import { DashboardHeading, DashboardMetrics } from '../../../layouts/DashboardShell.jsx'
import HorsePortrait from '../HorsePortrait.jsx'
import OwnerLayout, { RegistrationBadge } from '../OwnerLayout.jsx'

export default function OwnerDashboard({ user, session }) {
  const { horses, loading, error, refresh } = useOwnerHorses()
  const admissions = useApiQuery(listOwnerAdmissions, session.token)
  const latestAdmissions = new Map()
  for (const dossier of admissions.data ?? []) {
    if (!latestAdmissions.has(dossier.horse.id)) latestAdmissions.set(dossier.horse.id, dossier)
  }
  const drafts = horses.filter((horse) => horse.registrationStatus === 'DRAFT')
  const submitted = horses.filter((horse) => horse.registrationStatus === 'SUBMITTED')
  const rejected = horses.filter((horse) => horse.registrationStatus === 'REJECTED')
  const pending = [...drafts, ...submitted, ...rejected].slice(0, 5)
  const loaded = !loading && !error

  return (
    <OwnerLayout user={user} page="overview">
      <div className="dashboard-overview">
        <DashboardHeading title="Tổng quan chủ ngựa" description="Xem hồ sơ nào cần hoàn thiện và theo dõi tiến độ nhập chuồng của từng ngựa." image={stablePhoto}>
          <a className="owner-primary-button" href="/owner/horses?new=1"><VetIcon name="plus" />Thêm ngựa</a>
        </DashboardHeading>
        <DashboardMetrics label="Tổng hợp hồ sơ ngựa" items={[
          { title: 'Ngựa của tôi', value: loaded ? horses.length : null, icon: 'horse' },
          { title: 'Bản nháp', value: loaded ? drafts.length : null, icon: 'edit' },
          { title: 'Đang xử lý', value: loaded ? submitted.length : null, icon: 'clipboard', tone: 'attention' },
        ]} />
        {loading && <p role="status">Đang tải thông tin đàn ngựa…</p>}
        {error && <div className="dashboard-panel-note dashboard-panel">
          <p role="alert">{error}</p>
          <button className="owner-secondary-button" type="button" onClick={() => refresh().catch(() => {})}>Tải lại danh sách</button>
        </div>}
        {loaded && <div className="dashboard-columns">
          <section className="dashboard-panel" aria-labelledby="owner-dashboard-admissions">
            <header className="dashboard-panel-header">
              <h2 id="owner-dashboard-admissions">Tiến độ hồ sơ</h2>
              <a className="dashboard-link" href="/owner/horses">Xem danh sách <VetIcon name="arrowRight" /></a>
            </header>
            {pending.length ? (
              <ul className="dashboard-panel-list">
                {pending.map((horse) => (
                  <li key={horse.apiId}><a href={`/owner/horses?horseId=${horse.apiId}`} className="dashboard-row">
                    <span className="dashboard-row-body"><strong>{horse.name}</strong><small>{horse.id}</small></span>
                    <RegistrationBadge status={horse.registrationStatus} admission={latestAdmissions.get(horse.apiId)} />
                    <span className="dashboard-row-icon"><VetIcon name="chevronRight" /></span>
                  </a></li>
                ))}
              </ul>
            ) : <p className="dashboard-panel-note">Chưa có hồ sơ nháp hoặc hồ sơ đang xử lý.</p>}
          </section>
          <section className="dashboard-panel" aria-labelledby="owner-dashboard-horses">
            <header className="dashboard-panel-header">
              <h2 id="owner-dashboard-horses">Đàn ngựa</h2>
              <a className="dashboard-link" href="/owner/health">Xem sức khỏe <VetIcon name="arrowRight" /></a>
            </header>
            {horses.length ? (
              <ul className="dashboard-panel-list">{horses.slice(0, 4).map((horse) => (
                <li key={horse.apiId}><a href={`/owner/health?horseId=${horse.apiId}`} className="dashboard-row">
                  <HorsePortrait photo={horse.photo} name={horse.name} className="dashboard-row-photo" />
                  <span className="dashboard-row-body"><strong>{horse.name}</strong><small>{horse.id} · {horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</small></span>
                  <span className="dashboard-row-icon"><VetIcon name="chevronRight" /></span>
                </a></li>
              ))}</ul>
            ) : <p className="dashboard-panel-note">Thêm ngựa để theo dõi hồ sơ và sức khỏe tại đây.</p>}
          </section>
        </div>}
      </div>
    </OwnerLayout>
  )
}
