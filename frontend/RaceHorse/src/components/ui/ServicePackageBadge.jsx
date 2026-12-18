import { servicePackages } from '../../../api/packageFields.js'
import './ServicePackageBadge.css'

export default function ServicePackageBadge({ code, label, fallback = null }) {
  if (code !== 'BASIC' && code !== 'ADVANCED') return fallback
  const advanced = code === 'ADVANCED'
  const fullLabel = label || servicePackages[code].label

  return <span className="service-package-badge" data-tier={advanced ? 'advanced' : 'basic'} title={fullLabel}>
    <span aria-hidden="true">{advanced ? 'Adv' : 'Basic'}</span>
    <span className="service-package-badge-label">{fullLabel}</span>
  </span>
}
