import horseMasterLogo from '../../assets/images/horsemaster-logo.svg'
import stablePhoto from '../../assets/images/horsemaster-stable.webp'
import { useEffect, useState } from 'react'
import { logout as logoutUser } from '../../../api/authService.js'
import { getWorkspacePath } from '../../routes/workspaceRoutes.js'
import './Home.css'

const sections = [
  { id: 'gioi-thieu', label: 'Giới thiệu' },
  { id: 'tinh-nang', label: 'Tính năng' },
  { id: 'loi-ich', label: 'Vai trò' },
]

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

function ProductPreview() {
  const [viewId, setViewId] = useState(previewViews[0].id)
  const view = previewViews.find(({ id }) => id === viewId)

  return (
    <div className="home-preview" role="group" aria-label="Bản xem trước giao diện HorseMaster">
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

export default function Home({ user = null }) {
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
      <header className="home-header">
        <div className="home-shell home-header-inner">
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

      {user && loginNotice && <div className="home-shell home-login-notice" role="status">Đăng nhập thành công.</div>}

      <main id="noi-dung" tabIndex={-1}>
        <section id="gioi-thieu" className="home-hero" aria-labelledby="home-title" data-enter>
          <div className="home-shell home-hero-inner">
            <div className="home-hero-copy">
              <p className="home-kicker">Dành cho câu lạc bộ ngựa đua</p>
              <h1 id="home-title">Quản lý{' '}<br /><em>ngựa đua.</em></h1>
              <p className="home-hero-description">
                Từ hồ sơ nhập chuồng đến lịch tập và sức khỏe. HorseMaster giúp cả đội theo sát từng ngựa mỗi ngày.
              </p>
              <div className="home-hero-actions">
                <a className="home-action home-action-primary" href={workspacePath || '/login'}>
                  {workspacePath ? 'Mở khu vực của tôi' : 'Đăng nhập'} <HomeArrow diagonal />
                </a>
                {!user && <a className="home-action home-action-secondary" href="/register">Đăng ký chủ ngựa</a>}
              </div>
            </div>
            <figure className="home-hero-photo">
              <img src={stablePhoto} alt="Ngựa đua tại chuồng" fetchPriority="high" />
            </figure>
          </div>
        </section>

        <section id="tinh-nang" className="home-product" aria-labelledby="home-product-title">
          <div id="nghiep-vu" className="home-shell home-product-inner">
            <div className="home-section-heading">
              <h2 id="home-product-title">Hồ sơ, lịch tập{' '}<br />và sức khỏe.</h2>
              <p>Chọn một mục để xem cách thông tin được trình bày trong không gian làm việc.</p>
            </div>
            <ProductPreview />
          </div>
        </section>

        <section id="loi-ich" className="home-roles" aria-labelledby="home-roles-title">
          <div id="vai-tro" className="home-shell home-roles-inner">
            <div className="home-section-heading">
              <h2 id="home-roles-title">Công việc{' '}<br />theo từng vai trò.</h2>
            </div>
            <dl className="home-role-list">
              {roles.map(({ role, detail }) => (
                <div key={role}><dt>{role}</dt><dd>{detail}</dd></div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-shell home-footer-inner">
          <a className="home-wordmark" href="#trang-chu" aria-label="HorseMaster, về đầu trang">
            <img src={horseMasterLogo} alt="" width="34" height="34" />
            <span>HorseMaster</span>
          </a>
          <HomeNavigation label="Điều hướng cuối trang" className="home-nav home-footer-nav" />
          <p>© {new Date().getFullYear()} HorseMaster</p>
        </div>
      </footer>
    </div>
  )
}
