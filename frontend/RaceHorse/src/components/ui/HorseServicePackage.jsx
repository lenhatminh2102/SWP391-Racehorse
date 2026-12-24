import { getHorse } from '../../../client-api/horseService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import ServicePackageBadge from './ServicePackageBadge.jsx'

export default function HorseServicePackage({ token, horseId, full = false }) {
  const profile = useApiQuery(getHorse, token, { id: horseId, enabled: Boolean(token && horseId) })
  if (!token || !horseId) return null

  return <ServicePackageBadge full={full} code={profile.data?.servicePackage} fallback={<small role="status">
    {profile.loading ? 'Đang tải gói dịch vụ…' : profile.error ? 'Không tải được gói dịch vụ' : 'Chưa rõ gói'}
  </small>} />
}
