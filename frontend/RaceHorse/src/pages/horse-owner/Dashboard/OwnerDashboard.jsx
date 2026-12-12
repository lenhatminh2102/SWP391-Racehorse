import { horseHealthStatuses } from '../../../../api/horseService.js'
import { listOwnerAdmissions } from '../../../../api/admissionService.js'
import { isAdmittedOwnerHorse, latestOwnerAdmissions } from '../../../../api/horseForm.js'
import stablePhoto from '../../../assets/images/horsemaster-stable.webp'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import { DashboardHeading, DashboardMetrics } from '../../../layouts/DashboardShell.jsx'
import HorsePortrait from '../HorsePortrait.jsx'
import OwnerLayout, { RegistrationBadge } from '../OwnerLayout.jsx'
import './OwnerDashboard.css'

const admissionDateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })

function admittedRows(horses, latestAdmissions) {
  return horses.flatMap((horse) => {
    const dossier = latestAdmissions.get(horse.apiId)
    return isAdmittedOwnerHorse(horse, dossier) ? [{ horse, date: (dossier?.horse?.admittedAt || dossier?.decidedAt)?.slice(0, 10) }] : []
  }).sort((first, second) => (second.date || '').localeCompare(first.date || '') || second.horse.apiId - first.horse.apiId)
}

function AdmittedHorses({ rows, admissions, overview }) {
  return (
    <section className="dashboard-panel owner-admitted-panel" aria-labelledby="owner-admitted-horses">
      <header className="dashboard-panel-header">
        <h2 id="owner-admitted-horses">Ngựa đã được nhận vào CLB</h2>
        {overview && <a href="/owner/club-horses" className="dashboard-link">Xem tất cả <VetIcon name="arrowRight" /></a>}
        {!overview && admissions.data && <span className="owner-admitted-count">{rows.length} ngựa</span>}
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
  const rows = admittedRows(horses, latestAdmissions)
  const pending = [...drafts, ...submitted, ...rejected].slice(0, 5)
  const loaded = !loading && !error
  const overview = page === 'overview'

  return (
    <OwnerLayout user={user} page={page}>
      <div className="dashboard-overview owner-overview">
        {overview ? <>
          <header className="owner-overview-hero tw:isolate tw:grid tw:min-h-[clamp(16rem,25vw,22rem)] tw:min-w-0
            tw:grid-cols-[minmax(0,43fr)_minmax(0,57fr)] tw:overflow-hidden tw:rounded-2xl tw:bg-[#2a1d17] tw:text-[#fff9f1]
            tw:max-[49rem]:grid-cols-[minmax(0,47fr)_minmax(0,53fr)] tw:max-[36rem]:min-h-0 tw:max-[36rem]:grid-cols-1">
            <div className="tw:z-[1] tw:grid tw:min-w-0 tw:content-center tw:justify-items-start tw:gap-[.9rem]
              tw:p-[clamp(1.4rem,3.9vw,3.5rem)] tw:max-[49rem]:p-6 tw:max-[36rem]:gap-[.65rem]
              tw:max-[36rem]:px-[1.15rem] tw:max-[36rem]:py-[1.3rem]">
              <h1 className="tw:font-(family-name:--owner-display) tw:text-[clamp(2.35rem,4.7vw,4.45rem)] tw:font-[720]
                tw:leading-[1.02] tw:tracking-[-.04em] tw:max-[36rem]:text-[clamp(2rem,9.25vw,3rem)]">Tổng quan chủ ngựa</h1>
              <p className="tw:max-w-[31ch] tw:text-[.92rem] tw:text-[#e7d4c3]">Theo dõi hồ sơ nhập chuồng, lịch tập và sức khỏe của đàn ngựa.</p>
              <a className="owner-primary-button tw:mt-[.3rem]" href="/owner/horses?new=1"><VetIcon name="plus" />Thêm ngựa</a>
            </div>
            <img className="tw:block tw:h-full tw:min-h-0 tw:w-full tw:object-cover tw:object-[center_53%]
              tw:max-[36rem]:h-[clamp(8rem,34vw,12rem)] tw:max-[36rem]:object-[center_47%]"
              src={stablePhoto} alt="" fetchPriority="high" />
          </header>
          <DashboardMetrics label="Tổng hợp hồ sơ ngựa" items={[
            { title: 'Ngựa của tôi', value: loaded ? horses.length : null, icon: 'horse' },
            { title: 'Trong CLB', value: loaded && admissions.data ? rows.length : null, icon: 'check' },
            { title: 'Bản nháp', value: loaded ? drafts.length : null, icon: 'edit' },
            { title: 'Đang xử lý', value: loaded ? submitted.length : null, icon: 'clipboard', tone: 'attention' },
          ]} />
        </> : <DashboardHeading title="Ngựa trong CLB" />}
        {loading && <p role="status">Đang tải thông tin đàn ngựa…</p>}
        {error && <div className="dashboard-panel-note dashboard-panel">
          <p role="alert">{error}</p>
          <button className="owner-secondary-button" type="button" onClick={() => refresh().catch(() => {})}>Tải lại danh sách</button>
        </div>}
        {loaded && <AdmittedHorses rows={rows} admissions={admissions} overview={overview} />}
        {overview && loaded && <div className="tw:grid tw:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] tw:items-start tw:gap-[1.05rem] tw:max-[49rem]:grid-cols-1">
          <section className="dashboard-panel owner-overview-admissions" aria-labelledby="owner-dashboard-admissions">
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
