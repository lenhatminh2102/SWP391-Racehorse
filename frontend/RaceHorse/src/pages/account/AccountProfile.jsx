import { useState } from 'react'
import horseMasterLogo from '../../assets/images/horse-mark.svg'
import { VetIcon } from '../../components/ui/VetControls.jsx'

const panelClass = 'tw:min-w-0 tw:rounded-2xl tw:border tw:border-solid tw:border-(--hm-line) tw:bg-(--hm-surface) tw:shadow-(--hm-shadow)'
const headingClass = 'tw:m-0 tw:font-(family-name:--hm-font-display) tw:text-xl tw:font-bold tw:tracking-tight'

function ProfileAvatar({ name, url }) {
  const [failedUrl, setFailedUrl] = useState('')
  const parts = name.split(/\s+/)
  const initials = (parts.length > 1 ? parts[0][0] + parts.at(-1)[0] : parts[0][0]).toLocaleUpperCase('vi')

  return (
    <span className="tw:relative tw:grid tw:size-16 tw:shrink-0 tw:place-items-center tw:overflow-hidden tw:rounded-full tw:bg-[#ecd7bf]
      tw:font-(family-name:--hm-font-display) tw:text-2xl tw:font-bold tw:text-(--hm-espresso) tw:sm:size-21 tw:sm:text-3xl" aria-hidden="true">
      {initials}
      {url && url !== failedUrl && <img className="tw:absolute tw:inset-0 tw:block tw:size-full tw:object-cover"
        src={url} alt="" onError={() => setFailedUrl(url)} />}
    </span>
  )
}

function ProfileContactItem({ label, value, icon }) {
  return (
    <div className="tw:relative tw:min-w-0 tw:py-3 tw:ps-13">
      <dt className="tw:text-[.8rem] tw:text-(--hm-muted)">
        <span className="tw:absolute tw:start-0 tw:top-1/2 tw:grid tw:size-10 tw:-translate-y-1/2 tw:place-items-center tw:rounded-xl
          tw:bg-(--hm-tint) tw:text-(--hm-chocolate) tw:[&>svg]:size-[1.15rem]" aria-hidden="true"><VetIcon name={icon} /></span>
        {label}
      </dt>
      <dd className="tw:m-0 tw:font-semibold tw:wrap-anywhere">{value || 'Chưa cập nhật'}</dd>
    </div>
  )
}

export default function AccountProfile({ user, name, role, signingOut, onSignOut, children }) {
  const displayName = name || 'Tài khoản HorseMaster'

  return (
    <div className="tw:grid tw:w-full tw:mx-auto tw:max-w-[74rem] tw:min-w-0 tw:gap-4 tw:text-(--hm-ink) tw:sm:gap-5">
      <section className="tw:relative tw:isolate tw:grid tw:min-w-0 tw:gap-5 tw:overflow-hidden tw:rounded-2xl tw:bg-(--hm-chocolate)
        tw:px-[clamp(1.15rem,3.25vw,2.4rem)] tw:py-[clamp(1.35rem,3.2vw,2.35rem)] tw:text-[#fff9f2]"
        aria-labelledby="account-profile-title">
        <img className="tw:pointer-events-none tw:absolute tw:-z-10 tw:right-7 tw:top-[-2rem] tw:rotate-[-10deg] tw:hidden tw:size-60 tw:opacity-[.12] tw:sm:block"
          src={horseMasterLogo} width="288" height="288" alt="" aria-hidden="true" />
        <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
          <h1 id="account-profile-title" className="tw:m-0 tw:font-(family-name:--hm-font-display) tw:text-[clamp(1.85rem,3.4vw,2.65rem)]
          tw:font-bold tw:tracking-tight">Hồ sơ cá nhân</h1>
          {user?.role === 'HORSE_OWNER' && <a className="profile-password-link" href="#security-title">
            <VetIcon name="lock" />Đổi mật khẩu
          </a>}
        </div>
        <div className="tw:flex tw:min-w-0 tw:items-center tw:gap-3.5 tw:border-t tw:border-white/20 tw:pt-5 tw:sm:gap-5">
          <ProfileAvatar name={displayName} url={user?.avatarUrl} />
          <div className="tw:grid tw:min-w-0 tw:justify-items-start tw:gap-2">
            <h2 className="tw:m-0 tw:font-(family-name:--hm-font-display) tw:text-[clamp(1.2rem,2.5vw,1.7rem)]
              tw:font-bold tw:wrap-anywhere">{displayName}</h2>
            <span className="tw:max-w-full tw:rounded-full tw:border tw:border-solid tw:border-[#b78664]/55 tw:bg-[#553727]/80
              tw:px-3 tw:py-1 tw:text-xs tw:font-semibold tw:text-[#ffe3c9] tw:wrap-anywhere">{role}</span>
          </div>
        </div>
      </section>

      <div className={`tw:grid tw:min-w-0 tw:items-start tw:gap-4 tw:sm:gap-5 ${children ? 'tw:lg:grid-cols-[minmax(0,1fr)_minmax(17rem,32%)]' : ''}`}>
        {children}
        <div className={`tw:grid tw:min-w-0 tw:items-start tw:gap-4 tw:sm:gap-5 ${children ? '' : 'tw:md:grid-cols-[minmax(0,1.6fr)_minmax(13rem,1fr)]'}`}>
          <section className={`${panelClass} tw:p-4 tw:sm:p-5`} aria-labelledby="account-contact-title">
            <h2 id="account-contact-title" className={headingClass}>{user?.role === 'GROOM' ? 'Thông tin tài khoản' : 'Thông tin liên hệ'}</h2>
            <dl className="tw:mx-0 tw:mt-2 tw:mb-0 tw:divide-y tw:divide-(--hm-line)">
              <ProfileContactItem label="Email" value={user?.email} icon="mail" />
              <ProfileContactItem label="Số điện thoại" value={user?.phone} icon="phone" />
              {user?.role === 'GROOM' && <ProfileContactItem label="Mã tài khoản" value={user.id} icon="clipboard" />}
            </dl>
          </section>
          <section className={`${panelClass} tw:grid tw:justify-items-start tw:gap-4 tw:p-4 tw:sm:p-5`} aria-labelledby="account-session-title">
            <h2 id="account-session-title" className={headingClass}>Phiên đăng nhập</h2>
            <button className="tw:inline-flex tw:min-h-11 tw:w-full tw:cursor-pointer tw:items-center tw:justify-center
              tw:rounded-xl tw:border tw:border-solid tw:border-[#dec9b8] tw:bg-transparent tw:px-4 tw:py-2
              tw:transition-colors tw:hover:bg-[#f8ece4] tw:active:bg-[#eedccf] tw:disabled:cursor-wait tw:disabled:opacity-60 tw:sm:w-auto"
              type="button" onClick={onSignOut} disabled={signingOut}>
              <span className="tw:inline-flex tw:items-center tw:gap-2 tw:font-semibold tw:text-[#7c3e30] tw:[&>svg]:size-5">
                <VetIcon name="logout" />{signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
              </span>
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
