import horseMark from '../../assets/images/horse-mark.svg'
import { useState } from 'react'
import { login, logout, registerOwner, requestAuthCode } from '../../../client-api/authService.js'
import { changePassword } from '../../../client-api/accountSessionService.js'
import loginPhoto from '../../assets/images/pexels-1996337.jpg'
import registerPhoto from '../../assets/images/pexels-1996332.jpg'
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
      <img className="auth-brand-mark" src={horseMark} alt="" />
      <span>HorseMaster</span>
    </a>
  )
}

export default function AuthPage({ mode, onVerificationRequired, consumeRegistration }) {
  const isChangePassword = mode === 'change-password'
  const isRegister = mode === 'register'
  const isVerify = mode === 'verify-email'
  const isForgot = mode === 'forgot-password'
  const recovery = isChangePassword || isForgot || isVerify
  const [codeStep, setCodeStep] = useState(0)
  const [authCode, setAuthCode] = useState('')
  const [email, setEmail] = useState(() => sessionStorage.getItem('racehorse.pendingEmail') || '')
  const [message, setMessage] = useState('')
  const setsPassword = isChangePassword || isRegister
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [needsVerify, setNeedsVerify] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const title = isVerify ? 'Xác minh email' : isForgot ? 'Đặt lại mật khẩu' : isChangePassword ? 'Đổi mật khẩu' : isRegister ? 'Tạo tài khoản' : 'Đăng nhập'

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNeedsVerify(false)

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
          onVerificationRequired({ email: registration.email, password: data.password })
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
      const text = submitError instanceof Error ? submitError.message : 'Thao tác thất bại. Vui lòng thử lại.'
      if (mode === 'login' && /chưa được xác minh/i.test(text) && data.email) {
        sessionStorage.setItem('racehorse.pendingEmail', data.email.trim().toLowerCase())
        setNeedsVerify(true)
      }
      setError(text)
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
        setCodeStep(3)
        const credentials = consumeRegistration?.()
        if (credentials?.email === address) {
          try {
            const user = await login(credentials)
            window.location.replace(getLoginDestination(user.role) || '/')
          } catch {
            setMessage('Email đã được xác minh. Vui lòng đăng nhập để tiếp tục.')
          }
        } else {
          setMessage(result.message)
        }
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
        await requestAuthCode('reset-password', { email: address, code: authCode, newPassword, confirmPassword })
        setAuthCode('')
        setCodeStep(3)
        try {
          const user = await login({ email: address, password: newPassword })
          window.location.replace(user.mustChangePassword ? '/change-password' : getLoginDestination(user.role) || '/')
        } catch {
          setMessage('Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới để tiếp tục.')
        }
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className={recovery ? "auth-page auth-recovery" : "auth-page"}>
      <aside className="auth-story" aria-label="HorseMaster">
        <img className="auth-story-image" src={isRegister ? registerPhoto : loginPhoto} alt="" fetchPriority="high" />
        <div className="auth-story-content">
          <BrandMark />
          {!recovery && <p className="auth-story-copy">{isRegister ? 'Gia nhập' : 'Chào bạn'}<br /><em>{isRegister ? 'câu lạc bộ.' : 'trở lại.'}</em></p>}
        </div>
      </aside>

      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-panel-inner">
          {!isChangePassword && <a className="auth-back-home auth-back-home-top" href="/"><span aria-hidden="true">←</span> Trang chủ</a>}
          <div className="auth-heading" data-enter>
            {isForgot && codeStep < 3 && <ol className="recovery-steps" aria-label="Các bước đặt lại mật khẩu">
              {['Email', 'Mã xác nhận', 'Mật khẩu'].map((step, i) => <li key={step} aria-current={i === codeStep ? 'step' : undefined}>{step}</li>)}
            </ol>}
            <h1 id="auth-title">{title}</h1>
            <p>
              {isVerify ? 'Nhập mã 6 chữ số trong thư gửi đến địa chỉ đăng ký.'
                : isForgot ? 'Dùng mã qua email để đặt mật khẩu mới.'
                  : isChangePassword ? 'Đặt mật khẩu mới để tiếp tục sử dụng tài khoản.'
                    : isRegister ? 'Tạo tài khoản chủ ngựa để nộp hồ sơ nhập chuồng và theo dõi ngựa của bạn.'
                      : 'Dùng email đã đăng ký với HorseMaster.'}
            </p>
          </div>

          {(isVerify || isForgot) ? (
            <form className="auth-form" onSubmit={handleCode} aria-busy={isSubmitting}>
              {codeStep !== 3 && <>
                <label className="auth-field"><span>Địa chỉ email</span><input name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} readOnly={isForgot && codeStep > 0} required /></label>
                {(isVerify || codeStep === 1) && <label className="auth-field"><span>Mã 6 chữ số</span><input className="auth-code-input" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /></label>}
                {isForgot && codeStep === 2 && <>
                  <label className="auth-field"><span>Mật khẩu mới</span><input name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
                  <label className="auth-field"><span>Nhập lại mật khẩu</span><input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
                </>}
                <button className="auth-submit" type="submit" disabled={isSubmitting}>{isVerify ? 'Xác minh email' : ['Gửi mã', 'Kiểm tra mã', 'Lưu mật khẩu mới'][codeStep]}</button>
                {isVerify && <button type="submit" name="intent" value="resend" formNoValidate className="auth-form-link" disabled={isSubmitting}>Gửi lại mã</button>}
                {isForgot && codeStep > 0 && <button type="button" className="auth-form-link" disabled={isSubmitting} onClick={() => { setCodeStep(0); setAuthCode(''); setError(''); setMessage('') }}>Nhập lại email hoặc gửi mã mới</button>}
              </>}
              {error && <p className="auth-feedback auth-feedback-error" role="alert">{error}</p>}
              {message && <p className="auth-feedback auth-feedback-status" role="status">{message}</p>}
              <p className="auth-switch"><a href="/login">Quay lại đăng nhập</a></p>
            </form>
          ) : <form className={isRegister ? 'auth-form auth-form-register' : 'auth-form'} onSubmit={handleSubmit} aria-busy={isSubmitting}>
            {isRegister && (
              <label className="auth-field">
                <span>Họ và tên</span>
                <input name="fullName" placeholder="Họ và tên của bạn" autoComplete="name" maxLength={150} required />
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
                <input name="phone" type="tel" placeholder="Số điện thoại liên hệ" autoComplete="tel" required />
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

            {error && <p className="auth-feedback auth-feedback-error" role="alert">{error}
              {needsVerify && <> <a href="/verify-email">Nhập mã xác minh hoặc gửi lại mã</a></>}</p>}

            <button className="auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Đang xử lý…' : title}
              <span aria-hidden="true">→</span>
            </button>
          </form>}

          {isChangePassword && (
            <p className="auth-switch"><button className="auth-form-link" type="button" disabled={isSubmitting} onClick={signOut}>Đăng xuất</button></p>
          )}
          {!isRegister && !isChangePassword && !isVerify && !isForgot && (
            <nav className="auth-help-links" aria-label="Hỗ trợ tài khoản"><a href="/forgot-password">Quên mật khẩu?</a></nav>
          )}
          {!isChangePassword && !isVerify && !isForgot && (
            <p className="auth-switch">
              {isRegister ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
              <a href={isRegister ? '/login' : '/register'}>{isRegister ? 'Đăng nhập' : 'Đăng ký chủ ngựa'}</a>
            </p>
          )}
        </div>
        <footer className="auth-copyright">© {new Date().getFullYear()} HorseMaster</footer>
      </section>
    </main>
  )
}
