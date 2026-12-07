import horseMasterLogo from '../../assets/images/horsemaster-logo.svg'
import { useState } from 'react'
import { login, logout, registerOwner, requestAuthCode } from '../../../api/authService.js'
import { changePassword } from '../../../api/accountSessionService.js'
import loginHorsePhoto from '../../assets/images/login-horse-profile.webp'
import registerHorsePhoto from '../../assets/images/register-white-horse.jpg'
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
  const isChangePassword = mode === 'change-password'
  const isRegister = mode === 'register'
  const isVerify = mode === 'verify-email'
  const isForgot = mode === 'forgot-password'
  const [codeStep, setCodeStep] = useState(0)
  const [authCode, setAuthCode] = useState('')
  const [email, setEmail] = useState(() => sessionStorage.getItem('racehorse.pendingEmail') || '')
  const [message, setMessage] = useState('')
  const setsPassword = isChangePassword || isRegister
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const title = isVerify ? 'Xác minh email' : isForgot ? 'Đặt lại mật khẩu' : isChangePassword ? 'Đổi mật khẩu' : isRegister ? 'Tạo tài khoản' : 'Đăng nhập'

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (setsPassword && data.password !== data.confirmPassword) {
      setError('Mật khẩu xác nhận chưa khớp. Vui lòng kiểm tra lại.')
      return
    }
    if (setsPassword && new TextEncoder().encode(data.password).length > 72) {
      setError('Mật khẩu tối đa 72 byte UTF-8. Hãy nhập mật khẩu ngắn hơn.')
      return
    }

    setIsSubmitting(true)
    try {
      const requested = new URLSearchParams(window.location.search).get('next')
      if (isRegister) {
        const registration = await registerOwner(data)
        if (registration.user) {
          window.location.replace(getLoginDestination(registration.user.role, requested) || '/')
        } else {
          sessionStorage.setItem('racehorse.pendingEmail', registration.email)
          window.location.replace('/verify-email')
        }
        return
      }
      const user = isChangePassword ? await changePassword({ ...data, newPassword: data.password }) : await login(data)
      if (user.mustChangePassword) {
        const query = requested ? `?${new URLSearchParams({ next: requested })}` : ''
        window.location.replace(`/change-password${query}`)
      } else {
        window.location.replace(getLoginDestination(user.role, requested) || '/?login=success')
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Thao tác thất bại. Vui lòng thử lại.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function signOut() {
    setIsSubmitting(true)
    await logout()
    window.location.replace('/login')
  }

  async function handleCode(event) {
    event.preventDefault()
    if (isSubmitting) return
    const fields = new FormData(event.currentTarget, event.nativeEvent.submitter)
    const address = email.trim().toLowerCase()
    setError('')
    setMessage('')
    setIsSubmitting(true)
    try {
      if (fields.get('intent') === 'resend') {
        if (!event.currentTarget.elements.email.reportValidity()) return
        const result = await requestAuthCode('resend-code', { email: address })
        setMessage(result.message)
      } else if (isVerify) {
        const result = await requestAuthCode('verify-email', { email: address, code: fields.get('code') })
        sessionStorage.removeItem('racehorse.pendingEmail')
        setMessage(result.message)
        setCodeStep(3)
      } else if (codeStep === 0) {
        const result = await requestAuthCode('forgot-password', { email: address })
        setMessage(result.message)
        setCodeStep(1)
      } else if (codeStep === 1) {
        const code = fields.get('code')
        const result = await requestAuthCode('verify-reset-code', { email: address, code })
        setAuthCode(code)
        setMessage(result.message)
        setCodeStep(2)
      } else {
        const newPassword = fields.get('newPassword')
        const confirmPassword = fields.get('confirmPassword')
        if (newPassword !== confirmPassword) throw new Error('Mật khẩu xác nhận chưa khớp.')
        if (new TextEncoder().encode(newPassword).length > 72) throw new Error('Mật khẩu tối đa 72 byte UTF-8.')
        const result = await requestAuthCode('reset-password', { email: address, code: authCode, newPassword, confirmPassword })
        setAuthCode('')
        setMessage(result.message)
        setCodeStep(3)
      }
    } catch (requestError) {
      setError(requestError.message)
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
          {!isChangePassword && <a className="auth-back-home auth-back-home-top" href="/">← Trở về trang chủ</a>}
          <div className="auth-heading">
            {!isChangePassword && <span className="auth-eyebrow auth-eyebrow-dark">{isRegister ? 'THAM GIA CÙNG HORSEMASTER' : 'CHÀO MỪNG TRỞ LẠI'}</span>}
            <h2 id="auth-title">{title}</h2>
            <p>
              {isVerify ? 'Nhập mã 6 chữ số đã gửi tới email đăng ký.'
                : isForgot ? 'Dùng mã qua email để đặt mật khẩu mới.'
                  : isChangePassword ? 'Đặt mật khẩu mới để tiếp tục sử dụng tài khoản.'
                : isRegister ? 'Đăng ký tài khoản chủ ngựa để nộp và theo dõi hồ sơ.'
                  : 'Đăng nhập để tiếp tục quản lý và theo dõi hành trình của những chiến mã.'}
            </p>
          </div>

          {(isVerify || isForgot) ? (
            <form className="auth-form" onSubmit={handleCode} aria-busy={isSubmitting}>
              {codeStep !== 3 && <>
                <label className="auth-field"><span>Địa chỉ email</span><input name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} readOnly={isForgot && codeStep > 0} required /></label>
                {(isVerify || codeStep === 1) && <label className="auth-field"><span>Mã 6 chữ số</span><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /></label>}
                {isForgot && codeStep === 2 && <>
                  <label className="auth-field"><span>Mật khẩu mới</span><input name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
                  <label className="auth-field"><span>Nhập lại mật khẩu</span><input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
                </>}
                <button className="auth-submit" type="submit" disabled={isSubmitting}>{isVerify ? 'Xác minh email' : ['Gửi mã', 'Kiểm tra mã', 'Lưu mật khẩu mới'][codeStep]}</button>
                {isVerify && <button type="submit" name="intent" value="resend" formNoValidate className="auth-back-home" disabled={isSubmitting}>Gửi lại mã</button>}
                {isForgot && codeStep > 0 && <button type="button" className="auth-back-home" disabled={isSubmitting} onClick={() => { setCodeStep(0); setAuthCode(''); setError(''); setMessage('') }}>Nhập lại email hoặc gửi mã mới</button>}
              </>}
              {error && <p className="auth-feedback auth-feedback-error" role="alert">{error}</p>}
              {message && <p role="status">{message}</p>}
              <p className="auth-switch"><a href="/login">Quay lại đăng nhập</a></p>
            </form>
          ) : <form className="auth-form" onSubmit={handleSubmit} aria-busy={isSubmitting}>
            {isRegister && (
              <label className="auth-field">
                <span>Họ và tên</span>
                <input name="fullName" autoComplete="name" maxLength={150} required />
              </label>
            )}
            {isChangePassword ? (
              <label className="auth-field">
                <span>Mật khẩu hiện tại</span>
                <input name="currentPassword" type="password" autoComplete="current-password" maxLength={72} required />
              </label>
            ) : (
              <label className="auth-field">
                <span>Địa chỉ email</span>
                <input name="email" type="email" autoComplete="email" placeholder="ten@email.com" maxLength={isRegister ? 150 : 255} required />
              </label>
            )}

            {isRegister && (
              <label className="auth-field">
                <span>Số điện thoại</span>
                <input name="phone" type="tel" autoComplete="tel" required />
              </label>
            )}
            <label className="auth-field">
              <span>{isChangePassword ? 'Mật khẩu mới' : 'Mật khẩu'}</span>
              <span className="auth-password-wrap">
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={setsPassword ? 'new-password' : 'current-password'}
                  minLength={setsPassword ? 8 : undefined}
                  maxLength={72}
                  placeholder={setsPassword ? 'Ít nhất 8 ký tự' : 'Nhập mật khẩu'}
                  required
                />
                <button className="auth-password-toggle" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
                  <EyeIcon visible={showPassword} />
                </button>
              </span>
            </label>

            {setsPassword && (
              <label className="auth-field">
                <span>Nhập lại mật khẩu</span>
                <span className="auth-password-wrap">
                  <input
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    placeholder="Nhập lại mật khẩu"
                    required
                  />
                  <button className="auth-password-toggle" type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}>
                    <EyeIcon visible={showConfirmPassword} />
                  </button>
                </span>
              </label>
            )}

            {error && <p className="auth-feedback auth-feedback-error" role="alert">{error}</p>}

            <button className="auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Đang xử lý…' : title}
              <span aria-hidden="true">→</span>
            </button>
          </form>}

          {isChangePassword && (
            <p className="auth-switch"><button className="auth-back-home" type="button" disabled={isSubmitting} onClick={signOut}>Đăng xuất</button></p>
          )}
          {!isRegister && !isChangePassword && !isVerify && !isForgot && (
            <p className="auth-switch"><a href="/forgot-password">Quên mật khẩu?</a> · <a href="/verify-email">Xác minh email</a></p>
          )}
          {!isChangePassword && !isVerify && !isForgot && (
            <p className="auth-switch">
              {isRegister ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
              <a href={isRegister ? '/login' : '/register'}>{isRegister ? 'Đăng nhập' : 'Đăng ký chủ ngựa'}</a>
            </p>
          )}
        </div>
        <footer className="auth-copyright">
          © {new Date().getFullYear()} HorseMaster. Bảo lưu mọi quyền.
          <p>
            <a href="https://www.flickr.com/photos/50965924@N00/4914170407/">A Handsome Profile — David Paul Ohmer</a>
            {' · '}
            <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>
          </p>
        </footer>
      </section>
    </main>
  )
}
