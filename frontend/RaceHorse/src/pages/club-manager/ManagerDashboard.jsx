import { useState } from 'react'
import { admissionShiftLabels } from '../../../client-api/admissionService.js'
import { listManagedStalls, listManagerAdmissions, dashboardHorses, listStaff } from '../../../client-api/managerService.js'
import { sharedClient } from '../../../client-api/sharedClient.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { ManagerIcon } from '../../layouts/ManagerLayout.jsx'
import { getOwnerToday } from '../horse-owner/horseDates.js'
import { Panel, QueryFeedback, StatCard } from './ManagerPanels.jsx'
import overviewPhoto from '../../assets/images/pexels-1996338.jpg'
import './ManagerWorkspace.css'
import './ManagerDashboard.css'

const admissionStages = [
  { status: 'SUBMITTED', label: 'Hồ sơ chưa hẹn khám', tone: 'new' },
  { status: 'WAITING_STALL', label: 'Trong hàng chờ', tone: 'waiting' },
  { status: 'SCHEDULED', label: 'Đã hẹn khám', tone: 'scheduled' },
  { status: 'RETURNED', label: 'Chờ bổ sung', tone: 'returned' },
]

const stallStages = [
  { status: 'OCCUPIED', label: 'Có ngựa', tone: 'occupied' },
  { status: 'AVAILABLE', label: 'Ô trống', tone: 'available' },
  { status: 'RESERVED', label: 'Đã giữ chỗ', tone: 'reserved' },
  { status: 'MAINTENANCE', label: 'Bảo trì', tone: 'maintenance' },
  { status: 'CLOSED', label: 'Đóng', tone: 'closed' },
  { status: 'UNAVAILABLE', label: 'Chưa thể xếp', tone: 'unavailable' },
]

const number = new Intl.NumberFormat('vi-VN')
const percent = new Intl.NumberFormat('vi-VN', { style: 'percent' })
const longDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' })
const shortDate = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })

async function loadAdmissionStages({ token, signal }) {
  const status = admissionStages.map(stage => stage.status).join(',')
  const page = await listManagerAdmissions({ token, signal, status, size: 50 })
  if (page.items.length === page.totalItems) {
    return admissionStages.map(stage => {
      const items = page.items.filter(item => item.status === stage.status)
      return { ...stage, count: items.length, items: items.slice(0, 3) }
    })
  }
  // A partial page cannot give exact per-status counts. Keep the extra reads bounded.
  return Promise.all(admissionStages.map(async (stage) => {
    const result = await listManagerAdmissions({ token, signal, status: stage.status })
    return { ...stage, count: result.totalItems, items: result.items }
  }))
}

// Cache each section independently without caching operational lists on other pages.
function dashboardQuery(key, load) {
  const read = sharedClient((_, options) => load(options), 'manager-dashboard', 10_000)
  return ({ token, signal }) => read(key, { token, signal })
}

const loadHorses = dashboardQuery('horses', dashboardHorses)
const loadStaff = dashboardQuery('staff', options => listStaff({ ...options, size: 1 }))
const loadAdmissions = dashboardQuery('admissions', loadAdmissionStages)
const loadStalls = dashboardQuery('stalls', listManagedStalls)

function MetricLink({ query, href, children }) {
  if (query.loading) return 'Đang tải…'
  if (query.error) return <button type="button" className="mgr-link mgr-overview-retry" onClick={query.reload}>Thử lại</button>
  return <a className="mgr-link" href={href}>{children}<VetIcon name="arrowRight" /></a>
}

function AdmissionsChart({ query, selectedStatus, onSelect }) {
  const stages = query.data
  const max = stages ? Math.max(1, ...stages.map((stage) => stage.count)) : 1
  return (
    <div id="mgr-overview-admissions" className="tw:flex tw:min-w-0 tw:scroll-mt-20" tabIndex={-1}>
      <Panel className="tw:flex-1" title="Hồ sơ nhập chuồng" subtitle="Chọn trạng thái để lọc danh sách bên dưới.">
        <QueryFeedback query={query} loadingLabel="Đang tải số liệu hồ sơ…" />
        {stages && <div className="tw:px-[.85rem] tw:pt-[.55rem] tw:pb-[.95rem]">
          <div className="tw:grid tw:gap-[.22rem]" role="group" aria-label="Lọc hồ sơ theo trạng thái">
            {stages.map(({ status, label, tone, count }) => (
              <button className="mgr-admission-bar tw:grid tw:min-h-[3.35rem] tw:grid-cols-[minmax(0,1fr)_auto] tw:items-center tw:gap-x-[.7rem] tw:gap-y-[.38rem] tw:px-[.62rem] tw:py-[.48rem] tw:text-start"
                data-tone={tone} key={status} type="button"
                aria-controls="mgr-overview-dossiers" aria-pressed={status === selectedStatus}
                aria-label={`${label}, ${number.format(count)} hồ sơ`}
                onClick={() => onSelect(status === selectedStatus ? null : status)}>
                <span className="tw:text-[.87rem] tw:font-[650]">{label}</span>
                <strong className="tw:text-[.94rem] tw:tabular-nums">{number.format(count)}</strong>
                <span className="tw:col-span-full tw:h-[.55rem] tw:overflow-hidden tw:rounded-full tw:bg-(--overview-track)" aria-hidden="true">
                  <span className="tw:block tw:h-full tw:rounded-full tw:bg-(--stage-bar)" style={{ width: `${count / max * 100}%` }} />
                </span>
              </button>
            ))}
          </div>
        </div>}
      </Panel>
    </div>
  )
}

function StallsChart({ query }) {
  const stalls = query.data
  const parts = stalls && stallStages.map((stage) => ({
    ...stage,
    count: stalls.filter((stall) => stall.status === stage.status).length,
  })).filter((part) => part.status !== 'UNAVAILABLE' || part.count > 0)
  const total = parts?.reduce((sum, part) => sum + part.count, 0) ?? 0
  let offset = 0
  const stops = parts?.filter((part) => part.count > 0).map((part) => {
    const start = offset
    offset += part.count
    return `var(--chart-${part.tone}) ${start / total * 100}% ${offset / total * 100}%`
  })

  return (
    <div id="mgr-overview-stalls" className="tw:flex tw:min-w-0 tw:scroll-mt-20" tabIndex={-1}>
      <Panel className="tw:flex-1" title="Tình trạng ô chuồng" subtitle="Tỷ lệ sử dụng ở tất cả các khu" action={<a className="mgr-link" href="/manager/stalls">Xem sơ đồ<VetIcon name="chevronRight" /></a>}>
        <QueryFeedback query={query} loadingLabel="Đang tải số liệu ô chuồng…" />
        {stalls && (total > 0 ? (
          <div className="mgr-stall-chart">
            <div className="mgr-stall-ring" style={{ background: `conic-gradient(${stops.join(', ')})` }}>
              <div><strong>{number.format(total)}</strong><span>ô chuồng</span></div>
            </div>
            <dl className="mgr-stall-legend tw:m-0 tw:grid tw:min-w-0">
              {parts.map(({ status, tone, label, count }) => (
                <div key={status} className="tw:flex tw:items-center tw:justify-between tw:gap-[.35rem] tw:py-[.47rem]">
                  <dt><span data-tone={tone} aria-hidden="true" />{label}</dt>
                  <dd>{number.format(count)} <small>{percent.format(count / total)}</small></dd>
                </div>
              ))}
            </dl>
          </div>
        ) : <p className="mgr-empty">Chưa có ô chuồng trong hệ thống.</p>)}
      </Panel>
    </div>
  )
}

function AdmissionPreview({ stages, selectedStatus, clearFilter }) {
  const selected = stages.find((stage) => stage.status === selectedStatus)
  const groups = selected ? [selected] : stages
  const rows = groups.flatMap(({ tone, label, items }) => items.map((dossier) => ({ dossier, tone, label }))).slice(0, 5)
  const total = groups.reduce((sum, group) => sum + group.count, 0)
  return (
    <div id="mgr-overview-dossiers" className="tw:scroll-mt-20">
      <Panel title="Hồ sơ cần theo dõi" action={
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-[.85rem] tw:gap-y-[.15rem]">
          {selected && <button className="mgr-secondary-button" type="button" onClick={clearFilter}>Xóa lọc</button>}
          <a className="mgr-link" href="/manager/horses">Mở danh sách ngựa<VetIcon name="chevronRight" /></a>
        </div>
      }>
        <p className="tw:bg-(--overview-focus-bg) tw:px-[1.1rem] tw:py-[.7rem] tw:text-[.78rem] tw:text-(color:--overview-muted)" aria-live="polite">
          {selected ? `${selected.label} · ` : ''}{rows.length < total ? `${number.format(rows.length)} trên ` : ''}{number.format(total)} hồ sơ
        </p>
        {rows.length ? <ul className="mgr-dossier-list tw:m-0 tw:list-none tw:p-0">
          {rows.map(({ dossier, tone, label }) => {
            const name = dossier.horse?.name || `Hồ sơ ${dossier.id}`
            const date = (dossier.arrivalDate || dossier.submittedAt)?.slice(0, 10)
            const eventLabel = dossier.arrivalDate ? 'Ngày hẹn' : 'Ngày nộp'
            return <li key={dossier.id}>
              <a href={`/manager/admissions/${dossier.id}`} aria-label={`Mở hồ sơ ${name}`}>
                <span className="mgr-dossier-icon tw:grid tw:size-[2.35rem] tw:place-items-center tw:rounded-[.45rem] tw:bg-(--overview-track) tw:text-[#825d43]">
                  <ManagerIcon name="horse" />
                </span>
                <span className="mgr-dossier-horse">
                  <strong>{name}</strong>
                  <small>{[dossier.horse?.code, dossier.owner?.fullName].filter(Boolean).join(' · ')}</small>
                </span>
                {date && <span className="mgr-dossier-date"><small>{eventLabel}</small>
                  <time dateTime={date}>{shortDate.format(new Date(`${date}T00:00:00Z`))}</time>
                  {dossier.arrivalDate && dossier.shiftType && <small>{admissionShiftLabels[dossier.shiftType]}</small>}
                </span>}
                <span className="mgr-dossier-status" data-tone={tone}>{dossier.statusLabel || label}</span>
                <span className="mgr-dossier-arrow"><VetIcon name="chevronRight" /></span>
              </a>
            </li>
          })}
        </ul> : <p className="mgr-empty">{selected ? 'Chưa có hồ sơ ở trạng thái này.' : 'Chưa có hồ sơ đang xử lý.'}</p>}
      </Panel>
    </div>
  )
}

export default function ManagerDashboard({ token }) {
  return token ? <DashboardContent token={token} /> : null
}

function DashboardContent({ token }) {
  const horses = useApiQuery(loadHorses, token, { showPageLoading: false })
  const staff = useApiQuery(loadStaff, token, { showPageLoading: false })
  const admissions = useApiQuery(loadAdmissions, token, { showPageLoading: false })
  const stalls = useApiQuery(loadStalls, token, { showPageLoading: false })
  const [selectedStatus, setSelectedStatus] = useState(null)
  const today = getOwnerToday()
  const metrics = [
    { icon: 'horse', label: 'Ngựa đang ở CLB', value: horses.data?.totalItems, query: horses, href: '/manager/horses', link: 'Xem đàn ngựa' },
    { icon: 'list', label: 'Hồ sơ đang xử lý', value: admissions.data?.reduce((sum, stage) => sum + stage.count, 0), query: admissions, href: '#mgr-overview-admissions', link: 'Xem trạng thái', tone: 'amber' },
    { icon: 'box', label: 'Ô chuồng trống', value: stalls.data?.filter((stall) => stall.status === 'AVAILABLE').length, query: stalls, href: '/manager/stalls', link: 'Xem chuồng', tone: 'green' },
    { icon: 'users', label: 'Tài khoản nhân sự', value: staff.data?.totalItems, query: staff, href: '/manager/staff', link: 'Xem nhân sự', tone: 'rose' },
  ]

  return (
    <div className="mgr-overview">
      <div className="mgr-overview-top">
        <header className="mgr-overview-heading">
          <img src={overviewPhoto} alt="" width="1000" height="667" fetchPriority="high" />
          <time dateTime={today}>
            <ManagerIcon name="calendar" />{longDate.format(new Date(`${today}T00:00:00Z`))}
          </time>
          <h1>Tổng quan quản lý</h1>
          <a className="mgr-overview-cta" href="#mgr-overview-admissions">
            Hồ sơ nhập chuồng<VetIcon name="arrowRight" />
          </a>
        </header>
        <section className="mgr-metrics" aria-label="Chỉ số vận hành">
          {metrics.map(({ icon, label, value, query, href, link, tone }) => (
            <StatCard key={label} icon={icon} label={label} tone={tone}
              value={value == null ? '—' : number.format(value)}
              foot={<MetricLink query={query} href={href}>{link}</MetricLink>} />
          ))}
        </section>
      </div>
      <div className="mgr-overview-charts">
        <AdmissionsChart query={admissions} selectedStatus={selectedStatus} onSelect={setSelectedStatus} />
        <StallsChart query={stalls} />
      </div>
      {admissions.data && <AdmissionPreview stages={admissions.data} selectedStatus={selectedStatus} clearFilter={() => setSelectedStatus(null)} />}
    </div>
  )
}
