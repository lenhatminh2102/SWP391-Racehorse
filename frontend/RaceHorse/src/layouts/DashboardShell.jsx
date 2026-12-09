import horseMasterLogo from '../assets/images/horsemaster-logo.svg'
import { VetIcon } from '../components/ui/VetControls.jsx'
import './DashboardShell.css'

export default function DashboardShell({ className, role, home, navigation, page, actions, mainId, children }) {
  const current = navigation.flatMap((item) => [item, ...(item.children ?? [])]).find((item) => item.key === page)

  return (
    <div className={`dashboard-shell ${className}`}>
      <a className="dashboard-skip" href={`#${mainId}`}>Đến nội dung chính</a>
      <div className="dashboard-sidebar">
        <div className="dashboard-sidebar-inner">
          <a className="dashboard-brand" href={home} aria-label="HorseMaster, tổng quan">
            <img src={horseMasterLogo} alt="" width="36" height="36" />
            <span translate="no">HorseMaster</span>
          </a>
          <nav className="dashboard-navigation" aria-label={`Điều hướng ${role.toLowerCase()}`}>
            {navigation.map(({ key, label, href, icon, onClick, children: subItems }) => {
              const activeChild = subItems?.some((item) => item.key === page)
              const expanded = subItems && (key === page || activeChild)
              const link = <a key={key} href={href} onClick={onClick} aria-current={key === page ? 'page' : undefined} data-active-child={activeChild || undefined}>
                <VetIcon name={icon} /><span>{label}</span>
                {subItems && <span className="dashboard-nav-chevron"><VetIcon name={expanded ? 'chevronDown' : 'chevronRight'} /></span>}
              </a>
              return subItems ? <div className="dashboard-nav-group" key={key}>
                {link}
                {expanded && <div className="dashboard-nav-children" role="group" aria-label={label}>
                  {subItems.map((item) => (
                    <a key={item.key} href={item.href} aria-current={item.key === page ? 'page' : undefined}>
                      <VetIcon name={item.icon} /><span>{item.label}</span>
                    </a>
                  ))}
                </div>}
              </div> : link
            })}
          </nav>
        </div>
      </div>
      <header className="dashboard-topbar">
        <div className="dashboard-topbar-path"><span>{role}</span>{current && <><VetIcon name="chevronRight" /><strong>{current.label}</strong></>}</div>
        {actions}
      </header>
      <main className="dashboard-main" id={mainId} tabIndex={-1}>{children}</main>
    </div>
  )
}

export function DashboardHeading({ title, description, children, controls, image }) {
  return (
    <header className={`dashboard-heading${image ? ' dashboard-heading-with-photo' : ''}`}>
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
