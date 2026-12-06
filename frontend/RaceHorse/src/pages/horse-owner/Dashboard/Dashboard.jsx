import OwnerLayout, { HealthBadge } from '../OwnerLayout.jsx'
import { apiAssetUrl } from '../../../../api/apiClient.js'
import { horseRegistrationStatuses } from '../../../../api/horseService.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'

function Icon({ name }) {
  const paths = {
    horse: <><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></>,
    heart: <path d="M20.8 8.8c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10A4.8 4.8 0 0112 6.3a4.8 4.8 0 018.8 2.5Z" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  }

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

const count = (value) => String(value).padStart(2, '0')

export default function OwnerDashboard({ user }) {
  const { horses, loading, error, refresh } = useOwnerHorses()
  const horse = horses[0]
  const photo = apiAssetUrl(horse?.photo)
  return (
    <OwnerLayout user={user} page="dashboard" horseCount={loading || error ? undefined : horses.length}>
      <section className="owner-welcome">
        <div>
          <h1>Chào {user?.fullName?.split(' ').at(-1) || 'bạn'},</h1>
          <p className="owner-welcome-copy">Theo dõi hồ sơ ngựa và tiến độ xét duyệt của câu lạc bộ.</p>
        </div>
      </section>
      {loading && <p role="status">Đang tải tổng quan hồ sơ ngựa…</p>}
      {!loading && error && <section className="owner-empty-feature"><p role="alert">{error}</p><button className="owner-secondary-button" type="button" onClick={() => refresh().catch(() => {})}>Tải lại</button></section>}
      {!loading && !error && (
        <>
          <section className="owner-stat-grid" aria-label="Tổng quan hồ sơ ngựa">
            <article className="owner-stat-card"><span className="owner-stat-icon owner-stat-icon-brown"><Icon name="horse" /></span><div><p>Ngựa của bạn</p><strong>{count(horses.length)}</strong></div></article>
            <article className="owner-stat-card"><span className="owner-stat-icon owner-stat-icon-green"><Icon name="heart" /></span><div><p>Hồ sơ đã duyệt</p><strong>{count(horses.filter((item) => item.registrationStatus === 'APPROVED').length)}</strong></div></article>
            <article className="owner-stat-card"><span className="owner-stat-icon owner-stat-icon-gold"><Icon name="calendar" /></span><div><p>Hồ sơ chờ duyệt</p><strong>{count(horses.filter((item) => item.registrationStatus === 'SUBMITTED').length)}</strong></div></article>
          </section>
          {horse ? (
            <section className="owner-feature-card" aria-labelledby="owner-feature-title">
              {photo && <img src={photo} alt="" onError={(event) => { event.currentTarget.hidden = true }} />}
              <div className="owner-feature-shade" />
              <div className="owner-feature-content">
                <div className="owner-feature-copy">
                  <span className="owner-feature-kicker">{horse.id}</span>
                  <h2 id="owner-feature-title">{horse.name}</h2>
                  <p>{[horse.breed, horse.age, horse.gender].filter(Boolean).join(' · ')}</p>
                  <HealthBadge tone="pending">{horseRegistrationStatuses[horse.registrationStatus] || 'Chưa cập nhật'}</HealthBadge>
                </div>
                {horse.weight != null && <div className="owner-feature-weight"><span>Cân nặng gần nhất</span><strong>{horse.weight} <small>kg</small></strong></div>}
                <a className="owner-feature-link" href="/owner/horses" aria-label="Mở trang Ngựa của tôi"><Icon name="arrow" /></a>
              </div>
            </section>
          ) : (
            <section className="owner-empty-feature"><h2>Chưa có hồ sơ ngựa</h2><a className="owner-primary-button" href="/owner/horses">Mở Ngựa của tôi</a></section>
          )}
        </>
      )}
    </OwnerLayout>
  )
}
