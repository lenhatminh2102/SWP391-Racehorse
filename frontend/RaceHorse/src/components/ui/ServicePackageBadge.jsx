import { servicePackages } from '../../../client-api/packageFields.js'
import './ServicePackageBadge.css'

export default function ServicePackageBadge({ code, label, full = false, fallback = null }) {
  if (code !== 'BASIC' && code !== 'ADVANCED') return fallback
  const advanced = code === 'ADVANCED'
  const fullLabel = label || servicePackages[code].label

  return <span className="service-package-badge" data-tier={advanced ? 'advanced' : 'basic'} title={fullLabel}>
    {!full && <span aria-hidden="true">{advanced ? 'Adv' : 'Basic'}</span>}
    <span className={full ? undefined : 'service-package-badge-label'}>{fullLabel}</span>
  </span>
}
