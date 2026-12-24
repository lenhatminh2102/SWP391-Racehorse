import { useState } from 'react'
import { searchHorses } from '../../../features/medical/assignedHorses.js'
import ServicePackageBadge from '../../../components/ui/ServicePackageBadge.jsx'
import { getHorse, horseHealthStatuses } from '../../../../client-api/horseService.js'
import { getMonitoringPlan, listTreatmentQueue } from '../../../../client-api/medicalRecordsService.js'
import { VetIcon, VetPagination } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths } from '../../../routes/workspaceRoutes.js'
import ClinicalExamForm from '../../../features/medical/ClinicalExamForm.jsx'
import { ExamFacts } from '../../../features/medical/MedicalHistory.jsx'
import MonitoringPanel from '../../../features/medical/MonitoringPanel.jsx'
import ExamHistoryPage from './ExamHistoryPage.jsx'
import { LockDetails } from '../TrainingLocks/TrainingLockWorkspace.jsx'
import { isAssignedVet, medicalDate } from '../../../features/medical/medicalRules.js'
import { appointmentTiming as getAppointmentTiming } from '../../../features/medical/monitoring.js'
import { useDailyExam } from '../../../features/medical/useDailyExam.js'

import { HorsePhoto, QueryNotice } from '../../../features/medical/MedicalFeedback.jsx'
import './MedicalWorkspace.css'

const healthTones = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'injured', QUARANTINE: 'injured' }

function HealthBadge({ status }) {
  return <span className="vet-badge" data-tone={healthTones[status] || 'neutral'}>{horseHealthStatuses[status] || 'Chưa đánh giá'}</span>
}

function TreatmentRow({ patient, token, vetId }) {
  // The queue is scoped by the server but does not include photos or the assigned vet.
  const profile = useApiQuery(getHorse, token, { id: patient.id })
  const assigned = isAssignedVet(profile.data, vetId)
  const daily = useDailyExam(token, patient.id, assigned)
  const horse = profile.data ?? patient
  const canStart = assigned && horse.lifeStatus === 'ACTIVE' && daily.data && !daily.data.entry
  const label = canStart ? 'Tái khám' : daily.data?.entry ? 'Xem phiếu' : 'Xem hồ sơ'
  return (
    <li className="vet-patient-row">
      <a className="vet-exam-photo" href={medicalPaths.health + '?horseId=' + horse.id + (canStart ? '&view=exam' : '')}
        aria-label={`${label} ${horse.name} · ${horse.code}`}>
        <HorsePhoto horse={horse} />
        {label}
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
  )
}

export default function MedicalWorkspace({ user, token, horseId }) {
  const vetId = user.id
  const view = new URLSearchParams(window.location.search).get('view')
  if (view === 'history') return <ExamHistoryPage key={vetId} vetId={vetId} token={token} horseId={horseId} />
  return horseId ? <MonitoringPage vetId={vetId} key={vetId + ":" + horseId + ':' + view} token={token} horseId={horseId} view={view} /> : <SickHorses key={vetId} vetId={vetId} token={token} />
}

function MonitoringPage({ vetId, token, horseId, view }) {
  const query = useApiQuery(getHorse, token, { id: horseId, keepPreviousData: true })
  const assigned = isAssignedVet(query.data, vetId)
  const daily = useDailyExam(token, horseId, assigned)
  const todayExam = daily.data?.entry
  const plan = useApiQuery(getMonitoringPlan, token, { enabled: assigned, id: horseId, keepPreviousData: true })
  const queue = useApiQuery(listTreatmentQueue, token, { enabled: assigned, keepPreviousData: true })
  const [exam, setExam] = useState(view === 'exam')
  const [reviewLock, setReviewLock] = useState(false)
  const [revision, setRevision] = useState(0)
  const [message, setMessage] = useState('')
  const horse = assigned ? query.data : null
  const showLock = reviewLock && horse?.trainingLocked === true
  const appointment = plan.data?.followUpDate
  const appointmentTiming = appointment && getAppointmentTiming(appointment, plan.data.shiftType)
  const canExamine = horse?.lifeStatus === 'ACTIVE' && String(horse.id) === String(horseId)
    && daily.data && !todayExam && (exam || !daily.loading)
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
    daily.reload()
    setRevision(value => value + 1)
  }
  return <div className="vet-medical-workspace">
    <DashboardHeading title="Theo dõi điều trị" description={horse && [horse.name, horse.code, horse.stallCode].filter(Boolean).join(' · ')}
      controls={<a className="vet-button" href={medicalPaths.health}>Về danh sách ngựa đang bệnh</a>} />
    <QueryNotice query={query} empty={query.data && !assigned && "Ngựa này không thuộc danh sách bạn phụ trách."} />
    <QueryNotice query={queue} />
    <QueryNotice query={daily} />
    {todayExam && <section className="vet-panel">
      <header className="vet-panel-header"><h2>Phiếu tái khám hôm nay #{todayExam.id} · {horse.name}</h2></header>
      <div className="vet-medical-stack">
        <p role="status">{[medicalDate(todayExam.examDate), todayExam.vetName].filter(Boolean).join(' · ')}. Mỗi ngày chỉ lập một phiếu tái khám cho mỗi ngựa.</p>
        <ExamFacts entry={todayExam} horseId={horseId} token={token} />
      </div>
    </section>}
    {message && <p role="status" className="vet-message">{message}</p>}
    {horse && <>
      {!showLock && appointmentTiming === 'future' && <p className="vet-message" role="status">
        Chưa đến lịch tái khám ngày {medicalDate(appointment)}. Bạn có thể xem lịch và phiếu cũ.
      </p>}
      {exam && daily.data && !todayExam && !canExamine && appointmentTiming !== 'future' && !plan.loading && !queue.loading && !plan.error && !queue.error &&
        <p className="vet-message vet-warning" role="status">{horse.name} hiện không có đợt điều trị đang mở để ghi tái khám.</p>}
      <div className="vet-actions">
        {horse.trainingLocked && <button type="button" className="vet-button" disabled={query.loading}
          onClick={() => { closeExam(); setReviewLock(!showLock) }}>
          <VetIcon name={showLock ? 'calendar' : 'unlock'} />{showLock ? 'Quay lại khám theo ngày' : 'Gỡ khóa tập'}
        </button>}
        <a className="vet-button" href={medicalPaths.health + '?horseId=' + horseId + '&view=history'}>
          <VetIcon name="clipboard" />Lịch sử phiếu khám
        </a>
      </div>
      {showLock ? <LockDetails token={token} horseId={horseId} vetId={vetId}
        embedded onRefresh={refresh}
        onSaved={() => {
          setReviewLock(false)
          setMessage('Đã xác nhận hồi phục và gỡ khóa huấn luyện cho ' + horse.name + '.')
          refresh()
        }} />
        : <MonitoringPanel key={revision} token={token} horse={horse} plan={plan} onCheck={queue.reload}
          onExam={canExamine ? () => setExam(true) : null} />}
    </>}
    {canExamine && exam && <ClinicalExamForm key={horseId} token={token} horse={horse}
      overdueDate={appointmentTiming === 'past' ? appointment : null} onClose={closeExam} onRefresh={refresh}
      onSaved={(record, checkLock, unlocked) => {
        closeExam()
        setReviewLock(checkLock)
        setMessage(unlocked ? 'Đã ghi nhận hồi phục và gỡ khóa huấn luyện.' :
          record.recovered ? 'Đã ghi nhận hồi phục.' : 'Đã lưu kết quả tái khám.')
        refresh()
      }} />}
  </div>
}

function SickHorses({ token, vetId }) {
  const [search, setSearch] = useState('')
  const [health, setHealth] = useState('')
  const [page, setPage] = useState(0)
  const roster = useApiQuery(listTreatmentQueue, token, { enabled: vetId != null })
  const horses = searchHorses(roster.data ?? [], search)
    .filter(horse => !health || horse.healthStatus === health)
  const statuses = [...new Set(roster.data?.map(horse => horse.healthStatus).filter(Boolean))]
  const totalPages = Math.ceil(horses.length / 10)
  const currentPage = Math.min(page, Math.max(0, totalPages - 1))

  return (
    <div className="vet-medical-workspace">
      <DashboardHeading title="Khám và điều trị" description="Nhấn vào ảnh ngựa để ghi phiếu tái khám hoặc chọn tên ngựa để theo dõi theo ngày."
        controls={<a className="vet-button" href={medicalPaths.health + '?view=history'}><VetIcon name="clipboard" />Lịch sử khám</a>} />
      <section className="vet-panel">
        <header className="vet-panel-header">
          <h2>Ngựa đang bệnh do bạn phụ trách</h2>
          {roster.data && <span className="vet-badge">{horses.length} ngựa</span>}
        </header>
        <div className="vet-medical-stack">
          <div className="vet-medical-fields">
            <label className="vet-field">Tìm ngựa<input type="search" placeholder="Tên hoặc mã ngựa" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} /></label>
            <label className="vet-field">Sức khỏe<select value={health} onChange={(event) => { setHealth(event.target.value); setPage(0) }}>
              <option value="">Tất cả tình trạng</option>{statuses.map(value => <option key={value} value={value}>{horseHealthStatuses[value]}</option>)}
            </select></label>
          </div>
          <QueryNotice query={roster} empty={!horses.length && 'Không tìm thấy ngựa.'} />
          <ul className="vet-medical-list">{horses.slice(currentPage * 10, currentPage * 10 + 10).map(patient =>
            <TreatmentRow key={patient.id} patient={patient} token={token} vetId={vetId} />
          )}</ul>
          {totalPages > 1 && <VetPagination page={currentPage + 1} totalPages={totalPages} onPage={(next) => setPage(next - 1)} />}
        </div>
      </section>
    </div>
  )
}
