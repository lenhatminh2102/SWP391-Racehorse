import OwnerLayout, { RegistrationBadge } from '../OwnerLayout.jsx'
import HorsePortrait from '../HorsePortrait.jsx'
import horseCover from '../../../assets/images/login-horse-profile.webp'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import './Overview.css'

function Icon({ name }) {
  const paths = {
    horse: <><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></>,
    check: <><circle cx="12" cy="12" r="8.5" /><path d="m8 12 2.5 2.5L16 9" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  }

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

const count = (value) => String(value).padStart(2, '0')
const previewSize = 4

function horseLink(horse) {
  return `/owner/horses?horseId=${horse.apiId}`
}

export default function OwnerDashboard({ user }) {
  const { horses, loading, error, refresh } = useOwnerHorses()
  const firstName = user?.fullName?.trim().split(/\s+/).at(-1) || 'bạn'
  const counts = [
    { title: 'Tổng số ngựa', value: horses.length, icon: 'horse', tone: 'brown' },
    { title: 'Hồ sơ đã duyệt', value: horses.filter((horse) => horse.registrationStatus === 'APPROVED').length, icon: 'check', tone: 'green' },
    { title: 'Chờ xét duyệt', value: horses.filter((horse) => horse.registrationStatus === 'SUBMITTED').length, icon: 'calendar', tone: 'gold' },
  ]
  const attention = [
    ...horses.filter((horse) => horse.registrationStatus === 'REJECTED'),
    ...horses.filter((horse) => horse.registrationStatus === 'DRAFT'),
  ]
  return (
    <OwnerLayout user={user} page="dashboard" horseCount={loading || error ? undefined : horses.length}>
      <div className="owner-overview">
        <section className="owner-overview-hero" aria-labelledby="owner-overview-title">
          <div className="owner-overview-intro">
            <p className="owner-overview-greeting">Chào {firstName},</p>
            <h1 id="owner-overview-title">Tổng quan đàn ngựa</h1>
            <p className="owner-overview-description">Theo dõi hồ sơ, sức khỏe và tiến độ nhập chuồng của từng ngựa.</p>
            <a className="owner-primary-button" href="/owner/horses">Xem danh sách ngựa <Icon name="arrow" /></a>
          </div>
          <img className="owner-overview-cover" src={horseCover} alt="" />
        </section>

        {loading && <p className="owner-overview-message" role="status">Đang tải tổng quan hồ sơ ngựa…</p>}
        {!loading && error && <section className="owner-overview-message"><p role="alert">{error}</p><button className="owner-secondary-button" type="button" onClick={() => refresh().catch(() => {})}>Tải lại</button></section>}
        {!loading && !error && <>
          <section className="owner-stat-grid" aria-label="Số liệu đàn ngựa">
            {counts.map(({ title, value, icon, tone }) => (
              <article className="owner-stat-card" key={title}>
                <span className={`owner-stat-icon owner-stat-icon-${tone}`}><Icon name={icon} /></span>
                <div><p>{title}</p><strong>{count(value)}</strong></div>
              </article>
            ))}
          </section>

          <div className="owner-overview-grid">
            <section className="owner-overview-panel" aria-labelledby="owner-overview-horses">
              <header className="owner-overview-panel-heading">
                <h2 id="owner-overview-horses">Ngựa của tôi</h2>
                {horses.length > previewSize && <a className="owner-overview-link" href="/owner/horses">Xem tất cả <Icon name="arrow" /></a>}
              </header>
              {horses.length ? <ul className="owner-overview-horse-list">
                {horses.slice(0, previewSize).map((horse) => {
                  const meta = [horse.id, horse.breed, horse.age].filter((value) => value && value !== 'Chưa cập nhật')
                  return (
                    <li key={horse.apiId}>
                      <a href={horseLink(horse)} className="owner-overview-horse" aria-label={`Xem hồ sơ ${horse.name}`}>
                        <HorsePortrait photo={horse.photo} className="owner-overview-portrait" />
                        <span className="owner-overview-horse-name"><strong>{horse.name}</strong><small>{meta.join(' · ')}</small></span>
                        <RegistrationBadge status={horse.registrationStatus} />
                        <span className="owner-overview-horse-arrow"><Icon name="arrow" /></span>
                      </a>
                    </li>
                  )
                })}
              </ul> : <p className="owner-overview-empty">Chưa có hồ sơ ngựa. Vào mục Ngựa của tôi để thêm hồ sơ đầu tiên.</p>}
            </section>
            <section className="owner-overview-panel owner-overview-attention" aria-labelledby="owner-overview-attention">
              <header className="owner-overview-panel-heading"><h2 id="owner-overview-attention">Hồ sơ cần chú ý</h2></header>
              {attention.length ? <ul className="owner-overview-attention-list">
                {attention.slice(0, 3).map((horse) => (
                  <li key={horse.apiId}>
                    <a href={horseLink(horse)} className="owner-overview-attention-item">
                      <span><strong>{horse.name}</strong><small>{horse.registrationStatus === 'DRAFT' ? 'Hoàn thiện hồ sơ nháp' : 'Xem lý do từ chối'}</small></span>
                      <Icon name="arrow" />
                    </a>
                  </li>
                ))}
              </ul> : <p className="owner-overview-empty">Hiện không có bản nháp hoặc hồ sơ bị từ chối.</p>}
              {attention.length > 3 && <a className="owner-overview-link" href="/owner/horses">Mở danh sách hồ sơ <Icon name="arrow" /></a>}
            </section>
          </div>
        </>}
      </div>
    </OwnerLayout>
  )
}
