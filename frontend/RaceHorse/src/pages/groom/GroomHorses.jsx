import DailyHealth from '../../features/medical/DailyHealth.jsx'
import { listReportableHorses } from '../../../client-api/incidentService.js'
import { getHorse } from '../../../client-api/horseService.js'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { QueryNotice } from '../../features/medical/MedicalFeedback.jsx'
import { useResource } from '../../features/operations/resources.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import { getOwnerToday } from '../horse-owner/horseDates.js'
import { groomHorsesPath, groomIncidentReportPath } from '../../routes/workspaceRoutes.js'
import '../veterinarian/MedicalRecords/MedicalWorkspace.css'

function GroomHorsePackage({ token, id }) {
  const detail = useApiQuery(getHorse, token, { id })
  return <ServicePackageBadge code={detail.data?.servicePackage} fallback={<small>
    {detail.loading ? 'Đang tải gói dịch vụ…' : detail.error ? 'Không tải được gói dịch vụ' : 'Chưa có thông tin gói'}
  </small>} />
}

export default function GroomHorses({ token, horseId }) {
  const query = useApiQuery(listReportableHorses, token)
  const coverages = useResource(token, 'groom-coverages/my')
  const today = getOwnerToday()
  const covering = new Set((coverages.data ?? [])
    .filter((coverage) => !coverage.canceled && coverage.startDate <= today && (!coverage.endDate || coverage.endDate >= today))
    .map((coverage) => String(coverage.horseId)))
  const horses = query.error ? [] : query.data ?? []
  const selected = horseId && horses.find((horse) => String(horse.id) === horseId)
  const visible = selected ? [selected] : horses

  return <div className="vet-medical-workspace">
    <DashboardHeading title="Ngựa đang chăm" description="Ngựa bạn phụ trách hôm nay, gồm cả ngựa đang trực thay."
      controls={<a className="vet-button" href="/groom/groom-leaves?tab=covering">Xem lịch trực thay</a>} />
    <DailyHealth token={token} horseId={horseId} />
    <section className="vet-panel" aria-labelledby="groom-horses-heading">
      <header className="vet-panel-header">
        <h2 id="groom-horses-heading">{selected ? 'Ngựa trong thông báo' : 'Danh sách ngựa'}</h2>
        {selected && <a className="vet-button" href={groomHorsesPath}>Xem tất cả</a>}
      </header>
      <div className="vet-medical-stack">
        <QueryNotice query={query} empty={!horses.length && 'Hôm nay bạn chưa được giao chăm ngựa nào.'} />
        {!query.loading && !query.error && horseId && !selected &&
          <p className="vet-message" role="status">Ngựa trong thông báo hiện không còn trong danh sách chăm sóc của bạn.</p>}
        {visible.length > 0 && <ul className="vet-medical-list">
          {visible.map((horse) => <li key={horse.id} className="vet-medical-slot">
            <span className="vet-row-main"><strong>{horse.name}</strong>
              <small>{[horse.code, horse.stallCode && 'Ô chuồng ' + horse.stallCode].filter(Boolean).join(' · ')}</small>
              <GroomHorsePackage token={token} id={horse.id} />
              {covering.has(String(horse.id)) && <span><span className="vet-badge">Đang trực thay</span></span>}
            </span>
            <a className="vet-button" href={groomIncidentReportPath(horse.id)} aria-label={'Báo bác sĩ về ' + horse.name}>
              <VetIcon name="bell" />Báo bác sĩ
            </a>
          </li>)}
        </ul>}
      </div>
    </section>
  </div>
}
