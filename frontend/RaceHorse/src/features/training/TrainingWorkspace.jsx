import { listTrainerAlerts } from '../../../client-api/incidentService.js'
import { useTrainingRefresh } from './useTrainingRefresh.js'
import TrainerAlertForm from './TrainerAlertForm.jsx'
import DeleteTrainerRecord from './DeleteTrainerRecord.jsx'
import { deleteThresholdAlert } from '../../../client-api/trainingService.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import { getHorse } from '../../../client-api/horseService.js'
import StaffProfile from '../../pages/account/StaffProfile.jsx'
import stablePhoto from '../../assets/images/pexels-1996333.jpg'
import { listOwnerClubHorses } from '../../../client-api/ownerService.js'
import { getHorseFitness, getTrainingDashboard, handleThresholdAlert, listAllClubTrainingHorses, listClubTrainingHorses, listPendingTrainingVitals, listOwnerTrainingSessions, listThresholdAlerts, listUncoveredHorses, getWeeklyReport } from '../../../client-api/trainingService.js'
import AdmissionNotifications from '../../components/common/AdmissionNotifications.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { reportLines, reportLocked, shiftWeek } from '../../../client-api/weeklyReportFields.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { useDashboardNavigation } from '../../routes/dashboardNavigation.js'
import DashboardShell, { DashboardHeading, DashboardMetrics } from '../../layouts/DashboardShell.jsx'
import { getStaffProfilePath, getWorkspacePath, ownerClubHorsesPath, readMedicalId, medicalPaths } from '../../routes/workspaceRoutes.js'
import ManagerTraining from '../../pages/club-manager/ManagerTraining.jsx'
import { vitalsLabels } from './sessionFormat.js'
import SimulationHistory from './SimulationHistory.jsx'
import TrainingRulesProvider from './TrainingRulesProvider.jsx'
import { useTrainingRules } from './trainingConfig.js'
import TrainingPlans from './TrainingPlans.jsx'
import { OwnerPagination } from './SessionFeedback.jsx'
import TrainingSchedule from './TrainingSchedule.jsx'
import TrainingCancelRequests from './TrainingCancelRequests.jsx'
import { canEvaluateTrainingSession, sessionTimeRange, sameTrainingId, trainingRestriction } from './trainingRules.js'
import './TrainingWorkspace.css'
import './OwnerTraining.css'

const overview = ['overview', 'Tổng quan', 'dashboard']
const plans = ['plans', 'Giáo án', 'clipboard']
const schedule = ['schedule', 'Lịch buổi tập', 'calendar']
const alerts = ['alerts', 'Cảnh báo', 'bell']
const cancelRequests = ['cancel-requests', 'Yêu cầu hủy buổi tập', 'clipboard']

const roleViews = {
  CLUB_MANAGER: {
    className: 'manager-training',
    title: 'Quản lý huấn luyện',
    description: 'Theo dõi giáo án, lịch tập, yêu cầu hủy và phân công HLV.',
    tabs: [plans, schedule, cancelRequests, ['assignment', 'Phân công HLV']],
  },
  HEAD_TRAINER: {
    title: 'Huấn luyện',
    description: 'Quản lý giáo án, lịch tập và kết quả của ngựa bạn phụ trách.',
    tabs: [overview, plans, schedule, cancelRequests, alerts],
    staffRole: 'Huấn luyện viên trưởng',
  },
  VETERINARIAN: {
    title: 'Sinh hiệu sau tập',
    description: 'Nhập sinh hiệu và xử lý cảnh báo sức khỏe sau buổi tập.',
    tabs: [['pending', 'Chờ nhập sinh hiệu'], schedule, alerts],
  },
  HORSE_OWNER: {
    className: 'owner-training',
    title: 'Tiến độ huấn luyện',
    description: 'Giáo án, lịch tập và kết quả huấn luyện của từng ngựa.',
    tabs: [schedule, plans, ['fitness', 'Thể trạng']],
  },
}

const number = new Intl.NumberFormat('vi-VN')
const statuses = { PLANNED: 'Đã lên lịch', BLOCKED: 'Tạm chặn', IN_PROGRESS: 'Đang thực hiện', DONE: 'Hoàn thành', CANCELED: 'Đã hủy', MISSED: 'Vắng mặt' }
const healthLabels = { ELIGIBLE: 'Đủ điều kiện', MONITORING: 'Cần theo dõi', INJURED: 'Chấn thương', QUARANTINE: 'Cách ly' }
const intensityLabels = { LIGHT: 'Nhẹ', MEDIUM: 'Vừa', HEAVY: 'Nặng' }

function localDate(value) {
  return typeof value === 'string' ? value.split('-').reverse().join('/') : '—'
}

function QueryNotice({ query, text }) {
  if (query.loading) return <p className="training-placeholder" role="status">{text}</p>
  if (!query.error) return null
  return (
    <div className="training-error" role="alert">
      <p>{query.error.message}</p>
      <button className="training-button" type="button" onClick={query.reload}>Thử lại</button>
    </div>
  )
}

function ClubHorseProgress({ token, onHorse, assignedHorses }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 8
  const horses = useApiQuery(listClubTrainingHorses, token, { enabled: !assignedHorses, search: search.trim(), page, size: pageSize })
  const term = search.trim().toLocaleLowerCase('vi')
  const matches = assignedHorses?.filter((horse) => [horse.code, horse.name].some((value) => value?.toLocaleLowerCase('vi').includes(term)))
  const items = matches ? matches.slice(page * pageSize, (page + 1) * pageSize) : horses.data?.items
  const totalPages = matches ? Math.ceil(matches.length / pageSize) : horses.data?.totalPages
  return (
    <section className="training-panel">
      <div className="training-panel-heading">
        <h2>{assignedHorses ? 'Ngựa tôi phụ trách' : 'Tiến độ ngựa trong câu lạc bộ'}</h2>
        <label className="training-field">Tìm theo tên hoặc mã ngựa
          <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} />
        </label>
      </div>
      <QueryNotice query={horses} text="Đang tải danh sách ngựa…" />
      {items?.length === 0 && <p className="training-placeholder">{assignedHorses && !term ? 'Bạn chưa có ngựa được phân công.' : 'Không tìm thấy ngựa phù hợp.'}</p>}
      <ul className="training-list">{items?.map((horse) => (
        <li key={horse.id}>
          <div><strong>{horse.name}</strong><small>{horse.code} · {horse.trainingLocked ? 'Đang khóa huấn luyện' : healthLabels[horse.healthStatus] || 'Chưa cập nhật sức khỏe'}</small><ServicePackageBadge full code={horse.servicePackage} fallback="Chưa rõ gói" /></div>
          <button type="button" className="training-button" onClick={() => onHorse(horse.id)} aria-label={`Xem tiến độ của ${horse.name}`}>Xem tiến độ</button>
        </li>
      ))}</ul>
      {totalPages > 1 && <nav className="training-row-actions" aria-label="Phân trang danh sách ngựa">
        <button type="button" className="training-button" onClick={() => setPage(page - 1)} disabled={page === 0}>Trước</button>
        <span>Trang {page + 1} / {totalPages}</span>
        <button type="button" className="training-button" onClick={() => setPage(page + 1)} disabled={page + 1 >= totalPages}>Sau</button>
      </nav>}
    </section>
  )
}

function PendingVitals({ token, onSession }) {
  const query = useApiQuery(listPendingTrainingVitals, token)
  return (
    <section className="training-panel">
      <h2>Buổi tập chờ nhập sinh hiệu</h2>
      <QueryNotice query={query} text="Đang tải danh sách chờ…" />
      {query.data?.length === 0 && <p className="training-placeholder">Không có buổi tập chờ nhập sinh hiệu.</p>}
      <ul className="training-list">{query.data?.map((item) => (
        <li key={item.sessionId}>
          <div>
            <strong>{item.horseName}</strong>
            <small>{localDate(item.sessionDate)} · {item.intensity}</small>
            {item.deadline && <small>Hạn nhập {item.deadline.slice(11, 16)} ngày {localDate(item.deadline.slice(0, 10))}</small>}
          </div>
          <button className="training-button" type="button" onClick={() => onSession(item.sessionId)}>Xem và nhập sinh hiệu</button>
        </li>
      ))}</ul>
    </section>
  )
}

function TrainingOverview({ token, onSession, onHorse, onSchedule, onAlerts, onCreatePlan, assignedHorses, assignedHorseIds, personal }) {
  const rules = useTrainingRules()
  const dashboard = useApiQuery(getTrainingDashboard, token, { keepPreviousData: true })
  const reports = useTrainerReports(token, 'IN_PROGRESS', 0, 5)
  const uncovered = useApiQuery(listUncoveredHorses, token, { keepPreviousData: true })
  useTrainingRefresh(() => {
    if (!dashboard.loading) dashboard.reload()
    if (!uncovered.loading) uncovered.reload()
  })
  const data = dashboard.data
  const inScope = (id) => !personal || assignedHorseIds.has(String(id))
  const sessions = (data?.todaySessions ?? []).filter((session) => inScope(session.horseId))
  const restricted = (data?.restrictedHorses ?? []).filter((horse) => inScope(horse.id))
  const restrictions = new Map(restricted.map((horse) => [String(horse.id), horse]))
  const activeReports = reports.data?.totalItems
  const doneCount = sessions.filter((session) => session.status === 'DONE').length

  return (
    <>
      <QueryNotice query={dashboard} text="Đang tải tổng quan huấn luyện…" />
      {data && <>
        <DashboardMetrics label="Tổng hợp trong ngày" items={[
          { title: 'Buổi tập hôm nay', value: sessions.length, icon: 'calendar' },
          { title: 'Buổi đã tập', value: doneCount, icon: 'check' },
          { title: 'Ngựa bị hạn chế', value: restricted.length, icon: 'lock' },
          { title: 'Báo cáo Groom đang xử lý · Ngựa của tôi', value: activeReports ?? '—', icon: 'bell', tone: activeReports > 0 ? 'attention' : undefined },
        ]} />
        <div className="dashboard-columns">
          <section className="training-panel trainer-dashboard-today">
            <div className="training-panel-heading">
              <h2>{personal ? 'Lịch của tôi hôm nay' : 'Lịch hôm nay'}</h2>
              {data.date && <time className="training-overview-date" dateTime={data.date}>{localDate(data.date)}</time>}
            </div>
            {sessions.length === 0 && <p className="training-placeholder">Chưa có buổi tập trong ngày.</p>}
            <ul className="training-list">{sessions.map((item) => {
              const time = sessionTimeRange(item, rules)
              const health = restrictions.get(String(item.horseId))
              const blocked = (item.status === 'PLANNED' || (item.status === 'IN_PROGRESS' && health?.trainingLocked)) && health && trainingRestriction(health, item.intensity, 'start', item.sessionDate)
              const assess = assignedHorseIds?.has(String(item.horseId)) && canEvaluateTrainingSession(item)
              return (
                <li key={item.id}>
                  <div>
                    <strong>{item.horseName}</strong>
                    <small>{[time || 'Chưa đặt giờ', item.intensityName || intensityLabels[item.intensity], item.distanceM != null ? number.format(item.distanceM) + ' m' : null, item.surfaceName].filter(Boolean).join(' · ')}</small>
                  </div>
                  <div className="training-row-actions">
                    <span className="training-session-status" data-status={blocked ? 'CANCELED' : item.status}>{blocked ? 'Tạm chặn' : item.statusName || statuses[item.status]}</span>
                    <button className="training-button" type="button" onClick={() => onSession(item.id, assess ? 'evaluate' : undefined)}>{assess ? 'Ghi đánh giá' : 'Xem buổi tập'}</button>
                  </div>
                </li>
              )
            })}</ul>
            <div><button className="training-button" type="button" onClick={onSchedule}>Mở lịch tập</button></div>
          </section>
          <div className="trainer-dashboard-side">
            <section className="training-panel">
              <div className="training-panel-heading">
                <h2>Báo cáo Groom đang xử lý</h2>
                <button className="training-button" type="button" onClick={onAlerts}>Xem cảnh báo</button>
              </div>
              <ReportRows reports={reports} compact />
            </section>
            <section className="training-panel">
              <h2>Ngựa bị hạn chế tập</h2>
              {restricted.length === 0 && <p className="training-placeholder">Không có ngựa bị hạn chế tập.</p>}
              <ul className="training-list">{restricted.map((horse) => (
                <li key={horse.id}>
                  <div><strong>{horse.name}</strong><small>{horse.trainingLocked ? 'Đang khóa huấn luyện' : horse.healthStatusName}</small></div>
                  <button className="training-button" type="button" onClick={() => onHorse(horse.id)}>Thể trạng</button>
                </li>
              ))}</ul>
            </section>
          </div>
        </div>
      </>}
      <section className="training-panel">
        <h2>Ngựa của tôi chưa có giáo án áp dụng</h2>
        <QueryNotice query={uncovered} text="Đang tải ngựa chưa có giáo án…" />
        {uncovered.data?.length === 0 && <p className="training-placeholder">Không có ngựa đủ điều kiện đang thiếu giáo án.</p>}
        <ul className="training-list">{uncovered.data?.map((horse) => (
          <li key={horse.horseId}>
            <div><strong>{horse.horseName}</strong><small>{horse.horseCode} · {horse.lastPlanEnd ? 'Giáo án trước kết thúc ' + localDate(horse.lastPlanEnd) : 'Chưa có giáo án trước đó'}</small>
              <ServicePackageBadge full code={horse.servicePackage} fallback="Chưa rõ gói" />
            </div>
            <button className="training-button" type="button" onClick={() => onCreatePlan(horse.horseId)}>Lập giáo án</button>
          </li>
        ))}</ul>
      </section>
      <ClubHorseProgress key={personal ? 'assigned' : 'club'} token={token} onHorse={onHorse} assignedHorses={personal ? assignedHorses : undefined} />
    </>
  )
}

function useTrainerReports(token, search, page, size) {
  const reports = useApiQuery(listTrainerAlerts, token, { search, page, size, keepPreviousData: true })
  useTrainingRefresh(() => { if (!reports.loading) reports.reload() })
  return reports
}

function ReportRows({ reports, compact }) {
  return <>
    {!reports.data && <QueryNotice query={reports} text="Đang tải báo cáo Groom…" />}
    {reports.data?.items.length === 0 && <p className="training-placeholder">Không có báo cáo phù hợp của ngựa bạn phụ trách.</p>}
    <ul className="training-list">{reports.data?.items.map(item => (
      <li key={item.id}>
        <div>
          <strong>{item.urgent && 'Khẩn · '}{item.horseName} · {item.typeLabel}</strong>
          <small>{item.horseCode} · {item.statusLabel}</small>
          {!compact && <>
            <small>Groom {item.reportedByName} · {new Date(item.reportedAt).toLocaleString('vi-VN')}</small>
            <small>Bác sĩ {item.handledByName} · {new Date(item.handledAt).toLocaleString('vi-VN')}</small>
            {item.description && <p>{item.description}</p>}
          </>}
        </div>
        <a className="training-button" href={'/training/incidents?incidentId=' + item.id}>Xem báo cáo</a>
      </li>
    ))}</ul>
  </>
}

function TrainerReports({ token }) {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const reports = useTrainerReports(token, status, page, 10)
  return <section className="training-panel">
    <div className="training-panel-heading">
      <h2>Báo cáo Groom đã được bác sĩ xác nhận</h2>
      <label className="training-field">Trạng thái
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(0) }}>
          <option value="">Tất cả</option>
          <option value="IN_PROGRESS">Bác sĩ đang xử lý</option>
          <option value="CLOSED">Đã xử lý xong</option>
        </select>
      </label>
    </div>
    <ReportRows reports={reports} />
    {(page > 0 || reports.data?.totalPages > 1) && <nav className="training-row-actions" aria-label="Phân trang báo cáo Groom">
      <button className="training-button" disabled={!page} onClick={() => setPage(page - 1)}>Trước</button>
      <span>Trang {page + 1}</span>
      <button className="training-button" disabled={!reports.data || page + 1 >= reports.data.totalPages} onClick={() => setPage(page + 1)}>Sau</button>
    </nav>}
  </section>
}

function TrainingAlerts(props) {
  if (props.role !== 'HEAD_TRAINER') return <VitalAlerts {...props} />
  const vitals = new URLSearchParams(window.location.search).get('source') === 'vitals'
  return <>
    <nav className="training-nav" aria-label="Loại cảnh báo">
      <a href="/training?view=alerts" aria-current={!vitals ? 'page' : undefined}>Báo cáo Groom</a>
      <a href="/training?view=alerts&source=vitals" aria-current={vitals ? 'page' : undefined}>Cảnh báo sinh hiệu</a>
    </nav>
    {vitals ? <VitalAlerts {...props} /> : <TrainerReports token={props.token} />}
  </>
}

function VitalAlerts({ token, role, userId, horses, assignedHorseIds, onSession, onHorse }) {
  const [editor, setEditor] = useState(null)
  const assigned = horses?.filter(h => assignedHorseIds?.has(String(h.id))) ?? []
  const [filter, setFilter] = useState('open')
  const [horseId, setHorseId] = useState('')
  const [page, setPage] = useState(0)
  const [pending, setPending] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const processing = useRef(false)
  const request = useCallback(({ id, search, ...options }) => listThresholdAlerts({
    ...options, horseId: id, handled: search === 'all' ? undefined : search === 'handled',
  }), [])
  const query = useApiQuery(request, token, { id: horseId, search: filter, page, size: 15 })

  async function handleAlert(id) {
    if (processing.current) return
    processing.current = true
    setPending(id)
    setFeedback(null)
    try {
      await handleThresholdAlert({ token, id })
      if (page && query.data?.items?.length === 1 && filter === 'open') setPage(page - 1)
      else query.reload()
      setFeedback({ message: 'Đã đánh dấu cảnh báo là đã xử lý.' })
    } catch (error) {
      setFeedback({ error: error.message })
    } finally {
      processing.current = false
      setPending(null)
    }
  }

  return (
    <section className="training-panel">
      <div className="training-panel-heading">
        <h2>Cảnh báo vượt ngưỡng</h2>
        {role === 'HEAD_TRAINER' && !editor && <button type="button" className="training-button training-button-primary"
          disabled={!assigned.length || pending !== null} onClick={() => { setFeedback(null); setEditor({}) }}>Tạo cảnh báo</button>}
        <div className="training-row-actions">
          {horses?.length > 0 && <label className="training-field">Ngựa
            <select value={horseId} onChange={(event) => { setHorseId(event.target.value); setPage(0) }}>
              <option value="">Tất cả ngựa</option>
              {horses.map((horse) => <option key={horse.id} value={horse.id}>{horse.name} · {horse.code}</option>)}
            </select>
          </label>}
          <label className="training-field">Trạng thái cảnh báo
            <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(0) }}>
              <option value="open">Chưa xử lý</option><option value="handled">Đã xử lý</option><option value="all">Tất cả</option>
            </select>
          </label>
        </div>
      </div>
      {feedback?.message && <p className="training-notice" role="status">{feedback.message}</p>}
      {feedback?.error && <p className="training-error" role="alert">{feedback.error}</p>}
      {editor && <TrainerAlertForm token={token} horses={assigned} initialHorse={assignedHorseIds?.has(horseId) ? horseId : ''}
        item={editor.item} onCancel={() => setEditor(null)} onSaved={saved => {
          setEditor(null)
          if (!editor.item) { setHorseId(String(saved.horseId)); setFilter('open'); setPage(0) }
          query.reload()
          setFeedback({ message: 'Đã lưu cảnh báo.' })
        }} />}
      <QueryNotice query={query} text="Đang tải cảnh báo…" />
      {query.data?.items.length === 0 && <p className="training-placeholder">Không có cảnh báo phù hợp.</p>}
      <ul className="training-list">{query.data?.items.map((item) => (
        <li key={item.id}>
          <div>
            <strong>{item.horseName} · {item.metricName || (item.metric === 'HEART_RATE' ? 'Nhịp tim' : 'Nhiệt độ')}</strong>
            <small>{number.format(item.value)} {item.unit} · Ngưỡng {number.format(item.threshold)} {item.unit}</small>
            <small>{item.createdBy != null ? 'HLV tạo · ' : ''}{item.handled ? ['Đã xử lý', item.handledByName].filter(Boolean).join(' · ') : 'Chưa xử lý'}</small>
          </div>
          <div className="training-row-actions">
            <button className="training-button" type="button" onClick={() => item.sessionId != null ? onSession(item.sessionId) : onHorse(item.horseId)}>{item.sessionId != null ? 'Xem buổi tập' : 'Xem ngựa'}</button>
            {!editor && !item.handled && role === 'HEAD_TRAINER' && assignedHorseIds?.has(String(item.horseId))
              && item.createdBy != null && String(item.createdBy) === String(userId) && <>
              <button type="button" className="training-button" disabled={pending !== null}
                onClick={() => { setFeedback(null); setEditor({ item }) }}>Sửa ngưỡng</button>
              <DeleteTrainerRecord label="Xóa cảnh báo" subject={item.horseName + ' · ' + item.metricName}
                token={token} id={item.id} remove={deleteThresholdAlert} disabled={pending !== null} onDeleted={() => {
                  if (page && query.data.items.length === 1) setPage(page - 1)
                  else query.reload()
                  setFeedback({ message: 'Đã xóa cảnh báo.' })
                }} />
            </>}
            {!editor && !item.handled && (role === 'VETERINARIAN' || assignedHorseIds?.has(String(item.horseId))) && <button className="training-button training-button-primary" type="button" disabled={pending !== null} onClick={() => handleAlert(item.id)}>{pending === item.id ? 'Đang lưu…' : 'Đánh dấu đã xử lý'}</button>}
          </div>
        </li>
      ))}</ul>
      {query.data?.totalPages > 1 && <nav className="training-row-actions" aria-label="Phân trang cảnh báo">
        <button type="button" className="training-button" onClick={() => setPage(page - 1)} disabled={page === 0}>Trước</button>
        <span>Trang {page + 1} / {query.data.totalPages}</span>
        <button type="button" className="training-button" onClick={() => setPage(page + 1)} disabled={page + 1 >= query.data.totalPages}>Sau</button>
      </nav>}
    </section>
  )
}

/** Báo cáo tuần (quyền lợi gói Nâng cao): chọn tuần, xem tổng hợp; gói Cơ bản thấy lời mời nâng gói. */
function WeeklyReport({ token, horse }) {
  const thisWeek = shiftWeek(getOwnerToday(), 0)
  const [week, setWeek] = useState(thisWeek)
  const basic = horse.servicePackage === 'BASIC'
  const report = useApiQuery(getWeeklyReport, token, { id: horse.apiId, search: week, enabled: !basic && Boolean(horse.apiId) })
  const locked = basic || reportLocked(report.error)
  const data = report.data
  return (
    <section className="training-distance" aria-label="Báo cáo tuần">
      <h3>Báo cáo tuần</h3>
      {locked ? <p>Báo cáo tuần dành cho gói Nâng cao.</p> : <>
        <p>Chỉ tổng hợp kết quả các buổi HLV đã đánh giá. Nhịp tim và thân nhiệt lấy từ phiếu sinh hiệu của bác sĩ.</p>
        <p className="training-week-nav">
          <button className="training-button" type="button" onClick={() => setWeek(shiftWeek(week, -1))}>Tuần trước</button>
          <strong>{localDate(data?.weekStart ?? week)} – {localDate(data?.weekEnd ?? shiftWeek(week, 0, 6))}</strong>
          <button className="training-button" type="button" disabled={week >= thisWeek} onClick={() => setWeek(shiftWeek(week, 1))}>Tuần sau</button>
        </p>
        <QueryNotice query={report} text="Đang tải báo cáo tuần…" />
        {data && <dl className="training-session-details">{reportLines(data, (n) => number.format(n)).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}</dl>}
      </>}
    </section>
  )
}

function FitnessView({ canViewSimulations, page, setPage, token, horseId, onSession, onBack, ownerHorse }) {
  const owner = Boolean(ownerHorse)
  const history = useApiQuery(listOwnerTrainingSessions, token, { enabled: owner && Boolean(horseId), id: horseId, page, size: 20 })
  const fitness = useApiQuery(getHorseFitness, token, { id: horseId, enabled: Boolean(horseId) })
  const horseProfile = useApiQuery(getHorse, token, { id: horseId, enabled: Boolean(horseId && !owner) })
  const { reload: reloadFitness } = fitness
  const { reload: reloadHistory } = history
  useEffect(() => {
    function refresh() {
      reloadFitness()
      if (owner) reloadHistory()
    }
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [owner, reloadFitness, reloadHistory])
  const data = fitness.data
  const hasAdmission = data?.admissionWeightKg != null
  const previousWeights = data?.weightHistory?.slice(1).filter(reading => !hasAdmission || reading.source !== 'ADMISSION')
  const recent = data?.recentSessions ?? []
  const results = owner
    ? (history.data?.items ?? []).filter(item => item.status === 'DONE' && item.evaluatedAt)
      .map(item => ({ ...item, sessionId: item.id }))
    : recent
  const metrics = [
    ['distanceM', 'Cự ly dự kiến của các buổi đã tập', 'm'],
    ['heartRateBpm', 'Nhịp tim sau buổi tập', 'bpm'],
    ['rating', 'Điểm đánh giá của HLV', '/ 5', 5],
  ]

  return (
    <section className="training-panel">
      <div className="training-panel-heading">
        <h2>{data ? `Thể trạng · ${data.horseName}` : 'Thể trạng và tiến độ'}</h2>
        <ServicePackageBadge full code={(ownerHorse ?? horseProfile.data)?.servicePackage}
          fallback={horseProfile.loading ? 'Đang tải gói…' : 'Chưa rõ gói'} />
        {onBack && <button className="training-button" type="button" onClick={onBack}>Quay lại</button>}
      </div>
      <QueryNotice query={fitness} text="Đang tải thể trạng…" />
      {data && <>
        <p className="training-fitness-summary">
          <strong>{data.healthStatusName || 'Chưa cập nhật sức khỏe'}</strong>
          {data.trainingLocked && <span>Đang khóa huấn luyện</span>}
          <span>{data.openAlertCount ?? 0} cảnh báo chưa xử lý</span>
        </p>
        <section className="training-distance" aria-label="Cân nặng">
          <h3>Cân nặng</h3>
          <p>Cân lúc nhập trại · <strong>{hasAdmission ? `${number.format(data.admissionWeightKg)} kg` : 'Chưa có'}</strong>
            {hasAdmission && (data.admissionWeightDate ? ` · ${localDate(data.admissionWeightDate)}` : ' · Chưa rõ ngày nhập trại')}
          </p>
          {data.currentWeightKg != null && !(hasAdmission && data.currentWeightSource === 'ADMISSION') &&
            <p>Lần cân gần nhất · <strong>{number.format(data.currentWeightKg)} kg</strong>{data.currentWeightDate && ` · ${localDate(data.currentWeightDate)}`}{data.currentWeightSourceName && ` · ${data.currentWeightSourceName}`}</p>}
          {data.weightChangeKg != null && <p>{data.weightChangeKg === 0 ? 'Không đổi' : <>
            {data.weightChangeKg > 0 ? 'Tăng' : 'Giảm'} {number.format(Math.abs(data.weightChangeKg))} kg
            {data.weightChangePct != null && ` (${number.format(Math.abs(data.weightChangePct))}%)`}
          </>} so với lần cân trước</p>}
          {previousWeights?.length > 0 && <ul aria-label="Các lần cân trước">{previousWeights.map((reading, index) => (
            <li key={`${reading.date}-${reading.source}-${index}`}><span>{localDate(reading.date)}</span><span>{reading.sourceName}</span><strong>{number.format(reading.weightKg)} kg</strong></li>
          ))}</ul>}
        </section>
        {metrics.map(([key, label, unit, limit]) => {
          const values = recent.filter((item) => item[key] != null).toReversed()
          if (!values.length) return null
          return (
            <section key={key} className="training-distance" aria-label={label}>
              <h3>{label}</h3>
              <ul>{values.map((item) => (
                <li key={item.sessionId}>
                  <span>{localDate(item.sessionDate)}</span>
                  {limit && <meter min="0" max={limit} value={item[key]} aria-label={label + ' ngày ' + localDate(item.sessionDate)} />}
                  <strong>{number.format(item[key])} {unit}</strong>
                </li>
              ))}</ul>
            </section>
          )
        })}
      </>}
      {canViewSimulations && horseId && <SimulationHistory horseName={data?.horseName} key={horseId} token={token} horseId={horseId} onSession={onSession} />}
      {owner && <WeeklyReport token={token} horse={ownerHorse} />}
      {owner && <QueryNotice query={history} text="Đang tải kết quả tập luyện…" />}
      {(owner ? history.data : data) && <>
        {!results.length && <p className="training-placeholder">
          {owner && (page || history.data.totalPages > 1) ? 'Trang này chưa có buổi tập đã đánh giá.' : 'Chưa có kết quả buổi tập.'}
        </p>}
        {results.length > 0 && <h3>Kết quả từng buổi tập</h3>}
        <ul className="training-list">{results.map((item) => (
          <li key={item.sessionId}>
            <div>
              <strong>{localDate(item.sessionDate)}{item.intensityName && ` · ${item.intensityName}`}</strong>
              <small>{[item.rating != null && `Đánh giá ${item.rating}/5`, item.heartRateBpm != null && `${item.heartRateBpm} bpm`, item.temperatureC != null && `${number.format(item.temperatureC)} °C`].filter(Boolean).join(' · ')}</small>
              {vitalsLabels[item.vitalsStatus] && <small>Sinh hiệu · {vitalsLabels[item.vitalsStatus]}</small>}
              {item.trainerComment && <p>{item.trainerComment}</p>}
            </div>
            <button type="button" className="training-button" onClick={() => onSession(item.sessionId)}>Xem buổi tập</button>
          </li>
        ))}</ul>
        {owner && history.data && <OwnerPagination page={page} setPage={setPage} totalPages={history.data.totalPages} />}
      </>}
    </section>
  )
}

function requestedView(tabs, trainer) {
  const params = new URLSearchParams(window.location.search)
  const requested = params.get('view')
  if (trainer && requested === 'fitness' && /^[1-9]\d*$/.test(params.get('horse'))) return 'fitness'
  return tabs.find(([key]) => key === requested)?.[0] ?? tabs[0][0]
}

export default function TrainingWorkspace({ user, token, children, medicalPage, profile = false }) {
  const { navigate: navigateDashboard } = useDashboardNavigation()
  const { role, id: userId } = user
  const { tabs, title, description, staffRole, className = '' } = roleViews[role]
  const owner = role === 'HORSE_OWNER'
  const trainer = role === 'HEAD_TRAINER'
  const ownerHorses = useApiQuery(listOwnerClubHorses, token, { enabled: owner })
  const needsTrainingRoster = trainer && !medicalPage && !profile
  const roster = useApiQuery(listAllClubTrainingHorses, token, { enabled: needsTrainingRoster || role === 'VETERINARIAN', keepPreviousData: true })
  const [showClub, setShowClub] = useState(false)
  const personal = trainer && !showClub
  const assignedHorses = roster.data?.filter((item) => sameTrainingId(item.trainerId, userId))
  const assignedHorseIds = assignedHorses && new Set(assignedHorses.map((item) => String(item.id)))
  const [sessionId, setSessionId] = useState(() => !owner && !medicalPage && !profile
    ? readMedicalId(new URLSearchParams(window.location.search).get('sessionId')) : null)
  // The trainer's top-level tab follows the URL. Only drill-downs override it locally.
  const [localView, setView] = useState(() => sessionId ? 'session' : trainer ? null : requestedView(tabs, false))
  const view = localView ?? requestedView(tabs, trainer)
  const [sessionBackView, setSessionBackView] = useState(() => sessionId ? 'schedule' : tabs[0][0])
  const [fitnessBackView, setFitnessBackView] = useState(tabs[0][0])
  const [sessionAction, setSessionAction] = useState('')
  const [ownerPage, setOwnerPage] = useState(0)
  const [horseId, setHorseId] = useState(() => owner ? new URLSearchParams(window.location.search).get('horse') : null)
  const horse = horseId == null ? ownerHorses.data?.[0] : ownerHorses.data?.find((item) => String(item.apiId) === String(horseId))
  const displayedHorseId = owner ? horse?.apiId
    : trainer && localView === null && view === 'fitness' ? new URLSearchParams(window.location.search).get('horse') : horseId
  const [selectedPlanId, setSelectedPlanId] = useState(null)
  const [createPlanHorseId, setCreatePlanHorseId] = useState(null)
  const [planToSchedule, setPlanToSchedule] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)

  function ownerLink(nextView, id = displayedHorseId) {
    const params = new URLSearchParams({ view: nextView })
    if (id != null) params.set('horse', String(id))
    return '/owner/training?' + params
  }

  function chooseOwnerHorse(event) {
    const id = event.target.value
    setOwnerPage(0)
    setSelectedPlanId(null)
    setHorseId(id)
    navigate(activeTab)
    window.history.replaceState(window.history.state, '', ownerLink(activeTab, id))
  }

  const selectView = useCallback((next) => {
    setSessionId(null)
    setPlanToSchedule(null)
    setCreatePlanHorseId(null)
    setView(next)
  }, [])

  useEffect(() => {
    if (!trainer) return
    function closeDetail() {
      setSelectedPlanId(null)
      selectView(null)
    }
    window.addEventListener('popstate', closeDetail)
    return () => window.removeEventListener('popstate', closeDetail)
  }, [trainer, selectView])

  function navigate(next) {
    const isTab = tabs.some(([key]) => key === next)
    selectView(trainer && isTab ? null : next)
    if (trainer && isTab) navigateDashboard(staffLink(next))
    else if (role === 'VETERINARIAN' && isTab) {
      window.history.replaceState(window.history.state, '', medicalPaths.training + '?view=' + next)
    }
  }

  function staffLink(key) {
    const home = getWorkspacePath(role)
    return key === tabs[0][0] ? home : `${home}?view=${key}`
  }

  function openSession(id, action = '') {
    setSessionBackView(view)
    setSessionId(id)
    setSessionAction(action)
    setPlanToSchedule(null)
    setView('session')
  }

  function openFitness(id) {
    const source = view === 'session' ? sessionBackView : view
    if (source !== 'fitness') setFitnessBackView(source)
    setHorseId(id)
    setView('fitness')
    if (owner) window.history.replaceState(window.history.state, '', ownerLink('fitness', id))
  }

  function startScheduling(plan) {
    setPlanToSchedule(plan)
    setSessionAction('')
    setSessionBackView('plans')
    setView('session')
  }

  function createPlanFor(id) {
    roster.reload()
    navigate('plans')
    setSelectedPlanId(null)
    setCreatePlanHorseId(id)
  }

  function saved(result, { created } = {}) {
    setRefreshKey((value) => value + 1)
    if (created) {
      setPlanToSchedule(null)
      setSessionId(result.id)
    }
  }

  const section = view === 'session' ? sessionBackView : view
  const activeTab = section === 'fitness' && role !== 'HORSE_OWNER' ? fitnessBackView : section
  const scopedView = trainer && ['overview', 'schedule', 'plans'].includes(view) && (view !== 'plans' || selectedPlanId == null)
  const needsRoster = personal && ['overview', 'schedule'].includes(view)
  const scopeReady = !needsRoster || Boolean(assignedHorses)

  const trainerHeadings = {
    overview: ['Tổng quan huấn luyện', description],
    plans: ['Giáo án huấn luyện', 'Chọn ngựa để xem giáo án, lịch tập và tiến độ.'],
    schedule: ['Lịch buổi tập', 'Xem lịch theo ngày và ghi nhận kết quả từng buổi.'],
    'cancel-requests': ['Yêu cầu hủy buổi tập', 'Xem lý do Groom gửi và xử lý yêu cầu của ngựa bạn phụ trách.'],
    alerts: ['Cảnh báo', 'Theo dõi báo cáo của Groom về ngựa bạn phụ trách và các chỉ số sau tập.'],
    fitness: ['Thể trạng ngựa', 'Theo dõi cự ly và kết quả tập luyện.'],
    session: ['Chi tiết buổi tập', 'Đối chiếu mục tiêu với kết quả thực tế.'],
  }
  const [heading, helper] = view === 'session' ? trainerHeadings.session
    : (trainer && trainerHeadings[view]) || [title, description]
  const showOverviewPhoto = trainer && view === 'overview'
  const workspace = (
    <div className={`training-workspace ${className}`}>
      <DashboardHeading title={heading} description={helper}
        image={showOverviewPhoto ? stablePhoto : undefined} featured={showOverviewPhoto}
        controls={scopedView ? <label className="training-field">Phạm vi
          <select value={showClub ? 'club' : 'mine'} onChange={(event) => setShowClub(event.target.value === 'club')}>
            <option value="mine">Phần việc của tôi</option>
            <option value="club">Toàn câu lạc bộ</option>
          </select>
        </label> : owner && ownerHorses.data?.length > 0 && <label className="training-field">Chọn ngựa
          <select name="horse" value={horse?.apiId ?? ''} onChange={chooseOwnerHorse}>
            {!horse && <option value="" disabled>Chọn ngựa trong CLB</option>}
            {ownerHorses.data.map((item) => <option key={item.apiId} value={item.apiId}>{item.name} · {item.id}</option>)}
          </select>
        </label>} />
      {owner && <QueryNotice query={ownerHorses} text="Đang tải danh sách ngựa…" />}
      {owner && ownerHorses.data?.length > 0 && !horse && <section className="training-panel">
        <h2>Chọn ngựa đã được CLB tiếp nhận để xem huấn luyện</h2>
        <a className="owner-training-link" href="/owner/training">Chọn lại ngựa</a>
      </section>}
      {owner && ownerHorses.data?.length === 0 && <section className="training-panel">
        <h2>Chưa có ngựa trong CLB</h2>
        <a className="owner-training-link" href={ownerClubHorsesPath}>Xem ngựa trong CLB</a>
      </section>}
      {!staffRole && tabs.length > 1 && (!owner || horse) && <nav className="training-nav" aria-label="Điều hướng huấn luyện">
        {tabs.map(([key, label]) => owner
          ? <a key={key} href={ownerLink(key)} aria-current={key === activeTab ? 'page' : undefined}>{label}</a>
          : <button type="button" key={key} aria-current={key === activeTab ? 'page' : undefined} onClick={() => navigate(key)}>{label}</button>)}
      </nav>}
      {(needsRoster || (trainer && ['plans', 'alerts'].includes(view))) && <QueryNotice query={roster} text="Đang tải danh sách ngựa phụ trách…" />}
      {view === 'assignment' && role === 'CLUB_MANAGER' && <ManagerTraining token={token} />}
      {view === 'overview' && scopeReady && <TrainingOverview token={token} onSession={openSession} onHorse={openFitness} onSchedule={() => navigate('schedule')} onAlerts={() => navigate('alerts')} onCreatePlan={createPlanFor} assignedHorses={assignedHorses} assignedHorseIds={assignedHorseIds} personal={personal} />}
      {view === 'plans' && (!owner || horse) && <TrainingPlans key={owner ? horse.apiId : personal ? 'mine' : 'club'} ownerHorse={horse} token={token} role={role} userId={userId} filterTrainerId={personal ? userId : undefined} assignedHorses={assignedHorses} reloadHorses={roster.reload} availableHorses={personal ? assignedHorses : roster.data} initialCreateHorseId={createPlanHorseId} onSession={openSession} onHorse={openFitness} onAddSession={startScheduling} refreshKey={refreshKey} selectedPlanId={selectedPlanId} onPlanChange={setSelectedPlanId} />}
      {(view === 'schedule' || view === 'session') && (!owner || horse) && scopeReady && <TrainingSchedule page={ownerPage} setPage={setOwnerPage} ownerHorseId={owner ? displayedHorseId : undefined} token={token} role={role} userId={userId} horseIds={personal ? assignedHorseIds : undefined} sessionId={view === 'session' ? sessionId : null} initialAction={sessionAction} planToSchedule={planToSchedule} onSession={openSession} onBack={() => navigate(sessionBackView)} onHorse={openFitness} onDone={saved} refreshKey={refreshKey} readOnly={owner} />}
      {view === 'cancel-requests' && <TrainingCancelRequests token={token} role={role} onSession={openSession} />}
      {view === 'alerts' && <TrainingAlerts token={token} role={role} userId={userId} horses={roster.data} assignedHorseIds={assignedHorseIds} onSession={openSession} onHorse={openFitness} />}
      {view === 'pending' && role === 'VETERINARIAN' && <PendingVitals token={token} onSession={openSession} />}
      {view === 'fitness' && (!owner || horse) && <FitnessView canViewSimulations={role === 'CLUB_MANAGER' || role === 'VETERINARIAN' || (trainer && assignedHorseIds?.has(String(displayedHorseId)))} page={ownerPage} setPage={setOwnerPage} ownerHorse={horse} token={token} horseId={displayedHorseId} onSession={openSession} onBack={owner ? undefined : () => navigate(fitnessBackView)} />}
    </div>
  )
  const content = ['plans', 'schedule', 'session', 'cancel-requests', 'overview'].includes(view)
    ? <TrainingRulesProvider token={token}>{workspace}</TrainingRulesProvider>
    : workspace

  if (!staffRole) return content

  function resetSelection() {
    setSelectedPlanId(null)
    selectView(null)
  }

  const navigation = tabs.map(([key, label, icon]) => ({
    key, label, icon, href: staffLink(key),
  }))

  if (role === 'HEAD_TRAINER') {
    navigation.push(
      { key: 'diet-plans', label: 'Đề xuất khẩu phần', icon: 'clipboard', href: '/training/diet-plans' },
      { key: 'care', label: 'Chăm sóc hằng ngày', icon: 'farrier', href: '/training/care' },
      { key: 'races', label: 'Giải đua', icon: 'horse', href: '/training/races' },
      { key: 'health', label: 'Bản đồ sức khỏe', icon: 'cross', href: '/training/health' },
      { key: 'incidents', label: 'Sự cố chuồng trại', icon: 'bell', href: '/training/incidents' },
    )
  }

  return (
    <DashboardShell className="training-staff" role={staffRole} home={getWorkspacePath(role)} onNavigate={resetSelection} navigation={navigation} page={medicalPage || (profile ? 'profile' : activeTab)}
      mainId="training-main" actions={<StaffTrainingAccount user={user} roleLabel={staffRole} token={token} profile={profile} />}>
      {children ?? (profile ? <StaffProfile user={user} /> : content)}
    </DashboardShell>
  )
}

function StaffTrainingAccount({ user, roleLabel, token, profile }) {
  const name = user.fullName?.trim() || roleLabel
  const parts = name.split(/\s+/)
  const initials = (parts.length > 1 ? parts[0][0] + parts.at(-1)[0] : parts[0][0]).toLocaleUpperCase('vi')

  useEffect(() => {
    document.title = `${profile ? 'Hồ sơ cá nhân' : roleLabel} | HorseMaster`
  }, [profile, roleLabel])

  return (
    <div className="vet-account training-account">
      <AdmissionNotifications token={token} role={user.role} />
      <a className="account-profile-link" href={getStaffProfilePath(user.role)} aria-label={`Hồ sơ cá nhân · ${name}`} aria-current={profile ? 'page' : undefined}>
        <span className="vet-avatar" aria-hidden="true">{initials}</span>
        <strong className="training-account-name" title={name}>{name}</strong>
      </a>
    </div>
  )
}
