import horseMasterLogo from '../../assets/images/horse-mark.svg'
import rolePhoto from '../../assets/images/pexels-1996338.jpg'
import stablePhoto from '../../assets/images/pexels-1996333.jpg'
import liquidType from '../../assets/liquidType.mjs'
import { useEffect, useState } from 'react'
import { logout as logoutUser } from '../../../api/authService.js'
import { getWorkspacePath } from '../../routes/workspaceRoutes.js'
import HomeClubSections from './HomeClubSections.jsx'
import './Home.css'

const sections = [
  { id: 'gioi-thieu', label: 'Trang chủ' },
  { id: 'dich-vu-cham-soc', label: 'Dịch vụ chăm sóc' },
  { id: 'bang-gia', label: 'Bảng giá' },
  { id: 'ngua-trong-clb', label: 'Ngựa trong CLB' },
  { id: 'loi-ich', label: 'Vai trò' },
]

const demoLocationAddress = 'Đường liên thôn 8 và thôn 4, xã Cư Êbur, TP. Buôn Ma Thuột, Đắk Lắk'
const demoLocation = 'Đoàn Thành Horse Farm, Buôn Ma Thuột, Đắk Lắk'
const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY?.trim()
const mapsLink = 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: demoLocation })
const mapFrame = mapsKey
  ? 'https://www.google.com/maps/embed/v1/place?' + new URLSearchParams({ key: mapsKey, q: demoLocation, language: 'vi' })
  : 'https://www.google.com/maps?' + new URLSearchParams({ q: demoLocation, output: 'embed', hl: 'vi' })

const previewViews = [
  {
    id: 'admissions',
    nav: 'Nhập chuồng',
    title: 'Hồ sơ nhập chuồng',
    detail: 'Theo dõi từ lúc nộp giấy tờ đến khi ngựa vào câu lạc bộ.',
    columns: ['Bước xử lý', 'Trạng thái'],
    rows: [
      ['Giấy tờ đăng ký', 'Đã nộp', 'ready'],
      ['Khám nhập chuồng', 'Đã hẹn ngày đến', 'pending'],
      ['Xếp ô chuồng', 'Chờ xử lý', 'neutral'],
    ],
  },
  {
    id: 'training',
    nav: 'Huấn luyện',
    title: 'Lịch buổi tập',
    detail: 'Xem giáo án đang áp dụng, lịch tập và kết quả từng buổi.',
    columns: ['Buổi tập', 'Trạng thái'],
    rows: [
      ['Tập sức bền', 'Đã hoàn thành', 'ready'],
      ['Tập tốc độ', 'Đã lên lịch', 'pending'],
      ['Chạy thử', 'Tạm chặn', 'neutral'],
    ],
  },
  {
    id: 'health',
    nav: 'Sức khỏe',
    title: 'Theo dõi sức khỏe',
    detail: 'Xem lịch sử khám, cân nặng và tình trạng huấn luyện của ngựa.',
    columns: ['Thông tin', 'Kết quả'],
    rows: [
      ['Tình trạng sức khỏe', 'Cần theo dõi', 'pending'],
      ['Hồ sơ khám', 'Đã cập nhật', 'ready'],
      ['Huấn luyện', 'Đang khóa', 'neutral'],
    ],
  },
]

const roles = [
  { role: 'Chủ ngựa', detail: 'Nộp hồ sơ nhập chuồng và theo dõi ngựa của mình.' },
  { role: 'Quản lý câu lạc bộ', detail: 'Tiếp nhận hồ sơ, bố trí chuồng và quản lý nhân sự.' },
  { role: 'Bác sĩ thú y', detail: 'Khám nhập chuồng và ghi sinh hiệu sau buổi tập.' },
  { role: 'Huấn luyện viên trưởng', detail: 'Lập giáo án, xếp lịch và đánh giá kết quả tập luyện.' },
]

function HomeArrow({ diagonal = false }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {diagonal ? <path d="M5 15 15 5M7 5h8v8" /> : <path d="M3.5 10h12.75M11 4.75 16.25 10 11 15.25" />}
    </svg>
  )
}

function HomeNavigation({ label, className }) {
  return (
    <nav aria-label={label} className={className}>
      {sections.map(({ id, label: sectionLabel }) => (
        <a key={id} href={`#${id}`}>{sectionLabel}</a>
      ))}
    </nav>
  )
}

function ProductPreview({ viewId, setViewId }) {
  const view = previewViews.find(({ id }) => id === viewId)

  return (
    <div className="home-preview app-frame" data-visual="" role="group" aria-label="Bản xem trước giao diện HorseMaster">
      <div className="home-preview-bar">
        <img src={horseMasterLogo} alt="" width="26" height="26" />
        <strong>HorseMaster</strong>
        <span>Xem trước</span>
      </div>
      <div className="home-preview-layout">
        <div className="home-preview-nav" role="group" aria-label="Chọn nội dung xem trước">
          {previewViews.map(({ id, nav }) => (
            <button key={id} type="button" aria-pressed={id === viewId} onClick={() => setViewId(id)}>{nav}</button>
          ))}
        </div>
        <div className="home-preview-content" key={view.id} aria-live="polite">
          <h3>{view.title}</h3>
          <p>{view.detail}</p>
          <table>
            <thead><tr>{view.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody>
              {view.rows.map(([name, status, tone]) => (
                <tr key={name}><th scope="row">{name}</th><td><span data-tone={tone}>{status}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default function Home({ user = null, token }) {
  const [viewId, setViewId] = useState(previewViews[0].id)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const workspacePath = getWorkspacePath(user?.role)
  const loginNotice = new URLSearchParams(window.location.search).get('login') === 'success'

  useEffect(() => {
    const { hash, pathname, search } = window.location
    const query = new URLSearchParams(search)
    const sectionId = hash.slice(1)
    if (sectionId) document.getElementById(sectionId)?.scrollIntoView({ block: 'start' })
    if (query.get('login') === 'success') {
      query.delete('login')
      window.history.replaceState(window.history.state, '', pathname + (query.size ? `?${query}` : '') + hash)
    }
  }, [])

  useEffect(() => {
    const effect = liquidType(document.getElementById('home-title'), { strength: 0.35 }, {
      reduced: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      coarse: () => window.matchMedia('(pointer: coarse)').matches,
      clamp: (value, min = 0, max = 1) => Math.min(max, Math.max(min, value)),
    })
    return effect.destroy
  }, [])

  async function handleLogout() {
    setIsLoggingOut(true)
    try {
      await logoutUser()
    } finally {
      window.location.replace('/')
    }
  }

  return (
    <div className="home" id="trang-chu">
      <a className="home-skip" href="#noi-dung">Đến nội dung chính</a>
      <header className="home-header nav">
        <div className="wrap home-shell home-header-inner">
          <a className="home-wordmark" href="/" aria-label="HorseMaster, về trang chủ">
            <img src={horseMasterLogo} alt="" width="40" height="40" />
            <span>HorseMaster</span>
          </a>
          <HomeNavigation label="Điều hướng chính" className="home-nav" />
          {user ? (
            <div className="home-account">
              {workspacePath && <a className="home-header-action" href={workspacePath}>Khu vực của tôi</a>}
              <button className="home-logout" type="button" onClick={handleLogout} disabled={isLoggingOut}>
                {isLoggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
              </button>
            </div>
          ) : <a className="home-header-action" href="/login">Đăng nhập <HomeArrow diagonal /></a>}
        </div>
      </header>

      {user && loginNotice && <div className="wrap home-shell home-login-notice" role="status">Đăng nhập thành công.</div>}

      <main id="noi-dung" tabIndex={-1}>
        <section id="gioi-thieu" className="home-hero hero" aria-labelledby="home-title" data-enter>
          <figure className="home-hero-photo">
            <img src={stablePhoto} alt="Ngựa trắng sải bước trên bãi cỏ" fetchPriority="high" />
          </figure>
          <div className="wrap home-shell home-hero-inner">
            <div className="home-hero-copy">
              <p className="home-kicker">Quản lý ngựa đua</p>
              <h1 id="home-title" data-moment="liquid-type">Theo sát<br /><em>từng bước chạy.</em></h1>
              <p className="home-hero-description">
                Theo dõi ngựa tại câu lạc bộ qua 3 mục chính gồm hồ sơ nhập chuồng, lịch huấn luyện và sức khỏe.
              </p>
              <div className="home-hero-actions tw:flex tw:flex-wrap tw:items-center tw:gap-5">
                <a className="home-action" href={workspacePath || '/register'}>
                  {workspacePath ? 'Mở khu vực của tôi' : 'Đăng ký chủ ngựa'} <HomeArrow diagonal />
                </a>
                <a className="home-discover" href="#dich-vu-cham-soc">Xem dịch vụ <HomeArrow /></a>
              </div>
            </div>
            <nav className="home-shortcuts tw:grid tw:grid-cols-3" aria-label="Xem trước tính năng">
              {previewViews.map(({ id, nav }) => (
                <a key={id} href="#tinh-nang" onClick={() => setViewId(id)}>
                  <svg className="home-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {id === 'admissions' && <path d="M3 21V9l9-6 9 6v12H3ZM7 21V11h10v10M7 11l10 10M7 21l10-10" />}
                    {id === 'training' && <path d="M9 2h6m-3 0v3m6 2 2-2m-8 9 4-5M20.5 13.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0Z" />}
                    {id === 'health' && <path d="M3 10C1 4 8 1 12 6c4-5 11-2 9 4m-17 5 8 6 8-6M2 12h6l2-4 4 8 2-4h6" />}
                  </svg>
                  {nav}<HomeArrow diagonal />
                </a>
              ))}
            </nav>
          </div>
        </section>

        <HomeClubSections workspacePath={workspacePath} token={token} />

        <section id="tinh-nang" className="home-product" aria-labelledby="home-product-title">
          <div id="nghiep-vu" className="wrap home-shell home-product-inner">
            <div className="home-section-heading">
              <h2 id="home-product-title">Hồ sơ, lịch tập{' '}<br />và sức khỏe.</h2>
              <p>Chọn một trong 3 mục để xem thử cách theo dõi ngựa tại câu lạc bộ.</p>
            </div>
            <ProductPreview viewId={viewId} setViewId={setViewId} />
          </div>
        </section>

        <section id="loi-ich" className="home-roles" aria-labelledby="home-roles-title">
          <div id="vai-tro" className="wrap home-shell home-roles-inner">
            <img className="home-role-photo" src={rolePhoto} alt="Ngựa trắng chạy trên thảm cỏ dưới nắng" loading="lazy" />
            <div className="home-section-heading">
              <h2 id="home-roles-title">Ai chăm sóc ngựa của bạn?</h2>
              <dl className="home-role-list">
                {roles.map(({ role, detail }) => (
                  <div key={role}><dt>{role}</dt><dd>{detail}</dd></div>
                ))}
              </dl>
              <a className="home-action" href={workspacePath || '/register'}>{workspacePath ? 'Mở khu vực của tôi' : 'Đăng ký chủ ngựa'} <HomeArrow diagonal /></a>
            </div>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <div className="wrap home-shell home-footer-inner">
          <div className="home-footer-brand">
            <a className="home-wordmark" href="#trang-chu" aria-label="HorseMaster, về đầu trang">
              <img src={horseMasterLogo} alt="" width="40" height="40" />
              <span>HorseMaster</span>
            </a>
            <p>Quản lý hồ sơ, huấn luyện và chăm sóc ngựa đua tại câu lạc bộ.</p>
          </div>
          <div className="home-footer-links">
            <h2>Khám phá</h2>
            <HomeNavigation label="Điều hướng cuối trang" className="home-nav home-footer-nav" />
          </div>
          <section className="home-footer-location" aria-labelledby="home-location-heading">
            <h2 id="home-location-heading">Bản đồ HorseMaster</h2>
            <iframe
              className="home-footer-map"
              title="Bản đồ vị trí HorseMaster"
              src={mapFrame}
              width="600"
              height="240"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </section>
        </div>
        <div className="home-footer-info">
          <div className="wrap home-shell home-footer-info-inner">
            <div className="home-footer-info-item">
              <span>Địa chỉ HorseMaster</span>
              <p>{demoLocationAddress}</p>
            </div>
            <a className="home-footer-info-item" href={mapsLink} target="_blank" rel="noreferrer">
              <span>Chỉ đường</span>
              <strong>Mở Google Maps <HomeArrow diagonal /></strong>
            </a>
            <a className="home-footer-info-item" href={workspacePath || '/login'}>
              <span>Tài khoản</span>
              <strong>{workspacePath ? 'Khu vực của tôi' : 'Đăng nhập HorseMaster'} <HomeArrow /></strong>
            </a>
          </div>
        </div>
        <div className="wrap home-shell home-footer-bottom">
          <small>© {new Date().getFullYear()} HorseMaster</small>
          <a href="https://www.pexels.com/photo/1996333/">Ảnh từ Pexels</a>
        </div>
      </footer>
    </div>
  )
}
