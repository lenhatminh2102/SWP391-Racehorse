import OwnerLayout, { HealthBadge } from '../OwnerLayout.jsx'
import { ownerNotes, ownerSessions } from '../../../../demo/ownerData.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import horsePhoto from '../../../assets/images/login-horse-profile.webp'

function Icon({ name }) {
  const paths = {
    horse: <><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></>,
    heart: <path d="M20.8 8.8c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10A4.8 4.8 0 0112 6.3a4.8 4.8 0 018.8 2.5Z" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  }

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

export default function OwnerDashboard({ user }) {
  const { horses, loading: horsesLoading, error: horsesError } = useOwnerHorses()
  const readyHorses = horses.filter((horse) => horse.tone === 'ready').length
  const featuredHorse = horses[0]
  const nextSessions = ownerSessions.slice(0, 2)
  const latestNote = ownerNotes[0]
  const today = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date())

  return (
    <OwnerLayout user={user} page="dashboard" horseCount={horses.length}>
      <section className="owner-welcome">
        <div>
          <p className="owner-eyebrow">{today.toLocaleUpperCase('vi-VN')}</p>
          <h1>Chào {user?.fullName?.split(' ').at(-1) || 'bạn'},</h1>
          <p className="owner-welcome-copy">Đây là tình hình mới nhất của những chiến mã bạn đang đồng hành.</p>
        </div>
        <div className="owner-demo-chip"><span /> Dữ liệu trình diễn</div>
      </section>

      <section className="owner-stat-grid" aria-label="Tổng quan đàn ngựa">
        <article className="owner-stat-card"><span className="owner-stat-icon owner-stat-icon-brown"><Icon name="horse" /></span><div><p>Ngựa của bạn</p><strong>{String(horses.length).padStart(2, '0')}</strong></div><span className="owner-stat-foot">Trong câu lạc bộ</span></article>
        <article className="owner-stat-card"><span className="owner-stat-icon owner-stat-icon-green"><Icon name="heart" /></span><div><p>Sẵn sàng tập luyện</p><strong>{String(readyHorses).padStart(2, '0')} <small>/ {String(horses.length).padStart(2, '0')}</small></strong></div><span className="owner-stat-foot">Theo đánh giá gần nhất</span></article>
        <article className="owner-stat-card"><span className="owner-stat-icon owner-stat-icon-gold"><Icon name="calendar" /></span><div><p>Lịch sắp tới</p><strong>{String(ownerSessions.length).padStart(2, '0')}</strong></div><span className="owner-stat-foot">Buổi tập và chăm sóc</span></article>
      </section>

      {horsesError && <p className="owner-inline-notice" role="alert">{horsesError}</p>}
      {horsesLoading && <p className="owner-inline-notice" role="status">Đang tải hồ sơ ngựa từ câu lạc bộ…</p>}

      {horsesLoading ? (
        <section className="owner-empty-feature"><h2>Đang tải đàn ngựa</h2><p>Đang đồng bộ hồ sơ từ hệ thống câu lạc bộ.</p></section>
      ) : featuredHorse ? (
        <section className="owner-feature-card" aria-labelledby="owner-feature-title">
          <img src={horsePhoto} alt={`Ngựa ${featuredHorse.name} tại khu huấn luyện`} />
          <div className="owner-feature-shade" />
          <div className="owner-feature-content">
            <div className="owner-feature-copy">
              <span className="owner-feature-kicker">NGỰA NỔI BẬT · {featuredHorse.id}</span>
              <h2 id="owner-feature-title">{featuredHorse.name}</h2>
              <p>{featuredHorse.breed} <span>·</span> {featuredHorse.age} <span>·</span> {featuredHorse.gender}</p>
              <HealthBadge tone={featuredHorse.tone}>{featuredHorse.status}</HealthBadge>
            </div>
            <div className="owner-feature-weight"><span>CÂN NẶNG GẦN NHẤT</span><strong>{featuredHorse.weight} <small>kg</small></strong><em>{featuredHorse.change} trong 30 ngày</em></div>
            <a className="owner-feature-link" href="/owner/horses" aria-label="Mở trang Ngựa của tôi"><Icon name="arrow" /></a>
          </div>
        </section>
      ) : (
        <section className="owner-empty-feature"><h2>Chưa có hồ sơ ngựa</h2><p>Thêm ngựa đầu tiên để bắt đầu theo dõi hồ sơ và lịch chăm sóc.</p><a className="owner-primary-button" href="/owner/horses">Thêm ngựa</a></section>
      )}

      <div className="owner-content-grid owner-dashboard-grid">
        <section className="owner-section owner-dashboard-preview" aria-labelledby="owner-next-title">
          <div className="owner-section-heading"><div><p className="owner-eyebrow">TRONG NHỮNG NGÀY TỚI</p><h2 id="owner-next-title">Lịch sắp tới</h2></div><a className="owner-text-link" href="/owner/schedule">Xem toàn bộ <span>→</span></a></div>
          <div className="owner-session-list">
            {nextSessions.map((session) => (
              <article className="owner-session" key={`${session.time}-${session.horse}`}>
                <div className="owner-session-date"><strong>{session.day}</strong><span>{session.month}</span></div>
                <div className="owner-session-info"><span className="owner-session-time">{session.time}</span><h3>{session.title}</h3><p>{session.horse} <span>·</span> {session.detail}</p></div>
              </article>
            ))}
          </div>
        </section>

        {latestNote && (
          <section className="owner-section owner-dashboard-preview" aria-labelledby="owner-latest-note-title">
            <div className="owner-section-heading"><div><p className="owner-eyebrow">CẬP NHẬT TỪ ĐỘI NGŨ</p><h2 id="owner-latest-note-title">Ghi chú mới nhất</h2></div><a className="owner-text-link" href="/owner/notes">Xem ghi chú <span>→</span></a></div>
            <article className="owner-dashboard-note">
              <div className="owner-update-avatar" aria-hidden="true">{latestNote.initials}</div>
              <div><div className="owner-update-meta"><strong>{latestNote.name}</strong><time>{latestNote.time}</time></div><p><b>{latestNote.horse}:</b> {latestNote.text}</p></div>
            </article>
          </section>
        )}
      </div>
    </OwnerLayout>
  )
}
