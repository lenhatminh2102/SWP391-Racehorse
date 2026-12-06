import horseMasterLogo from '../../assets/images/horsemaster-logo.svg'
import { useState } from 'react'
import { login as authenticate, registerOwner } from '../../../api/authService.js'
// Photo source: https://images.unsplash.com/photo-1553284965-83fd3e82fa5a
import registerHorsePhoto from '../../assets/images/register-white-horse.jpg'
import loginHorsePhoto from '../../assets/images/login-horse-profile.webp'
import { getLoginDestination } from '../../routes/workspaceRoutes.js'
import './AuthPage.css'

function EyeIcon({ visible }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      {visible ? (
        <>
          <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
          <path d="M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.8 4.4 9.5 6-.3.8-1.4 2.3-3.1 3.7M6.2 6.2C4.3 7.4 3.1 9.5 2.5 11c.7 1.6 4.3 6 9.5 6 1 0 2-.2 2.8-.5" />
        </>
      ) : (
        <>
          <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
          <circle cx="12" cy="12" r="2.5" />
        </>
      )}
    </svg>
  )
}

function BrandMark() {
  return (
    <a className="auth-brand" href="/" aria-label="HorseMaster — về trang chủ">
      <img className="auth-brand-mark" src={horseMasterLogo} alt="" />
      <span>HorseMaster</span>
    </a>
  )
}

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setNotice('')
    setError('')

    const data = new FormData(event.currentTarget)
    const password = data.get('password')
    if (isRegister) {
      if (password !== data.get('confirmPassword')) {
        setError('Mật khẩu xác nhận chưa khớp. Vui lòng kiểm tra lại.')
        return
      }

      setIsSubmitting(true)
      try {
        const user = await registerOwner({
          fullName: data.get('fullName'),
          email: data.get('email'),
          phone: data.get('phone'),
          password,
          confirmPassword: data.get('confirmPassword'),
        })
        window.location.assign(getLoginDestination(user.role) || '/owner/dashboard')
      } catch (submitError) {
        setError(submitError instanceof Error ? submitError.message : 'Đăng ký thất bại. Vui lòng thử lại.')
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    setIsSubmitting(true)
    try {
      const user = await authenticate({
        email: data.get('email'),
        password: data.get('password'),
      })
      const requested = new URLSearchParams(window.location.search).get('next')
      window.location.assign(getLoginDestination(user.role, requested) || '/?login=success')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Đăng nhập thất bại. Vui lòng thử lại.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="Giới thiệu HorseMaster">
        <img
          className={isRegister ? 'auth-story-image auth-story-image-register' : 'auth-story-image auth-story-image-login'}
          src={isRegister ? registerHorsePhoto : loginHorsePhoto}
          alt={isRegister ? 'Ngựa trắng đang chạy giữa nền cây xanh' : 'Ngựa nâu nhìn qua hàng rào ở trang trại Donamire'}
        />
        <div className="auth-story-shade" />
        <div className="auth-story-content">
          <BrandMark />
          <div className="auth-story-copy">
            <span className="auth-eyebrow">CHĂM SÓC TỪNG BƯỚC CHẠY</span>
            <h1>Hành trình của<br />những chiến mã<br />bắt đầu từ sự tận tâm.</h1>
            <p>Hồ sơ, huấn luyện và sức khỏe — cùng đồng hành trên một nền tảng.</p>
          </div>
          <div className="auth-story-bottom">
            <span className="auth-story-line" />
            <span>Quản lý và huấn luyện ngựa đua</span>
          </div>
        </div>
      </section>

      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-panel-inner">
          <div className="auth-mobile-brand"><BrandMark /></div>
          <a className="auth-back-home auth-back-home-top" href="/">← Trở về trang chủ</a>
          <div className="auth-heading">
            <span className="auth-eyebrow auth-eyebrow-dark">
              {isRegister ? 'THAM GIA CÙNG HORSEMASTER' : 'CHÀO MỪNG TRỞ LẠI'}
            </span>
            <h2 id="auth-title">{isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
            <p>
              {isRegister
                ? 'Đăng ký tài khoản Chủ sở hữu Ngựa để theo dõi những chiến mã của bạn.'
                : 'Đăng nhập để tiếp tục quản lý và theo dõi hành trình của những chiến mã.'}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} aria-busy={isSubmitting}>
            {isRegister && (
              <label className="auth-field">
                <span>Họ và tên</span>
                <input name="fullName" type="text" autoComplete="name" placeholder="Nguyễn Minh Anh" required maxLength={150} />
              </label>
            )}

            <label className="auth-field">
              <span>Địa chỉ email</span>
              <input name="email" type="email" autoComplete="email" placeholder="ten@email.com" required maxLength={150} />
            </label>

            {isRegister && (
              <label className="auth-field">
                <span>Số điện thoại (bắt buộc)</span>
                <input name="phone" type="tel" autoComplete="tel" placeholder="0912 345 678" required />
              </label>
            )}

            <label className="auth-field">
              <span>Mật khẩu</span>
              <span className="auth-password-wrap">
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  minLength={8}
                  placeholder={isRegister ? 'Ít nhất 8 ký tự' : 'Nhập mật khẩu'}
                  required
                />
                <button className="auth-password-toggle" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
                  <EyeIcon visible={showPassword} />
                </button>
              </span>
            </label>

            {isRegister && (
              <label className="auth-field">
                <span>Nhập lại mật khẩu</span>
                <span className="auth-password-wrap">
                  <input
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    placeholder="Nhập lại mật khẩu"
                    required
                  />
                  <button className="auth-password-toggle" type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}>
                    <EyeIcon visible={showConfirmPassword} />
                  </button>
                </span>
              </label>
            )}

            {!isRegister && (
              <div className="auth-form-options">
                <label className="auth-checkbox"><input type="checkbox" name="remember" /> <span>Ghi nhớ đăng nhập</span></label>
                <span className="auth-unavailable" title="Chức năng chưa được kết nối">Quên mật khẩu?</span>
              </div>
            )}

            {isRegister && (
              <label className="auth-checkbox auth-terms">
                <input type="checkbox" name="terms" required />
                <span>Tôi đồng ý với điều khoản sử dụng và chính sách bảo mật.</span>
              </label>
            )}

            {error && <p className="auth-feedback auth-feedback-error" role="alert">{error}</p>}
            {notice && <p className="auth-feedback" role="status">{notice}</p>}

            <button className="auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Đang xử lý…' : isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="auth-switch">
            {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
            <a href={isRegister ? '/login' : '/register'}>{isRegister ? 'Đăng nhập' : 'Đăng ký'}</a>
          </p>

          <p className="auth-role-note">
            {isRegister
              ? 'Tài khoản nhân viên, huấn luyện viên, bác sĩ thú y và quản lý được cấp bởi quản trị viên câu lạc bộ.'
              : 'Tài khoản mới chỉ dành cho Chủ sở hữu Ngựa. Các vai trò nội bộ được quản lý bởi câu lạc bộ.'}
          </p>
        </div>
        <footer className="auth-copyright">
          © {new Date().getFullYear()} HorseMaster. Bảo lưu mọi quyền.
          {!isRegister && (
            <p>
              <a href="https://www.flickr.com/photos/50965924@N00/4914170407/">A Handsome Profile — David Paul Ohmer</a>
              {' · '}
              <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>
            </p>
          )}
        </footer>
      </section>
    </main>
  )
}
