import { useState } from 'react'
import { loadAssignedHorses, searchHorses } from '../../../features/medical/assignedHorses.js'
import { getHorse } from '../../../../client-api/horseService.js'
import { VetIcon, VetPagination } from '../../../components/ui/VetControls.jsx'
import { ExamHorse, HorsePhoto, QueryNotice } from '../../../features/medical/MedicalFeedback.jsx'
import MedicalHistory from '../../../features/medical/MedicalHistory.jsx'
import { isAssignedVet, isSickHorse } from '../../../features/medical/medicalRules.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths, readMedicalId } from '../../../routes/workspaceRoutes.js'

function HorseHistory({ vetId, token, horseId, back }) {
  const query = useApiQuery(getHorse, token, { id: horseId })
  const horse = isAssignedVet(query.data, vetId) ? query.data : null
  return <div className="vet-medical-detail">
    <div className="vet-actions">
      <a className="vet-button" href={back}><VetIcon name="chevronLeft" />Danh sách lịch sử khám</a>
      {horse && (isSickHorse(horse) || horse.trainingLocked) && <a className="vet-button" href={medicalPaths.health + '?horseId=' + horseId}>
        <VetIcon name="calendar" />Khám theo ngày
      </a>}
    </div>
    <QueryNotice query={query} empty={query.data && !horse && "Ngựa này không thuộc danh sách bạn phụ trách."} />
    {horse && <>
      <div className="vet-panel vet-medical-stack"><ExamHorse horse={horse} /></div>
      <MedicalHistory token={token} horseId={horseId} showFirstExam
        title={['Phiếu khám cũ', horse.name, horse.code].filter(Boolean).join(' · ')} />
    </>}
  </div>
}

export default function ExamHistoryPage({ vetId, token, horseId }) {
  const params = new URLSearchParams(window.location.search)
  const [search, setSearch] = useState(params.get('search') || '')
  const [requestedPage, setPage] = useState(Number(readMedicalId(params.get('page')) || 1))
  const roster = useApiQuery(loadAssignedHorses, token, { id: vetId, enabled: vetId != null })
  const matches = searchHorses(roster.data ?? [], search)
  const totalPages = Math.ceil(matches.length / 10)
  const page = Math.min(requestedPage, Math.max(1, totalPages))
  const horses = matches.slice((page - 1) * 10, page * 10)
  const filters = new URLSearchParams({ view: 'history' })
  if (search.trim()) filters.set('search', search.trim())
  if (page > 1) filters.set('page', page)
  const back = medicalPaths.health + '?' + filters

  return <div className="vet-medical-workspace">
    <DashboardHeading title="Lịch sử khám" description="Chọn một ngựa để xem phiếu đầu tiên và các lần khám sau."
      controls={<a className="vet-button" href={medicalPaths.health}>Về danh sách ngựa đang bệnh</a>} />
    <div className="vet-medical-columns" data-detail={Boolean(horseId)}>
      <section className="vet-panel">
        <header className="vet-panel-header">
          <h2>Ngựa bạn phụ trách</h2>
          {roster.data && <span className="vet-badge">{matches.length} ngựa</span>}
        </header>
        <div className="vet-medical-stack">
          <label className="vet-field">Tìm ngựa
            <input type="search" placeholder="Tên hoặc mã ngựa" value={search}
              onChange={event => { setSearch(event.target.value); setPage(1) }} />
          </label>
          <QueryNotice query={roster} empty={!horses.length && 'Không tìm thấy ngựa.'} />
          <ul className="vet-medical-list">{horses.map(horse => (
            <li key={horse.id}>
              <a className="vet-medical-row" href={back + '&horseId=' + horse.id}
                aria-current={String(horse.id) === horseId ? 'page' : undefined}>
                <HorsePhoto horse={horse} />
                <span className="vet-row-main">
                  <strong>{horse.name}</strong>
                  <small>{[horse.code || 'ID ' + horse.id, horse.stallCode, horse.stableAreaName].filter(Boolean).join(' · ')}</small>
                </span>
                <VetIcon name="chevronRight" />
              </a>
            </li>
          ))}</ul>
          {totalPages > 1 && <VetPagination page={page} totalPages={totalPages}
            onPage={setPage} label="Phân trang danh sách ngựa" />}
        </div>
      </section>
      {horseId && <HorseHistory vetId={vetId} key={horseId} token={token} horseId={horseId} back={back} />}
    </div>
  </div>
}
