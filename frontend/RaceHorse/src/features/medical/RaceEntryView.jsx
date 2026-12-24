import { useState } from 'react'
import { getRaceEntry, listHorseRaceEntries } from '../../../client-api/raceEntryService.js'
import { VetIcon, VetPagination } from '../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import { QueryNotice } from './MedicalFeedback.jsx'
import { medicalDate, vnd } from './medicalRules.js'

function Entry({ entry }) {
  return <dl className="vet-medical-entry-facts">
    <div><dt>Ngựa</dt><dd>{entry.horseName} · {entry.horseCode}</dd></div>
    <div><dt>Ngày đua</dt><dd>{medicalDate(entry.raceDate) || 'Chưa có lịch'}</dd></div>
    <div><dt>Trạng thái</dt><dd><span className="vet-badge" data-tone={entry.cancelReason ? 'injured' : 'neutral'}>{entry.statusName}</span></dd></div>
    {entry.entryFee != null && <div><dt>Phí đăng ký</dt><dd>{vnd.format(entry.entryFee)}</dd></div>}
    {entry.cancelReason && <div className="tw:col-span-full vet-message vet-error"><dt>Lý do hủy</dt><dd>{entry.cancelReason}</dd></div>}
  </dl>
}

export function HorseRaceEntries({ horseId, token }) {
  const [page, setPage] = useState(0)
  const query = useApiQuery(listHorseRaceEntries, token, { id: horseId, page })
  return <section className="vet-panel">
    <header className="vet-panel-header"><h3><VetIcon name="horse" />Lượt đăng ký đua</h3></header>
    <div className="vet-medical-stack">
      <QueryNotice query={query} empty={!query.data?.items.length && 'Chưa có lượt đăng ký.'} />
      {query.data?.items.map((item) => <details className="vet-medical-entry" key={item.id}>
        <summary>
          <span className="vet-row-symbol"><VetIcon name="calendar" /></span>
          <span className="vet-row-main"><strong>{item.raceName}</strong><small>{item.statusName}</small></span>
          <VetIcon name="chevronDown" />
        </summary>
        <Entry entry={item} />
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
      {query.data && <>
        <header className="vet-race-heading">
          <span className="vet-row-symbol"><VetIcon name="horse" /></span>
          <div className="tw:min-w-0"><h2>{query.data.raceName}</h2><small className="vet-medical-muted">Lượt đăng ký #{entryId}</small></div>
        </header>
        <Entry entry={query.data} />
      </>}
    </section>
  </div>
}
