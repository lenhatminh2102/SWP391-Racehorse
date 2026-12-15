import { listReportableHorses } from '../../../api/incidentService.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { QueryNotice } from '../../features/medical/MedicalFeedback.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import { groomHorsesPath, groomIncidentReportPath } from '../../routes/workspaceRoutes.js'
import '../veterinarian/MedicalRecords/MedicalWorkspace.css'

export default function GroomHorses({ token, horseId }) {
  const query = useApiQuery(listReportableHorses, token)
  const horses = query.error ? [] : query.data ?? []
  const selected = horseId && horses.find((horse) => String(horse.id) === horseId)
  const visible = selected ? [selected] : horses

  return <div className="vet-medical-workspace">
    <DashboardHeading title="Ngựa đang chăm" description="Danh sách ngựa trong các ô chuồng bạn phụ trách." />
    <section className="vet-panel" aria-labelledby="groom-horses-heading">
      <header className="vet-panel-header">
        <h2 id="groom-horses-heading">{selected ? 'Ngựa trong thông báo' : 'Danh sách ngựa'}</h2>
        {selected && <a className="vet-button" href={groomHorsesPath}>Xem tất cả</a>}
      </header>
      <div className="vet-medical-stack">
        <QueryNotice query={query} empty={!horses.length && 'Chưa có ngựa trong các ô chuồng bạn phụ trách.'} />
        {!query.loading && !query.error && horseId && !selected &&
          <p className="vet-message" role="status">Ngựa trong thông báo hiện không còn trong danh sách chăm sóc của bạn.</p>}
        {visible.length > 0 && <ul className="vet-medical-list">
          {visible.map((horse) => <li key={horse.id} className="vet-medical-slot">
            <span className="vet-row-main"><strong>{horse.name}</strong>
              <small>{horse.code} · Ô chuồng {horse.stallCode}</small>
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
