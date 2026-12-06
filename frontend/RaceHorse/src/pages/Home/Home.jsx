import horseMasterLogo from '../../assets/images/horsemaster-logo.svg'
import { useEffect, useState } from 'react'
import { logout as logoutUser } from '../../../api/authService.js'
// Photo by Tom Fisk: https://www.pexels.com/photo/13106979/
import groomPhoto from '../../assets/images/home-horse-groom.jpg'
import { getWorkspacePath } from '../../routes/workspaceRoutes.js'
import './Home.css'

const sections = [
  { id: 'gioi-thieu', label: 'Giới thiệu' },
  { id: 'tinh-nang', label: 'Tính năng' },
  { id: 'loi-ich', label: 'Lợi ích' },
]

const features = [
  {
    title: 'Nắm rõ hồ sơ từng ngựa',
    description: 'Tra cứu thông tin lý lịch, dòng dõi và lịch sử theo dõi của từng ngựa.',
  },
  {
    title: 'Chủ động kế hoạch huấn luyện',
    description: 'Sắp xếp lịch tập, theo dõi giáo án và ghi nhận kết quả qua từng giai đoạn.',
  },
  {
    title: 'Theo sát sức khỏe và phục hồi',
    description: 'Theo dõi kết quả thăm khám, thông tin chấn thương và quá trình phục hồi.',
  },
  {
    title: 'Kết nối đội ngũ chăm sóc',
    description: 'Giúp các thành viên tiếp cận thông tin phù hợp với trách nhiệm để phối hợp rõ ràng hơn.',
  },
]

const benefits = [
  {
    title: 'Bớt tìm kiếm, dễ nắm bắt',
    description: 'Thuận tiện tra cứu hồ sơ và lịch sử của ngựa mà không phải đối chiếu thông tin từ nhiều nguồn.',
  },
  {
    title: 'Hạn chế bỏ sót khi bàn giao',
    description: 'Giúp các thành viên nắm được những cập nhật cần thiết để tiếp nối công việc.',
  },
  {
    title: 'Có cơ sở cho kế hoạch tiếp theo',
    description: 'Dễ dàng xem lại kết quả huấn luyện và thông tin sức khỏe trước khi điều chỉnh kế hoạch.',
  },
]

function scrollToSection(id) {
  const section = document.getElementById(id)
  section?.focus({ preventScroll: true })
  section?.scrollIntoView({ block: 'start' })
}

function HomeNavigation({ label, className }) {
  return (
    <nav aria-label={label} className={className}>
      {sections.map(({ id, label: sectionLabel }) => (
        <button key={id} type="button" onClick={() => scrollToSection(id)}>
          {sectionLabel}
        </button>
      ))}
    </nav>
  )
}

export default function Home({ user = null }) {
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const workspacePath = getWorkspacePath(user?.role)
  const loginNotice = new URLSearchParams(window.location.search).get('login') === 'success'

  useEffect(() => {
    const { hash, pathname, search } = window.location
    const query = new URLSearchParams(search)
    const cleanSearch = query.get('login') === 'success' ? '' : search
    const sectionId = hash.slice(1)
    if (sectionId && document.getElementById(sectionId)) {
      scrollToSection(sectionId)
    }
    if (cleanSearch !== search) {
      window.history.replaceState(window.history.state, '', pathname + cleanSearch + hash)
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
    <div className="home" id="trang-chu" tabIndex={-1}>
      <button className="home-skip" type="button" onClick={() => scrollToSection('noi-dung')}>
        Đến nội dung chính
      </button>

      <header className="home-header">
        <div className="home-shell home-header-inner">
          <button
            className="home-wordmark"
            type="button"
            aria-label="HorseMaster, về đầu trang"
            onClick={() => scrollToSection('trang-chu')}
          >
            <img className="home-brand-mark" src={horseMasterLogo} alt="" />
            <span>HorseMaster</span>
          </button>
          <HomeNavigation label="Điều hướng chính" className="home-nav" />
          {user ? (
            <div className="home-account">
              {workspacePath && (
                <a className="home-login-button" href={workspacePath}>Khu vực của tôi</a>
              )}
              <span className="home-greeting">Xin chào, {user.fullName}!</span>
              <button className="home-logout-button" type="button" onClick={handleLogout} disabled={isLoggingOut}>
                {isLoggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
              </button>
            </div>
          ) : (
            <a className="home-login-button" href="/login">Đăng nhập</a>
          )}
        </div>
      </header>

      {user && loginNotice && (
        <div className="home-shell home-login-notice" role="status">
          Đăng nhập thành công.
        </div>
      )}

      <main id="noi-dung" tabIndex={-1}>
        <section className="home-shell home-hero" aria-labelledby="home-title">
          <figure className="home-hero-photo" data-slot="racehorse-photo">
            <img
              src={groomPhoto}
              alt="Hai người tắm cho ngựa nâu tại chuồng"
              width={1800}
              height={1200}
              fetchPriority="high"
            />
          </figure>
          <div className="home-hero-copy">
            <p className="home-hero-label">Nền tảng quản lý ngựa đua</p>
            <h1 id="home-title">
              <span>Quản lý toàn diện.</span>{' '}
              <span>Vững bước trên đường đua.</span>
            </h1>
            <p className="home-hero-description">
              Quản lý hồ sơ, tổ chức huấn luyện và theo dõi sức khỏe ngựa đua trên một nền tảng — giúp đội ngũ phối hợp chủ động mỗi ngày.
            </p>
            <a className="home-action" href={workspacePath || '/login'}>
              {workspacePath ? 'Mở khu vực của tôi' : 'Đăng nhập HorseMaster'}
            </a>
          </div>
        </section>

        <section id="gioi-thieu" className="home-shell home-intro" aria-labelledby="intro-title" tabIndex={-1}>
          <h2 id="intro-title">Nắm bắt từng ngựa. Kết nối cả đội&nbsp;ngũ.</h2>
          <p>
            Khi hồ sơ ngựa, lịch tập và kết quả thăm khám nằm ở nhiều nơi, việc tra cứu và bàn giao dễ mất thời gian.
            HorseMaster tập trung những thông tin quan trọng để đội ngũ thuận tiện theo dõi và phối hợp trong công việc hằng ngày.
          </p>
        </section>

        <section id="tinh-nang" className="home-features" aria-labelledby="features-title" tabIndex={-1}>
          <div id="nghiep-vu" className="home-shell home-feature-layout">
            <div className="home-feature-intro">
              <h2 id="features-title">Mọi thông tin quan trọng trong một hệ thống.</h2>
              <p>Các tính năng HorseMaster được thiết kế để hỗ trợ đội ngũ mỗi ngày.</p>
            </div>
            <ul className="home-feature-list">
              {features.map(({ title, description }) => (
                <li key={title}>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="loi-ich" className="home-shell home-benefits" aria-labelledby="benefits-title" tabIndex={-1}>
          <div id="vai-tro" className="home-benefit-intro">
            <h2 id="benefits-title">Dành thêm thời gian cho chăm sóc và huấn luyện.</h2>
          </div>
          <ul className="home-benefit-list">
            {benefits.map(({ title, description }) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="home-shell home-close" aria-labelledby="close-title">
          <h2 id="close-title">Một nền tảng chung cho hành trình phát triển của từng ngựa đua.</h2>
          <p>Kết nối thông tin, phối hợp đội ngũ và theo sát quá trình chăm sóc, huấn luyện mỗi ngày.</p>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-shell home-footer-inner">
          <div className="home-footer-main">
            <div className="home-footer-brand">
              <p className="home-footer-wordmark">HorseMaster</p>
              <p>Nền tảng quản lý hồ sơ, huấn luyện và sức khỏe ngựa đua.</p>
            </div>
            <HomeNavigation label="Điều hướng cuối trang" className="home-nav home-footer-nav" />
          </div>
          <p className="home-footer-meta">© HorseMaster. Bảo lưu mọi quyền.</p>
        </div>
      </footer>
    </div>
  )
}
