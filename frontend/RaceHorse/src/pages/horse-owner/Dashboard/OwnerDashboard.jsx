import { horseHealthStatuses } from '../../../../api/horseService.js'
import { listOwnerAdmissions } from '../../../../api/admissionService.js'
import { isAdmittedOwnerHorse, latestOwnerAdmissions } from '../../../../api/horseForm.js'
import stablePhoto from '../../../assets/images/home-horse-groom.jpg'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import { DashboardHeading, DashboardMetrics } from '../../../layouts/DashboardShell.jsx'
import HorsePortrait from '../HorsePortrait.jsx'
import OwnerLayout, { RegistrationBadge } from '../OwnerLayout.jsx'
import './OwnerDashboard.css'

const admissionDateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })

function AdmittedHorses({ horses, admissions, latestAdmissions }) {
  const rows = horses.flatMap((horse) => {
    const dossier = latestAdmissions.get(horse.apiId)
    return isAdmittedOwnerHorse(horse, dossier) ? [{ horse, date: dossier?.horse.admittedAt || dossier?.decidedAt?.slice(0, 10) }] : []
  }).sort((first, second) => (second.date || '').localeCompare(first.date || '') || second.horse.apiId - first.horse.apiId)

  return (
    <section className="dashboard-panel" aria-labelledby="owner-admitted-horses">
      <header className="dashboard-panel-header">
        <h2 id="owner-admitted-horses">Ngựa đã được nhận vào CLB</h2>
        {admissions.data && <span className="owner-admitted-count">{rows.length} ngựa</span>}
      </header>
      {admissions.loading ? <p className="dashboard-panel-note" role="status">Đang tải danh sách ngựa đã được nhận…</p>
        : admissions.error ? <div className="dashboard-panel-note">
          <p role="alert">Không tải được danh sách ngựa đã được nhận.</p>
          <button className="owner-secondary-button" type="button" onClick={admissions.reload}>Thử lại</button>
        </div>
          : rows.length ? <table className="owner-admitted-table" aria-labelledby="owner-admitted-horses">
            <thead><tr><th scope="col">Ngựa</th><th scope="col">Ngày vào CLB</th><th scope="col">Ô chuồng</th></tr></thead>
            <tbody>{rows.map(({ horse, date }) => (
              <tr key={horse.apiId}>
                <th scope="row"><a className="dashboard-row owner-admitted-horse" href={`/owner/horses?horseId=${horse.apiId}`}>
                  <HorsePortrait photo={horse.photo} className="dashboard-row-photo" />
                  <span className="dashboard-row-body"><strong>{horse.name}</strong><small>{horse.id}</small></span>
                </a></th>
                <td>{date ? <time dateTime={date}>{admissionDateFormat.format(new Date(`${date}T00:00:00Z`))}</time> : 'Chưa cập nhật'}</td>
                <td>{horse.stallCode || 'Chưa xếp chuồng'}{horse.stableAreaName && <small>{horse.stableAreaName}</small>}</td>
              </tr>
            ))}</tbody>
          </table> : <p className="dashboard-panel-note">Chưa có ngựa được nhận vào câu lạc bộ.</p>}
    </section>
  )
}

export function OwnerClubHorses({ user, session }) {
  return <OwnerDashboard user={user} session={session} page="club-horses" />
}

export default function OwnerDashboard({ user, session, page = 'overview' }) {
  const { horses, loading, error, refresh } = useOwnerHorses()
  const admissions = useApiQuery(listOwnerAdmissions, session.token)
  const latestAdmissions = latestOwnerAdmissions(admissions.data ?? [])
  const drafts = horses.filter((horse) => horse.registrationStatus === 'DRAFT')
  const submitted = horses.filter((horse) => horse.registrationStatus === 'SUBMITTED')
  const rejected = horses.filter((horse) => horse.registrationStatus === 'REJECTED')
  const pending = [...drafts, ...submitted, ...rejected].slice(0, 5)
  const loaded = !loading && !error
  const overview = page === 'overview'

  return (
    <OwnerLayout user={user} page={page}>
      <div className="dashboard-overview">
        {overview ? <>
          <DashboardHeading title="Tổng quan chủ ngựa" description="Xem hồ sơ nào cần hoàn thiện và theo dõi tiến độ nhập chuồng của từng ngựa." image={stablePhoto}>
            <a className="owner-primary-button" href="/owner/horses?new=1"><VetIcon name="plus" />Thêm ngựa</a>
          </DashboardHeading>
          <DashboardMetrics label="Tổng hợp hồ sơ ngựa" items={[
            { title: 'Ngựa của tôi', value: loaded ? horses.length : null, icon: 'horse' },
            { title: 'Bản nháp', value: loaded ? drafts.length : null, icon: 'edit' },
            { title: 'Đang xử lý', value: loaded ? submitted.length : null, icon: 'clipboard', tone: 'attention' },
          ]} />
        </> : <DashboardHeading title="Ngựa trong CLB" />}
        {loading && <p role="status">Đang tải thông tin đàn ngựa…</p>}
        {error && <div className="dashboard-panel-note dashboard-panel">
          <p role="alert">{error}</p>
          <button className="owner-secondary-button" type="button" onClick={() => refresh().catch(() => {})}>Tải lại danh sách</button>
        </div>}
        {loaded && <AdmittedHorses horses={horses} admissions={admissions} latestAdmissions={latestAdmissions} />}
        {overview && loaded && <div className="dashboard-columns">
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
                <li key={horse.apiId}><a href={`/owner/${admissions.data && isAdmittedOwnerHorse(horse, latestAdmissions.get(horse.apiId)) ? 'health' : 'horses'}?horseId=${horse.apiId}`} className="dashboard-row">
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
