import { useState } from 'react'
import ServicePackageBadge from '../../../components/ui/ServicePackageBadge.jsx'
import { getHorse, horseHealthStatuses } from '../../../../api/horseService.js'
import { getMonitoringPlan, listMedicalHorses, listTreatmentQueue } from '../../../../api/medicalRecordsService.js'
import { VetIcon, VetPagination } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths } from '../../../routes/workspaceRoutes.js'
import ClinicalExamForm from '../../../features/medical/ClinicalExamForm.jsx'
import MonitoringPanel from '../../../features/medical/MonitoringPanel.jsx'
import ExamHistoryPage from './ExamHistoryPage.jsx'
import { medicalDate, sickStatuses } from '../../../features/medical/medicalRules.js'
import { slotTiming } from '../../../features/medical/monitoring.js'

import { HorsePhoto, QueryNotice } from '../../../features/medical/MedicalFeedback.jsx'
import './MedicalWorkspace.css'

const healthTones = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'injured', QUARANTINE: 'injured' }

function HealthBadge({ status }) {
  return <span className="vet-badge" data-tone={healthTones[status] || 'neutral'}>{horseHealthStatuses[status] || 'Chưa đánh giá'}</span>
}

function HorseRows({ horses }) {
  return <ul className="vet-medical-list">{horses.map((horse) => (
    <li key={horse.id} className="vet-patient-row">
      <a className="vet-exam-photo" href={medicalPaths.health + '?horseId=' + horse.id + '&view=exam'}
        aria-label={`Tái khám ${horse.name} · ${horse.code}`}>
        <HorsePhoto horse={horse} />
        Tái khám
      </a>
      <a className="vet-medical-row" href={medicalPaths.health + '?horseId=' + horse.id}>
        <span className="vet-row-main">
          <strong>{horse.name}</strong>
          <small>{[horse.code, horse.stallCode, horse.stableAreaName].filter(Boolean).join(' · ')}</small>
          <ServicePackageBadge code={horse.servicePackage} fallback={<small>Chưa có thông tin gói</small>} />
        </span>
        <span className="vet-status-group">
          <HealthBadge status={horse.healthStatus} />
          {horse.trainingLocked && <span className="vet-badge" data-tone="injured"><VetIcon name="lock" />Đang khóa tập</span>}
        </span>
        <VetIcon name="chevronRight" />
      </a>
      <a className="vet-button" href={medicalPaths.health + '?horseId=' + horse.id + '&view=history'}
        aria-label={`Phiếu khám cũ của ${horse.name} · ${horse.code}`}><VetIcon name="clipboard" />Phiếu khám cũ</a>
    </li>
  ))}</ul>
}

async function loadSickHorses({ token, signal }) {
  const batches = await Promise.all(sickStatuses.map(async id => {
    const horses = []
    let pages = 1
    for (let page = 0; page < pages; page++) {
      const data = await listMedicalHorses({ token, signal, id, page, size: 100 })
      horses.push(...data.items.filter(horse => horse.healthStatus === id))
      pages = data.totalPages
    }
    return horses
  }))
  return batches.flat()
}

export default function MedicalWorkspace({ token, horseId }) {
  const view = new URLSearchParams(window.location.search).get('view')
  if (view === 'history') return <ExamHistoryPage token={token} horseId={horseId} />
  return horseId ? <MonitoringPage key={horseId + ':' + view} token={token} horseId={horseId} view={view} /> : <SickHorses token={token} />
}

function MonitoringPage({ token, horseId, view }) {
  const query = useApiQuery(getHorse, token, { id: horseId, keepPreviousData: true })
  const plan = useApiQuery(getMonitoringPlan, token, { id: horseId, keepPreviousData: true })
  const queue = useApiQuery(listTreatmentQueue, token, { keepPreviousData: true })
  const [exam, setExam] = useState(view === 'exam')
  const [revision, setRevision] = useState(0)
  const [message, setMessage] = useState('')
  const horse = query.data
  const appointment = plan.data?.followUpDate
  const appointmentTiming = appointment && slotTiming(appointment, plan.data.shiftType)
  const canExamine = horse?.lifeStatus === 'ACTIVE' && String(horse.id) === String(horseId)
    && plan.data && appointmentTiming !== 'future' && !['CLOSED', 'WAITING_UNLOCK'].includes(plan.data.status)
    && queue.data?.some(item => String(item.id) === String(horseId))
  function closeExam() {
    setExam(false)
    if (view === 'exam') window.history.replaceState(window.history.state, '', medicalPaths.health + '?horseId=' + horseId)
  }
  function refresh() {
    query.reload()
    plan.reload()
    queue.reload()
    setRevision(value => value + 1)
  }
  return <div className="vet-medical-workspace">
    <DashboardHeading title="Theo dõi điều trị" description={horse && [horse.name, horse.code, horse.stallCode].filter(Boolean).join(' · ')}
      controls={<a className="vet-button" href={medicalPaths.health}>Về danh sách ngựa đang bệnh</a>} />
    <QueryNotice query={query} />
    <QueryNotice query={queue} />
    {message && <p role="status" className="vet-message">{message}</p>}
    {horse && <>
      {appointmentTiming === 'future' && <p className="vet-message" role="status">
        Chưa đến ca tái khám ngày {medicalDate(appointment)}. Bạn có thể xem lịch và phiếu cũ.
      </p>}
      {exam && !canExamine && appointmentTiming !== 'future' && !plan.loading && !queue.loading && !plan.error && !queue.error &&
        <p className="vet-message vet-warning" role="status">{horse.name} hiện không có đợt điều trị đang mở để ghi tái khám.</p>}
      <div className="vet-actions">
        <a className="vet-button" href={medicalPaths.health + '?horseId=' + horseId + '&view=history'}>
          <VetIcon name="clipboard" />Lịch sử phiếu khám
        </a>
      </div>
      <MonitoringPanel key={revision} token={token} horse={horse} plan={plan} onCheck={queue.reload}
        onExam={canExamine ? () => setExam(true) : null} />
    </>}
    {canExamine && exam && <ClinicalExamForm key={horseId} token={token} horse={horse}
      overdueDate={appointmentTiming === 'past' ? appointment : null} onClose={closeExam} onRefresh={refresh}
      onSaved={record => {
        closeExam()
        setMessage(record.recovered ? 'Đã ghi nhận hồi phục.' : 'Đã lưu kết quả tái khám.')
        refresh()
      }} />}
  </div>
}

function SickHorses({ token }) {
  const [search, setSearch] = useState('')
  const [health, setHealth] = useState('')
  const [page, setPage] = useState(0)
  const roster = useApiQuery(loadSickHorses, token)
  const term = search.trim().toLocaleLowerCase('vi')
  const horses = (roster.data ?? []).filter(horse => (!health || horse.healthStatus === health)
    && [horse.name, horse.code].some(value => value?.toLocaleLowerCase('vi').includes(term)))
  const totalPages = Math.ceil(horses.length / 10)
  const currentPage = Math.min(page, Math.max(0, totalPages - 1))

  return (
    <div className="vet-medical-workspace">
      <DashboardHeading title="Khám và điều trị" description="Nhấn vào ảnh ngựa để ghi phiếu tái khám hoặc chọn tên ngựa để theo dõi theo ngày."
        controls={<a className="vet-button" href={medicalPaths.health + '?view=history'}><VetIcon name="clipboard" />Lịch sử khám</a>} />
      <section className="vet-panel">
        <header className="vet-panel-header">
          <h2>Danh sách ngựa đang bệnh</h2>
          {roster.data && <span className="vet-badge">{horses.length} ngựa</span>}
        </header>
        <div className="vet-medical-stack">
          <div className="vet-medical-fields">
            <label className="vet-field">Tìm ngựa<input type="search" placeholder="Tên hoặc mã ngựa" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} /></label>
            <label className="vet-field">Sức khỏe<select value={health} onChange={(event) => { setHealth(event.target.value); setPage(0) }}>
              <option value="">Tất cả tình trạng bệnh</option>{sickStatuses.map(value => <option key={value} value={value}>{horseHealthStatuses[value]}</option>)}
            </select></label>
          </div>
          <QueryNotice query={roster} empty={!horses.length && 'Không tìm thấy ngựa.'} />
          <HorseRows horses={horses.slice(currentPage * 10, currentPage * 10 + 10)} />
          {totalPages > 1 && <VetPagination page={currentPage + 1} totalPages={totalPages} onPage={(next) => setPage(next - 1)} />}
        </div>
      </section>
    </div>
  )
}
