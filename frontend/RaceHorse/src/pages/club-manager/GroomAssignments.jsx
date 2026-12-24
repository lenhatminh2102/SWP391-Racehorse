import { useState } from 'react'
import { listManagedStalls, listStaffWorkload } from '../../../client-api/managerService.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { ManagerIcon } from '../../layouts/ManagerLayout.jsx'
import GroomAssignmentDialog, { GroomRoster } from './GroomAssignmentDialog.jsx'
import { Initials, PageControls, PageHeading, Panel, QueryFeedback, Status } from './ManagerPanels.jsx'
import { filterStalls, groomLabel, stallStatuses } from './stallRules.js'

const pageSize = 12
const allStalls = { groomId: 'all', areaId: '', search: '' }

export default function GroomAssignments({ token }) {
  const board = useApiQuery(listManagedStalls, token, { keepPreviousData: true })
  const workload = useApiQuery(listStaffWorkload, token, { keepPreviousData: true })
  const [filters, setFilters] = useState(allStalls)
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const stalls = board.data ?? []
  const grooms = workload.data?.grooms ?? []
  const areas = new Map(stalls.map(({ area }) => [String(area.id), area.name]))
  const unassigned = stalls.filter((stall) => stall.groomId == null).length
  const visible = filterStalls(stalls, filters)
  const totalPages = Math.ceil(visible.length / pageSize)
  const currentPage = Math.max(0, Math.min(page, totalPages - 1))
  const rows = visible.slice(currentPage * pageSize, (currentPage + 1) * pageSize)
  const selected = grooms.find((person) => person.id === filters.groomId)
  const loading = board.loading || workload.loading
  const filtered = filters.groomId !== 'all' || filters.search || filters.areaId

  function filter(changes) {
    setFilters({ ...filters, ...changes })
    setPage(0)
  }

  function refresh(message, error = false) {
    setEditing(null)
    setFeedback(message ? { message, error } : null)
    board.reload()
    workload.reload()
  }

  return (
    <div className="groom-assignments">
      <PageHeading page="grooms" action={<div className="mgr-list-tools">
        <button className="mgr-secondary-button" type="button" onClick={() => refresh()} disabled={loading}>
          {loading ? 'Đang cập nhật…' : 'Làm mới'}
        </button>
        <a className="mgr-primary-button" href="/manager/staff?role=GROOM"><ManagerIcon name="users" />Quản lý tài khoản Groom</a>
      </div>} />
      {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'groom-warning' : 'mgr-live-message'}>
        {feedback.message}
      </p>}
      <div className="groom-layout">
        <Panel title="Đội ngũ Groom" subtitle={workload.data && `${grooms.length} người đang hoạt động`} className="groom-team">
          <div className="groom-filter" role="group" aria-label="Lọc theo phân công">
            <button type="button" aria-pressed={filters.groomId === 'all'} onClick={() => filter({ groomId: 'all' })}>
              Tất cả ô <b>{board.data ? stalls.length : '—'}</b>
            </button>
            <button type="button" aria-pressed={filters.groomId === 'unassigned'} onClick={() => filter({ groomId: 'unassigned' })}>
              Chưa phân công <b>{board.data ? unassigned : '—'}</b>
            </button>
          </div>
          <GroomRoster compactFilter stalls={stalls} workload={workload} selectedId={filters.groomId}
            onSelect={(id) => filter({ groomId: id })} />
        </Panel>
        <Panel title={selected?.fullName ?? (filters.groomId === 'unassigned' ? 'Ô chưa phân công' : 'Danh sách ô chuồng')}
          subtitle={board.data && `${visible.length} ô · ${visible.filter((stall) => stall.horse).length} ngựa`}
          action={<a className="mgr-link" href="/manager/stalls"><ManagerIcon name="grid" />Sơ đồ chuồng</a>}
          className="groom-stalls">
          <div className="mgr-filters">
            <select value={filters.areaId} aria-label="Khu chuồng" onChange={(event) => filter({ areaId: event.target.value })}>
              <option value="">Tất cả khu</option>
              {[...areas].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <div className="mgr-list-tools mgr-search">
              <VetIcon name="search" />
              <input type="search" aria-label="Tìm ô, ngựa hoặc Groom" placeholder="Tìm ô, ngựa hoặc Groom"
                value={filters.search} onChange={(event) => filter({ search: event.target.value })} />
            </div>
            {filtered && <button className="mgr-link" type="button" onClick={() => filter(allStalls)}>Xóa lọc</button>}
          </div>
          <QueryFeedback query={board} loadingLabel="Đang tải ô chuồng…" />
          {board.data && !rows.length && <p className="mgr-empty">
            {filtered ? 'Không có ô chuồng phù hợp với bộ lọc.' : 'Chưa có ô chuồng trong hệ thống.'}
          </p>}
          {rows.length > 0 && <table className="mgr-table">
            <thead><tr><th>Ô chuồng</th><th>Ngựa</th><th>Groom phụ trách</th><th>Thao tác</th></tr></thead>
            <tbody>{rows.map((stall) => {
              const assigned = stall.groomId != null
              const action = assigned ? 'Đổi Groom' : 'Chọn Groom'
              return <tr key={stall.id}>
                <td><b>{stall.code}</b><small>{stall.area.name}</small></td>
                <td data-label="Ngựa">{stall.horse ? <>{stall.horse.name}<small>{stall.horse.code}</small></> : stallStatuses[stall.status] ?? stall.status}</td>
                <td data-label="Groom">{assigned
                  ? <div className="mgr-person-cell"><Initials name={stall.groomName} /><div>{groomLabel(stall)}<small>#{stall.groomId}</small></div></div>
                  : <Status tone="amber">Chưa phân công</Status>}</td>
                <td><button type="button" className={assigned ? 'mgr-small-button' : 'mgr-primary-button'}
                  aria-label={`${action} cho ô ${stall.code}`} disabled={loading || !workload.data}
                  onClick={() => { setFeedback(null); setEditing(stall) }}>
                  <VetIcon name={assigned ? 'edit' : 'plus'} />{action}
                </button></td>
              </tr>
            })}</tbody>
          </table>}
          <PageControls data={{ totalPages }} page={currentPage} onPage={setPage} />
        </Panel>
      </div>
      {editing && <GroomAssignmentDialog token={token} stall={editing} stalls={stalls} workload={workload}
        onClose={() => setEditing(null)} onSaved={refresh} onConflict={(message) => refresh(message, true)} />}
    </div>
  )
}
