import { horseHealthStatuses } from '../../../../client-api/horseService.js'
import { listOwnerAdmissions } from '../../../../client-api/admissionService.js'
import { isAdmittedOwnerHorse, latestOwnerAdmissions } from '../../../../client-api/horseForm.js'
import pasture from '../../../assets/images/pexels-1996338.jpg'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import ServicePackageBadge from '../../../components/ui/ServicePackageBadge.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import { DashboardHeading, DashboardMetrics } from '../../../layouts/DashboardShell.jsx'
import HorsePortrait from '../HorsePortrait.jsx'
import { HealthBadge, RegistrationBadge } from '../OwnerLayout.jsx'
import './OwnerDashboard.css'

const healthTones = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'danger', QUARANTINE: 'danger' }
const admissionDateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })

function admittedRows(horses, latestAdmissions) {
  return horses.flatMap((horse) => {
    const dossier = latestAdmissions.get(horse.apiId)
    return isAdmittedOwnerHorse(horse, dossier) ? [{ horse, date: (dossier?.horse?.admittedAt || dossier?.decidedAt)?.slice(0, 10) }] : []
  }).sort((first, second) => (second.date || '').localeCompare(first.date || '') || second.horse.apiId - first.horse.apiId)
}

function AdmittedHorses({ rows, admissions, overview }) {
  const displayedRows = overview ? rows.slice(0, 4) : rows
  return (
    <section className="dashboard-panel owner-admitted-panel" aria-labelledby="owner-admitted-horses">
      <header className="dashboard-panel-header">
        <h2 id="owner-admitted-horses"><VetIcon name="farrier" />Ngựa đã vào CLB</h2>
        {overview && <a href="/owner/club-horses" className="dashboard-link">Xem tất cả <VetIcon name="arrowRight" /></a>}
        {!overview && admissions.data && <span className="owner-admitted-count">{rows.length} ngựa</span>}
      </header>
      {admissions.loading ? <p className="dashboard-panel-note" role="status">Đang tải danh sách ngựa đã được nhận…</p>
        : admissions.error ? <div className="dashboard-panel-note">
          <p role="alert">Không tải được danh sách ngựa đã được nhận.</p>
          <button className="owner-secondary-button" type="button" onClick={admissions.reload}>Thử lại</button>
        </div>
          : rows.length ? <table className="owner-admitted-table" aria-labelledby="owner-admitted-horses">
            <thead><tr><th scope="col">Ngựa</th><th scope="col">Gói dịch vụ</th><th scope="col">Ngày vào CLB</th><th scope="col">Ô chuồng</th><th scope="col">Theo dõi</th></tr></thead>
            <tbody>{displayedRows.map(({ horse, date }) => (
              <tr key={horse.apiId}>
                <th scope="row"><a className="dashboard-row owner-admitted-horse" href={`/owner/horses?horseId=${horse.apiId}`}>
                  <HorsePortrait photo={horse.photo} className="dashboard-row-photo" />
                  <span className="dashboard-row-body">
                    <strong>{horse.name}</strong><small>{horse.id}</small>
                  </span>
                </a></th>
                <td className="owner-admitted-package"><span className="owner-cell-label">Gói dịch vụ</span>
                  <ServicePackageBadge code={horse.servicePackage} fallback={<small>Chưa có thông tin gói</small>} />
                </td>
                <td><span className="owner-cell-label">Ngày vào CLB</span>{date ? <time dateTime={date}>{admissionDateFormat.format(new Date(`${date}T00:00:00Z`))}</time> : 'Chưa cập nhật'}</td>
                <td><span className="owner-cell-label">Ô chuồng</span>{horse.stallCode || 'Chưa xếp chuồng'}{horse.stableAreaName && <small>{horse.stableAreaName}</small>}</td>
                <td><div className="owner-club-links">
                  <a href={`/owner/health?horseId=${horse.apiId}`} aria-label={`Sức khỏe của ${horse.name}`}><VetIcon name="cross" />Sức khỏe</a>
                  <a href={`/owner/training?horse=${horse.apiId}&view=plans`} aria-label={`Huấn luyện ${horse.name}`}><VetIcon name="calendar" />Huấn luyện</a>
                </div></td>
              </tr>
            ))}</tbody>
          </table> : <div className="owner-dashboard-empty">
            <VetIcon name="horse" />
            <p>Chưa có ngựa được nhận vào câu lạc bộ.</p>
            <a className="dashboard-link" href="/owner/horses">Xem hồ sơ ngựa <VetIcon name="arrowRight" /></a>
          </div>}
    </section>
  )
}

export default function OwnerDashboard({ session, page = 'overview' }) {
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
      <div className="dashboard-overview owner-overview">
        {overview ? <>
          <DashboardHeading title="Tổng quan chủ ngựa" featured image={pasture}
            description="Theo dõi hồ sơ nhập chuồng, lịch tập và sức khỏe của đàn ngựa.">
            <a className="owner-primary-button" href="/owner/horses?new=1"><VetIcon name="plus" /> Thêm ngựa</a>
            <a className="owner-overview-link" href="/owner/horses">Quản lý hồ sơ <VetIcon name="arrowRight" /></a>
          </DashboardHeading>
          <DashboardMetrics label="Tổng hợp hồ sơ ngựa" items={[
            { title: 'Ngựa của tôi', value: loaded ? horses.length : null, icon: 'horse' },
            { title: 'Trong CLB', value: loaded && admissions.data ? rows.length : null, icon: 'check' },
            { title: 'Bản nháp', value: loaded ? drafts.length : null, icon: 'edit' },
            { title: 'Đang xử lý', value: loaded ? submitted.length : null, icon: 'clipboard', tone: 'attention' },
          ]} />
        </> : <DashboardHeading title="Ngựa trong CLB" description="Xem gói dịch vụ, ngày tiếp nhận và vị trí chuồng của từng ngựa."
          controls={<a href="/owner/horses" className="owner-secondary-button">Ngựa của tôi <VetIcon name="arrowRight" /></a>} />}
        {loading && <p className="dashboard-panel dashboard-panel-note" role="status">Đang tải thông tin đàn ngựa…</p>}
        {error && <div className="dashboard-panel-note dashboard-panel">
          <p role="alert">{error}</p>
          <button className="owner-secondary-button" type="button" onClick={() => refresh().catch(() => {})}>Tải lại danh sách</button>
        </div>}
        {overview && loaded && horses.length === 0 && !admissions.loading && !admissions.error && <section className="owner-empty-state">
          <span aria-hidden="true"><VetIcon name="horse" /></span>
          <h2>Tạo hồ sơ ngựa đầu tiên</h2>
          <p>Bạn có thể lưu bản nháp với tên, giới tính và ngày sinh. Khi nộp, hãy thêm ảnh đại diện và ít nhất một giấy tờ của ngựa.</p>
          <a className="owner-primary-button" href="/owner/horses?new=1"><VetIcon name="plus" />Tạo hồ sơ</a>
        </section>}
        {loaded && (!overview || horses.length > 0 || admissions.loading || admissions.error) && <AdmittedHorses rows={rows} admissions={admissions} overview={overview} />}
        {overview && loaded && horses.length > 0 && <div className="owner-overview-grid">
          <section className="dashboard-panel owner-overview-admissions" aria-labelledby="owner-dashboard-admissions">
            <header className="dashboard-panel-header">
              <h2 id="owner-dashboard-admissions"><VetIcon name="clipboard" />Tiến độ hồ sơ</h2>
              <a className="dashboard-link" href="/owner/horses">Xem danh sách <VetIcon name="arrowRight" /></a>
            </header>
            {pending.length ? (
              <ul className="dashboard-panel-list">
                {pending.map((horse) => (
                  <li key={horse.apiId}><a href={`/owner/horses?horseId=${horse.apiId}`} className="dashboard-row">
                    <HorsePortrait photo={horse.photo} className="dashboard-row-photo" />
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
              <h2 id="owner-dashboard-horses"><VetIcon name="cross" />Sức khỏe đàn ngựa</h2>
              <a className="dashboard-link" href="/owner/health">Xem sức khỏe <VetIcon name="arrowRight" /></a>
            </header>
            <ul className="dashboard-panel-list">{horses.slice(0, 4).map((horse) => (
                <li key={horse.apiId}><a href={`/owner/${admissions.data && isAdmittedOwnerHorse(horse, latestAdmissions.get(horse.apiId)) ? 'health' : 'horses'}?horseId=${horse.apiId}`} className="dashboard-row">
                  <HorsePortrait photo={horse.photo} name={horse.name} className="dashboard-row-photo" />
                  <span className="dashboard-row-body"><strong>{horse.name}</strong><small>{horse.id}</small></span>
                  <HealthBadge tone={healthTones[horse.healthStatus] || 'pending'}>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</HealthBadge>
                  <span className="dashboard-row-icon"><VetIcon name="chevronRight" /></span>
                </a></li>
              ))}</ul>
          </section>
        </div>}
      </div>
  )
}
