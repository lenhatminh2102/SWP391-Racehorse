import { useState } from 'react'
import { changePassword } from '../../../client-api/accountSessionService.js'
import { passwordErrors } from './passwordRules.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'

function PasswordField({ name, label, error }) {
  const [visible, setVisible] = useState(false)
  return <div className="auth-field">
    <label htmlFor={name}>{label}</label>
    <span className="auth-password-wrap">
      <input id={name} name={name} type={visible ? 'text' : 'password'} required
        autoComplete={name === 'currentPassword' ? 'current-password' : 'new-password'}
        aria-invalid={!!error} aria-describedby={error ? name + '-error' : undefined} />
      <button type="button" className="auth-password-toggle" aria-label={(visible ? 'Ẩn ' : 'Hiện ') + label.toLowerCase()}
        onClick={() => setVisible(!visible)}>{visible ? 'Ẩn' : 'Hiện'}</button>
    </span>
    {error && <span id={name + '-error'} className="tw:text-[#923629]">{error}</span>}
  </div>
}

export default function PasswordForm({ onChanged }) {
  const [reset, setReset] = useState(0)
  const [status, setStatus] = useState({})
  async function save(event) {
    event.preventDefault()
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form))
    const errors = passwordErrors(data)
    const first = Object.keys(errors)[0]
    if (first) {
      setStatus({ errors })
      form.elements.namedItem(first).focus()
      return
    }
    setStatus({ busy: true })
    try {
      const user = await changePassword(data)
      setReset(value => value + 1)
      onChanged(user)
      setStatus({ done: true })
    } catch (error) {
      setStatus({ error: error.message, errors: error.fields })
    }
  }

  return <section className="profile-security" aria-labelledby="security-title">
    <h2 id="security-title" tabIndex={-1}><VetIcon name="lock" />Đổi mật khẩu</h2>
    <p className="tw:text-sm tw:text-(--hm-muted)">Dùng ít nhất 8 ký tự và tối đa 72 byte UTF-8.</p>
    <form noValidate onSubmit={save} aria-busy={!!status.busy} onInput={() => { if (status.done || status.error || status.errors) setStatus({}) }}>
      <fieldset key={reset} disabled={status.busy}>
        <PasswordField name="currentPassword" label="Mật khẩu hiện tại" error={status.errors?.currentPassword} />
        <PasswordField name="newPassword" label="Mật khẩu mới" error={status.errors?.newPassword} />
        <PasswordField name="confirmPassword" label="Xác nhận mật khẩu mới" error={status.errors?.confirmPassword} />
        {status.error && <p role="alert" className="auth-feedback auth-feedback-error">{status.error}</p>}
        {status.done && <p role="status" className="auth-feedback auth-feedback-status">Đã đổi mật khẩu.</p>}
        <button className="owner-primary-button" type="submit">{status.busy ? 'Đang lưu…' : 'Đổi mật khẩu'}</button>
      </fieldset>
    </form>
  </section>
}
