import { useState } from 'react'
import { getHorse } from '../../../../api/horseService.js'
import { listMedicalHorses } from '../../../../api/medicalRecordsService.js'
import { VetIcon, VetPagination } from '../../../components/ui/VetControls.jsx'
import { ExamHorse, HorsePhoto, QueryNotice } from '../../../features/medical/MedicalFeedback.jsx'
import MedicalHistory from '../../../features/medical/MedicalHistory.jsx'
import { isSickHorse } from '../../../features/medical/medicalRules.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths, readMedicalId } from '../../../routes/workspaceRoutes.js'

function HorseHistory({ token, horseId, back }) {
  const query = useApiQuery(getHorse, token, { id: horseId })
  const horse = query.data
  return <div className="vet-medical-detail">
    <div className="vet-actions">
      <a className="vet-button" href={back}><VetIcon name="chevronLeft" />Danh sách lịch sử khám</a>
      {horse && isSickHorse(horse) && <a className="vet-button" href={medicalPaths.health + '?horseId=' + horseId}>
        <VetIcon name="calendar" />Khám theo ngày
      </a>}
    </div>
    <QueryNotice query={query} />
    {horse && <>
      <div className="vet-panel vet-medical-stack"><ExamHorse horse={horse} /></div>
      <MedicalHistory token={token} horseId={horseId} showFirstExam
        title={['Phiếu khám cũ', horse.name, horse.code].filter(Boolean).join(' · ')} />
    </>}
  </div>
}

export default function ExamHistoryPage({ token, horseId }) {
  const params = new URLSearchParams(window.location.search)
  const [search, setSearch] = useState(params.get('search') || '')
  const [page, setPage] = useState(Number(readMedicalId(params.get('page')) || 1))
  const roster = useApiQuery(listMedicalHorses, token, { search: search.trim(), page: page - 1 })
  const horses = roster.data?.items ?? []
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
          <h2>Danh sách ngựa</h2>
          {roster.data?.totalItems != null && <span className="vet-badge">{roster.data.totalItems} ngựa</span>}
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
          {roster.data?.totalPages > 1 && <VetPagination page={page} totalPages={roster.data.totalPages}
            onPage={setPage} label="Phân trang danh sách ngựa" />}
        </div>
      </section>
      {horseId && <HorseHistory key={horseId} token={token} horseId={horseId} back={back} />}
    </div>
  </div>
}
