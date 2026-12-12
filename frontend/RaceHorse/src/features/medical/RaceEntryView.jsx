import { useState } from 'react'
import { getRaceEntry, listHorseRaceEntries } from '../../../api/raceEntryService.js'
import { VetPagination } from '../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import { QueryNotice } from './MedicalFeedback.jsx'
import { vnd } from './medicalRules.js'

function Entry({ entry }) {
  return <dl className="vet-medical-entry-facts">
    <div><dt>Ngựa</dt><dd>{entry.horseName} · {entry.horseCode}</dd></div>
    <div><dt>Giải</dt><dd>{entry.raceName} · {entry.raceDate?.replace('T', ' ').slice(0, 16)}</dd></div>
    <div><dt>Trạng thái</dt><dd>{entry.statusName}</dd></div>
    {entry.cancelReason && <div><dt>Lý do hủy</dt><dd>{entry.cancelReason}</dd></div>}
    {entry.entryFee != null && <div><dt>Phí đăng ký</dt><dd>{vnd.format(entry.entryFee)}</dd></div>}
  </dl>
}

export function HorseRaceEntries({ horseId, token }) {
  const [page, setPage] = useState(0)
  const query = useApiQuery(listHorseRaceEntries, token, { id: horseId, page })
  return <section className="vet-panel">
    <header className="vet-panel-header"><h3>Lượt đăng ký đua</h3></header>
    <div className="vet-medical-stack">
      <QueryNotice query={query} empty={!query.data?.items.length && 'Chưa có lượt đăng ký.'} />
      {query.data?.items.map((item) => <details className="vet-medical-entry" key={item.id}>
        <summary>{item.raceName} · {item.statusName}</summary><Entry entry={item} />
      </details>)}
      {query.data?.totalPages > 1 && <VetPagination page={page + 1} totalPages={query.data.totalPages} onPage={(next) => setPage(next - 1)} />}
    </div>
  </section>
}

export default function RaceEntryView({ entryId, token }) {
  const query = useApiQuery(getRaceEntry, token, { id: entryId })
  return <div className="vet-medical-workspace">
    <DashboardHeading title="Chi tiết đăng ký đua" />
    <section className="vet-panel vet-medical-stack">
      <QueryNotice query={query} />
      {query.data && <Entry entry={query.data} />}
    </section>
  </div>
}
