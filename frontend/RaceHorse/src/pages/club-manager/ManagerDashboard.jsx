import { useState } from 'react'
import { admissionShiftLabels } from '../../../api/admissionService.js'
import { listManagedStalls, listManagerAdmissions, listManagerHorses, listStaff } from '../../../api/managerService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { ManagerIcon } from '../../layouts/ManagerLayout.jsx'
import { getOwnerToday } from '../horse-owner/horseDates.js'
import { Panel, QueryFeedback, StatCard } from './ManagerPanels.jsx'
import './ManagerDashboard.css'

const admissionStages = [
  { status: 'SUBMITTED', label: 'Chờ xem hồ sơ', tone: 'new' },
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
]

const number = new Intl.NumberFormat('vi-VN')
const percent = new Intl.NumberFormat('vi-VN', { style: 'percent' })
const longDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' })
const shortDate = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })

async function loadAdmissionStages({ token, signal }) {
  return Promise.all(admissionStages.map(async (stage) => {
    const result = await listManagerAdmissions({ token, signal, status: stage.status })
    return { ...stage, count: result.totalItems, items: result.items }
  }))
}

function MetricLink({ query, href, children }) {
  if (query.loading) return 'Đang tải…'
  if (query.error) return <button type="button" className="mgr-link mgr-overview-retry" onClick={query.reload}>Thử lại</button>
  return <a className="mgr-link" href={href}>{children}</a>
}

function AdmissionsChart({ query, selectedStatus, onSelect }) {
  const stages = query.data
  const max = stages ? Math.max(1, ...stages.map((stage) => stage.count)) : 1
  return (
    <div id="mgr-overview-admissions" className="mgr-overview-chart">
      <Panel title="Hồ sơ nhập chuồng" subtitle="Số hồ sơ đang xử lý theo trạng thái">
        <QueryFeedback query={query} loadingLabel="Đang tải số liệu hồ sơ…" />
        {stages && <div className="mgr-admission-chart">
          <div className="mgr-admission-bars" role="group" aria-label="Lọc hồ sơ theo trạng thái">
            {stages.map(({ status, label, tone, count }) => (
              <button className="mgr-admission-bar" data-tone={tone} key={status} type="button"
                aria-controls="mgr-overview-dossiers" aria-pressed={status === selectedStatus}
                aria-label={`${label}, ${number.format(count)} hồ sơ`}
                onClick={() => onSelect(status === selectedStatus ? null : status)}>
                <span>{label}</span>
                <strong>{number.format(count)}</strong>
                <span className="mgr-admission-track" aria-hidden="true"><span style={{ width: `${count / max * 100}%` }} /></span>
              </button>
            ))}
          </div>
          <p className="mgr-chart-guide">Chọn trạng thái để lọc danh sách hồ sơ bên dưới.</p>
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
  }))
  const total = parts?.reduce((sum, part) => sum + part.count, 0) ?? 0
  let offset = 0
  const stops = parts?.filter((part) => part.count > 0).map((part) => {
    const start = offset
    offset += part.count
    return `var(--chart-${part.tone}) ${start / total * 100}% ${offset / total * 100}%`
  })

  return (
    <div id="mgr-overview-stalls" className="mgr-overview-chart">
      <Panel title="Tình trạng ô chuồng" subtitle="Phân bổ theo trạng thái sử dụng">
        <QueryFeedback query={query} loadingLabel="Đang tải số liệu ô chuồng…" />
        {stalls && (total > 0 ? (
          <div className="mgr-stall-chart">
            <div className="mgr-stall-ring" style={{ background: `conic-gradient(${stops.join(', ')})` }}>
              <div><strong>{number.format(total)}</strong><span>ô chuồng</span></div>
            </div>
            <dl className="mgr-stall-legend">
              {parts.map(({ status, tone, label, count }) => (
                <div key={status}>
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
    <div id="mgr-overview-dossiers">
      <Panel title="Hồ sơ cần theo dõi" action={
        <div className="mgr-overview-actions">
          {selected && <button className="mgr-secondary-button" type="button" onClick={clearFilter}>Xóa lọc</button>}
          <a className="mgr-link" href="/manager/horses">Mở danh sách ngựa <span aria-hidden="true">→</span></a>
        </div>
      }>
        <p className="mgr-dossier-summary" aria-live="polite">
          {selected ? `${selected.label} · ` : ''}{rows.length < total ? `${number.format(rows.length)} trên ` : ''}{number.format(total)} hồ sơ
        </p>
        {rows.length ? <ul className="mgr-dossier-list">
          {rows.map(({ dossier, tone, label }) => {
            const name = dossier.horse?.name || `Hồ sơ ${dossier.id}`
            const date = (dossier.arrivalDate || dossier.submittedAt)?.slice(0, 10)
            const eventLabel = dossier.arrivalDate ? 'Ngày hẹn' : 'Ngày nộp'
            return <li key={dossier.id}>
              <a href={`/manager/admissions/${dossier.id}`} aria-label={`Mở hồ sơ ${name}`}>
                <span className="mgr-dossier-icon"><ManagerIcon name="horse" /></span>
                <span className="mgr-dossier-horse">
                  <strong>{name}</strong>
                  <small>{[dossier.horse?.code, dossier.owner?.fullName].filter(Boolean).join(' · ')}</small>
                </span>
                {date && <span className="mgr-dossier-date"><small>{eventLabel}</small>
                  <time dateTime={date}>{shortDate.format(new Date(`${date}T00:00:00Z`))}</time>
                  {dossier.arrivalDate && dossier.shiftType && <small>{admissionShiftLabels[dossier.shiftType]}</small>}
                </span>}
                <span className="mgr-dossier-status" data-tone={tone}>{dossier.statusLabel || label}</span>
                <span className="mgr-dossier-arrow" aria-hidden="true">→</span>
              </a>
            </li>
          })}
        </ul> : <p className="mgr-empty">{selected ? 'Chưa có hồ sơ ở trạng thái này.' : 'Chưa có hồ sơ đang xử lý.'}</p>}
      </Panel>
    </div>
  )
}

export default function ManagerDashboard({ token }) {
  const horses = useApiQuery(listManagerHorses, token)
  const staff = useApiQuery(listStaff, token, { size: 1 })
  const admissions = useApiQuery(loadAdmissionStages, token)
  const stalls = useApiQuery(listManagedStalls, token)
  const [selectedStatus, setSelectedStatus] = useState(null)
  const today = getOwnerToday()
  const metrics = [
    { icon: 'horse', label: 'Ngựa đang ở CLB', value: horses.data?.filter((horse) => horse.lifeStatus === 'ACTIVE').length, query: horses, href: '/manager/horses', link: 'Xem đàn ngựa' },
    { icon: 'list', label: 'Hồ sơ đang xử lý', value: admissions.data?.reduce((sum, stage) => sum + stage.count, 0), query: admissions, href: '#mgr-overview-admissions', link: 'Xem trạng thái', tone: 'amber' },
    { icon: 'box', label: 'Ô chuồng trống', value: stalls.data?.filter((stall) => stall.status === 'AVAILABLE').length, query: stalls, href: '#mgr-overview-stalls', link: 'Xem tình trạng ô chuồng', tone: 'green' },
    { icon: 'users', label: 'Tài khoản nhân sự', value: staff.data?.totalItems, query: staff, href: '/manager/staff', link: 'Xem nhân sự' },
  ]

  return (
    <div className="mgr-overview">
      <header className="mgr-overview-heading">
        <div>
          <h1>Tổng quan quản lý</h1>
          <p>Theo dõi đàn ngựa, hồ sơ nhập chuồng và tình trạng ô chuồng.</p>
        </div>
        <time dateTime={today}><ManagerIcon name="calendar" />{longDate.format(new Date(`${today}T00:00:00Z`))}</time>
      </header>
      <div className="mgr-stat-grid" aria-label="Chỉ số vận hành">
        {metrics.map(({ icon, label, value, query, href, link, tone }) => (
          <StatCard key={label} icon={icon} label={label} tone={tone}
            value={value == null ? '—' : number.format(value)}
            foot={<MetricLink query={query} href={href}>{link}</MetricLink>} />
        ))}
      </div>
      <div className="mgr-overview-charts">
        <AdmissionsChart query={admissions} selectedStatus={selectedStatus} onSelect={setSelectedStatus} />
        <StallsChart query={stalls} />
      </div>
      {admissions.data && <AdmissionPreview stages={admissions.data} selectedStatus={selectedStatus} clearFilter={() => setSelectedStatus(null)} />}
    </div>
  )
}
