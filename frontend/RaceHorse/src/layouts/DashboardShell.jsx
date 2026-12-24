import { Suspense, useEffect, useId, useRef, useState } from 'react'
import { logout } from '../../client-api/authService.js'
import { useDashboardNavigation } from '../routes/dashboardNavigation.js'
import { getAdmissionRoute, getRaceEntryId } from '../routes/workspaceRoutes.js'
import { PageLoading } from '../hooks/useLoadingIndicator.js'
import horseMasterLogo from '../assets/images/horse-mark.svg'
import { VetIcon } from '../components/ui/VetControls.jsx'
import './DashboardShell.css'

function LogoutButton() {
  const [pending, setPending] = useState(false)

  async function handleLogout() {
    setPending(true)
    await logout().catch(() => {
      // The auth service clears the local session even if the request fails.
    })
  }

  const label = pending ? 'Đang đăng xuất…' : 'Đăng xuất'
  return (
    <button type="button" className="dashboard-logout" onClick={handleLogout}
      disabled={pending} aria-label={label} title={label}>
      <VetIcon name="logout" />
      <span>{label}</span>
    </button>
  )
}

function Brand({ home, mobile = false }) {
  return (
    <a className={`dashboard-brand${mobile ? ' dashboard-brand-mobile' : ''}`} href={home} aria-label="HorseMaster, tổng quan">
      <img src={horseMasterLogo} alt="" width="36" height="36" />
      <span translate="no">HorseMaster</span>
    </a>
  )
}

export default function DashboardShell({ className, role, home, onNavigate, navigation, page, actions, mainId, iconComponent: Icon = VetIcon, children }) {
  const { navigate, screenKey } = useDashboardNavigation()
  const [menuOpen, setMenuOpen] = useState(false)
  const navigationId = useId()
  const current = navigation.flatMap((item) => [item, ...(item.children ?? [])]).find((item) => item.key === page)

  const toggle = useRef(null)
  const nav = useRef(null)
  useEffect(() => {
    if (menuOpen) (nav.current.querySelector('a[aria-current]') || nav.current.querySelector('a'))?.focus()
  }, [menuOpen])

  function followLink(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = event.target.closest('a[href]')
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return
    const url = new URL(link.href)
    if (url.origin !== window.location.origin || url.hash) return
    const sameWorkspace = url.pathname.split('/')[1] === home.split('/')[1]
    if (!sameWorkspace && !getRaceEntryId(url.pathname) && !getAdmissionRoute(url.pathname)) return
    event.preventDefault()
    setMenuOpen(false)
    onNavigate?.()
    navigate(url.pathname + url.search)
  }

  return (
    <div className={`dashboard-shell ${className}`} onClick={followLink} onKeyDown={(event) => {
      if (menuOpen && event.key === 'Escape') { setMenuOpen(false); toggle.current.focus() }
    }}>
      <a className="dashboard-skip" href={`#${mainId}`}>Đến nội dung chính</a>
      <aside className="dashboard-sidebar" data-open={menuOpen}>
        <div className="dashboard-sidebar-inner">
          <Brand home={home} />
          <nav ref={nav} id={navigationId} className="dashboard-navigation" aria-label={`Điều hướng ${role.toLowerCase()}`}>
            {navigation.map(({ key, label, href, icon, group, onClick, children: subItems }) => {
              const activeChild = subItems?.some((item) => item.key === page)
              const expanded = subItems && (key === page || activeChild)
              const link = <a key={key} href={href} onClick={onClick}
                aria-current={key === page ? 'page' : undefined} data-active-child={activeChild || undefined}>
                <Icon name={icon} /><span>{label}</span>
                {subItems && <span className="dashboard-nav-chevron"><VetIcon name={expanded ? 'chevronDown' : 'chevronRight'} /></span>}
              </a>
              if (group) return <div className="dashboard-group" key={key}><p>{group}</p>{link}</div>
              return subItems ? <div className="dashboard-nav-group" key={key}>
                {link}
                {expanded && <div className="dashboard-nav-children" role="group" aria-label={label}>
                  {subItems.map((item) => (
                    <a key={item.key} href={item.href} aria-current={item.key === page ? 'page' : undefined}
                      onClick={item.onClick}>
                      <VetIcon name={item.icon} /><span>{item.label}</span>
                    </a>
                  ))}
                </div>}
              </div> : link
            })}
          </nav>
        </div>
      </aside>
      <header className="dashboard-topbar">
        <div className="dashboard-mobile-brand">
          <button ref={toggle} className="dashboard-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls={navigationId}
            aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'} onClick={() => setMenuOpen((open) => !open)}>
            <span aria-hidden="true" />
          </button>
          <Brand home={home} mobile />
        </div>
        <div className="dashboard-topbar-path"><a href={home}>{role}</a>{(current || page === 'profile') && <><VetIcon name="chevronRight" /><strong>{current?.label || 'Hồ sơ cá nhân'}</strong></>}</div>
        <div className="dashboard-account-actions">
          {actions}
          <LogoutButton />
        </div>
      </header>
      <main className="dashboard-main" id={mainId} tabIndex={-1}>
        <Suspense key={screenKey} fallback={<PageLoading />}>{children}</Suspense>
      </main>
    </div>
  )
}

export function DashboardHeading({ title, description, children, controls, image, featured = false }) {
  return (
    <header className={`dashboard-heading${image ? ' dashboard-heading-with-photo' : ''}`} data-featured={featured || undefined}>
      <div className="dashboard-heading-copy">
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {children && <div className="dashboard-heading-actions">{children}</div>}
      </div>
      {controls && <div className="dashboard-heading-control">{controls}</div>}
      {image && <img src={image} alt="" fetchPriority="high" />}
    </header>
  )
}

export function DashboardMetrics({ label, items }) {
  return (
    <dl className="dashboard-metrics" aria-label={label}>
      {items.map(({ title, value, icon, tone }) => (
        <div className="dashboard-metric" key={title}>
          <dt>{title}</dt>
          <dd>{value ?? '—'}</dd>
          <span className="dashboard-metric-icon" data-tone={tone} aria-hidden="true"><VetIcon name={icon} /></span>
        </div>
      ))}
    </dl>
  )
}
