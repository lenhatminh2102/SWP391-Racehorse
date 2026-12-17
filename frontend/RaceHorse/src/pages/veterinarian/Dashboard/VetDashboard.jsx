import { getAdmissionExamQueue } from '../../../../api/admissionService.js'
import { listTreatmentQueue } from '../../../../api/medicalRecordsService.js'
import { horseHealthStatuses } from '../../../../api/horseService.js'
import MedicalNotices from '../../../features/medical/MedicalNotices.jsx'
import '../MedicalRecords/MedicalWorkspace.css'
import { getTrainingDashboard } from '../../../../api/trainingService.js'
import stablePortrait from '../../../assets/images/pexels-1996337.jpg'
import { HorsePhoto } from '../../../features/medical/MedicalFeedback.jsx'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading, DashboardMetrics } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths } from '../../../routes/workspaceRoutes.js'
import { getOwnerToday } from '../../horse-owner/horseDates.js'
import { formatExamDay, getExamStatus } from '../AdmissionExams/examStatus.js'

function loadQueue({ token, signal }) {
  return getAdmissionExamQueue(0, { token, signal })
}

function PanelNotice({ query, loading, empty }) {
  if (query.loading) return <p className="dashboard-panel-note" role="status">{loading}</p>
  if (query.error) return <div className="dashboard-panel-note">
    <p role="alert">{query.error.message}</p>
    <button type="button" className="vet-button" onClick={query.reload}>Thử lại</button>
  </div>
  return empty ? <p className="dashboard-panel-note">{empty}</p> : null
}

export default function VetDashboard({ token }) {
  const queue = useApiQuery(loadQueue, token)
  const training = useApiQuery(getTrainingDashboard, token)
  const treatment = useApiQuery(listTreatmentQueue, token)
  const cases = queue.data?.items ?? []
  const alerts = training.data?.openAlerts ?? []
  const today = getOwnerToday()

  return (
    <div className="dashboard-overview">
      <DashboardHeading title="Tổng quan thú y" description="Kiểm tra lịch khám nhập chuồng và các cảnh báo sau buổi tập." image={stablePortrait} featured
        controls={<div className="dashboard-date"><VetIcon name="calendar" /><div><span>Hôm nay</span><time dateTime={today}>{formatExamDay(today)}</time></div></div>}>
        <a className="vet-button vet-primary" href="/medical/schedule"><VetIcon name="calendar" />Xem thời khóa biểu</a>
        <a className="vet-button" href={medicalPaths.admissions}><VetIcon name="clipboard" />Mở hàng chờ khám</a>
        <a className="vet-button" href={medicalPaths.health}><VetIcon name="cross" />Khám và điều trị</a>
        <a className="vet-button" href={medicalPaths.incidents}><VetIcon name="bell" />Sự cố chuồng trại</a>
      </DashboardHeading>
      <DashboardMetrics label="Tổng hợp công việc thú y" items={[
        { title: 'Chờ khám nhập chuồng', value: queue.data?.totalItems, icon: 'clipboard' },
        { title: 'Ngựa chờ điều trị', value: treatment.data?.length, icon: 'cross' },
        { title: 'Cảnh báo chưa xử lý', value: training.data?.openAlertCount, icon: 'bell', tone: 'attention' },
      ]} />
      <MedicalNotices token={token} role="VETERINARIAN" />
      <section className="dashboard-panel" aria-labelledby="vet-dashboard-treatment">
        <header className="dashboard-panel-header">
          <h2 id="vet-dashboard-treatment">Theo dõi điều trị</h2>
          <a className="dashboard-link" href={`${medicalPaths.health}?view=queue`}>Xem hàng chờ <VetIcon name="arrowRight" /></a>
        </header>
        <PanelNotice query={treatment} loading="Đang tải hàng chờ…" empty={!treatment.data?.length && 'Chưa có ngựa cần theo dõi.'} />
        <ul className="dashboard-panel-list">{treatment.data?.slice(0, 4).map((horse) => <li key={horse.id}>
          <a className="dashboard-row" href={`${medicalPaths.health}?view=queue&horseId=${horse.id}`}>
            <span className="dashboard-row-body"><strong>{horse.name}</strong><small>{horse.code} · {horseHealthStatuses[horse.healthStatus]}</small></span>
            {horse.trainingLocked && <span className="vet-badge" data-tone="injured">Đang khóa tập</span>}
            <span className="dashboard-row-icon"><VetIcon name="chevronRight" /></span>
          </a>
        </li>)}</ul>
      </section>
      <div className="dashboard-columns">
        <section className="dashboard-panel" aria-labelledby="vet-dashboard-cases">
          <header className="dashboard-panel-header">
            <h2 id="vet-dashboard-cases">Ca khám nhập chuồng</h2>
            <a className="dashboard-link" href={medicalPaths.admissions}>Xem hàng chờ <VetIcon name="arrowRight" /></a>
          </header>
          <PanelNotice query={queue} loading="Đang tải các ca khám…" empty={!cases.length && 'Chưa có hồ sơ chờ khám hoặc chờ kết luận.'} />
          {cases.length > 0 && <ul className="dashboard-panel-list">{cases.slice(0, 5).map((entry) => {
            const status = getExamStatus(entry)
            return <li key={entry.id}>
              <a className="dashboard-row" href={`/vet/admission-exams/${entry.id}`}>
                <HorsePhoto horse={entry.horse} />
                <span className="dashboard-row-body">
                  <strong>{entry.horse?.name || `Hồ sơ #${entry.id}`}</strong>
                  <small>{[entry.horse?.code, formatExamDay(entry.arrivalDate)].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="vet-badge" data-tone={status.tone}>{status.label}</span>
                <span className="dashboard-row-icon"><VetIcon name="chevronRight" /></span>
              </a>
            </li>
          })}</ul>}
        </section>
        <section className="dashboard-panel" aria-labelledby="vet-dashboard-signals">
          <header className="dashboard-panel-header">
            <h2 id="vet-dashboard-signals">Cảnh báo huấn luyện</h2>
            <a className="dashboard-link" href={`${medicalPaths.training}?view=alerts`}>Xem cảnh báo <VetIcon name="arrowRight" /></a>
          </header>
          <PanelNotice query={training} loading="Đang tải cảnh báo…" empty={!alerts.length && 'Chưa có cảnh báo cần xử lý.'} />
          {alerts.length > 0 && <ul className="dashboard-panel-list">{alerts.slice(0, 4).map((alert) => (
            <li key={alert.id}>
              <a className="dashboard-row" href={`${medicalPaths.training}?view=alerts`}>
                <span className="vet-row-symbol" data-urgent="true"><VetIcon name="bell" /></span>
                <span className="dashboard-row-body"><strong>{alert.horseName}</strong><small>{alert.metricName || (alert.metric === 'HEART_RATE' ? 'Nhịp tim' : 'Nhiệt độ')}</small></span>
                <span className="vet-badge" data-tone="watch">{alert.value} {alert.unit}</span>
              </a>
            </li>
          ))}</ul>}
        </section>
      </div>
      <nav className="vet-quick-links" aria-label="Việc thường ngày">
        <a href={`${medicalPaths.training}?view=pending`}><VetIcon name="clipboard" />Xem sinh hiệu <VetIcon name="chevronRight" /></a>
        <a href={medicalPaths.care}><VetIcon name="vaccine" />Chăm sóc dự phòng <VetIcon name="chevronRight" /></a>
        <a href={medicalPaths.locks}><VetIcon name="lock" />Khóa huấn luyện <VetIcon name="chevronRight" /></a>
      </nav>
    </div>
  )
}
