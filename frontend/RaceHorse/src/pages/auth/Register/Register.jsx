import AuthPage from '../AuthPage.jsx'

export default function Register({ onVerificationRequired }) {
  return <AuthPage mode="register" onVerificationRequired={onVerificationRequired} />
}
