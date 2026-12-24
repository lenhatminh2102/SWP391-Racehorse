import { useEffect, useRef, useState } from 'react'
import { getHorse, horseHealthStatuses } from '../../../client-api/horseService.js'
import { assignHorseToStall, listCheckedAdmissions, listManagedStalls, listStableAreas, listStaffWorkload, listStallAssignments, updateStallStatus } from '../../../client-api/managerService.js'
import { listAllClubTrainingHorses } from '../../../client-api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { ManagerIcon } from '../../layouts/ManagerLayout.jsx'
import GroomAssignmentDialog from './GroomAssignmentDialog.jsx'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import { PageHeading, QueryFeedback } from './ManagerPanels.jsx'
import StableAdmission from './StableAdmission.jsx'
import { StableAreaEditor, StableStallEditor } from './StableEditors.jsx'
import { filterStalls, groomLabel, stallChoices, stallStatuses as statuses } from './stallRules.js'
import './StableBoard.css'

const formatDateTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
})

function dateTime(value) {
  const time = new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : value + '+07:00')
  return Number.isFinite(time.getTime()) ? formatDateTime.format(time) : '—'
}

function AssignmentHistory({ token, horseId }) {
  const history = useApiQuery(listStallAssignments, token, { id: horseId })
  return (
    <section className="stable-history" aria-labelledby="stable-history-title">
      <h3 id="stable-history-title">Lịch sử xếp ô</h3>
      <QueryFeedback query={history} loadingLabel="Đang tải lịch sử…" />
      {history.data?.length === 0 && <p>Chưa có lần xếp ô được ghi nhận.</p>}
      {history.data?.length > 0 && <ol>
        {history.data.map((entry) => (
          <li key={entry.id}>
            <strong>{entry.stallCode ?? 'Ô chuồng'}</strong>
            <span>{dateTime(entry.movedInAt)} → {entry.movedOutAt ? dateTime(entry.movedOutAt) : 'Hiện tại'}</span>
            {entry.reason && <p>{entry.reason}</p>}
          </li>
        ))}
      </ol>}
    </section>
  )
}

function PlacementForm({ token, stall, available, ready, onSaved, onBusy, onConflict }) {
  const moving = Boolean(stall.horse)
  const horses = useApiQuery(listAllClubTrainingHorses, token, { enabled: !moving })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const submitting = useRef(false)
  const activeHorses = horses.data?.filter((horse) => horse.lifeStatus === 'ACTIVE') ?? []
  const canSubmit = moving ? available.length > 0 : activeHorses.length > 0

  async function submit(event) {
    event.preventDefault()
    if (submitting.current || !ready) return
    const form = new FormData(event.currentTarget)
    const horse = moving ? stall.horse : activeHorses.find((item) => String(item.id) === form.get('horseId'))
    const target = moving ? available.find((item) => String(item.id) === form.get('stallId')) : stall
    const reason = form.get('reason').trim()
    if (!horse || !target || !available.includes(target) || !reason) {
      setError('Chọn ngựa, ô đích còn trống và nhập lý do.')
      return
    }

    submitting.current = true
    setSaving(true)
    onBusy(true)
    setError('')
    try {
      await assignHorseToStall({ token, id: horse.id, stallId: target.id, reason })
      onSaved(target, horse)
    } catch (requestError) {
      if (requestError.status === 409) onConflict(requestError.message)
      else setError(requestError.message)
    } finally {
      submitting.current = false
      setSaving(false)
      onBusy(false)
    }
  }

  return (
    <form className="stable-placement" onSubmit={submit}>
      <fieldset disabled={saving || !ready || !canSubmit}>
        <legend>{moving ? 'Chuyển ô' : 'Xếp ngựa vào ô'}</legend>
        {moving ? <label>Ô đích
          <select name="stallId" required defaultValue="">
            <option value="" disabled>Chọn ô trống</option>
            {available.map((target) => (
              <option key={target.id} value={target.id}>{target.area.name} / {target.code}{target.area.quarantine ? ' (cách ly)' : ''}</option>
            ))}
          </select>
        </label> : <label>Ngựa đang ở CLB
          <select name="horseId" required defaultValue="">
            <option value="" disabled>Chọn ngựa</option>
            {activeHorses.map((horse) => (
              <option key={horse.id} value={horse.id}>{horse.name} ({horse.code}){horse.stallCode ? ` / Ô ${horse.stallCode}` : ' / Chưa xếp ô'}</option>
            ))}
          </select>
        </label>}
        <label>Lý do<textarea name="reason" maxLength={200} rows={2} required /></label>
        <button className="mgr-primary-button" type="submit">{saving ? 'Đang lưu…' : moving ? 'Xác nhận chuyển ô' : 'Xác nhận xếp ô'}</button>
      </fieldset>
      {!moving && <QueryFeedback query={horses} loadingLabel="Đang tải ngựa đã nhập CLB…" />}
      {moving && available.length === 0 && <p role="status">Hiện chưa có ô đích còn trống.</p>}
      {!moving && horses.data && !activeHorses.length && <p role="status">CLB chưa có ngựa đủ điều kiện xếp ô.</p>}
      {error && <p className="stable-error" role="alert">{error}</p>}
    </form>
  )
}

export default function StableBoard({ token }) {
  const board = useApiQuery(listManagedStalls, token, { keepPreviousData: true })
  const admissions = useApiQuery(listCheckedAdmissions, token)
  const areas = useApiQuery(listStableAreas, token, { keepPreviousData: true })
  const [areaId, setAreaId] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [choosingGroom, setChoosingGroom] = useState(false)
  const workload = useApiQuery(listStaffWorkload, token, { enabled: choosingGroom })
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [placementError, setPlacementError] = useState('')
  const detailHeading = useRef(null)
  const selectedButton = useRef(null)
  const areaControl = useRef(null)
  const stalls = board.data ?? []
  const available = stallChoices(stalls)
  const disabled = busy || board.loading || Boolean(board.error)
  const selected = stalls.find((stall) => stall.id === selectedId)
  const selectedHorse = useApiQuery(getHorse, token, { id: selected?.horse?.id, enabled: Boolean(selected?.horse?.id) })
  const visibleAreas = areas.data?.filter((area) => !area.medicineStore) ?? []
  const selectedArea = visibleAreas.find((area) => String(area.id) === areaId)
  const filters = Object.entries(statuses).filter(([value]) =>
    value !== 'UNAVAILABLE' || status === value || stalls.some((stall) => stall.status === value))
  const areaStalls = stalls.filter((stall) => !areaId || String(stall.area.id) === areaId)
  const visible = filterStalls(areaStalls, { status, search })
  const groups = visible.reduce((byArea, stall) => {
    const group = byArea.get(stall.area.id)
    if (group) group.stalls.push(stall)
    else byArea.set(stall.area.id, { area: stall.area, stalls: [stall] })
    return byArea
  }, new Map())

  useEffect(() => {
    if (selectedId != null) detailHeading.current?.focus()
  }, [selectedId])

  function refresh() {
    setPlacementError('')
    setNotice('')
    board.reload()
    admissions.reload()
    areas.reload()
  }

  async function changeStatus(event) {
    event.preventDefault()
    const status = new FormData(event.currentTarget).get('status')
    if (disabled || !status || status === selected.status) return
    setBusy(true)
    try {
      await updateStallStatus({ token, id: selected.id, status })
      setPlacementError('')
      setNotice(`Ô ${selected.code} đã chuyển sang trạng thái “${statuses[status]}”.`)
      setStatus('')
      board.reload()
    } catch (error) {
      handleConflict(error.message)
    } finally {
      setBusy(false)
    }
  }

  function handleSaved(target, horse, warnings = []) {
    setPlacementError('')
    setNotice([`Đã xếp ${horse.name} vào ô ${target.code}.`, ...warnings].join(' '))
    admissions.reload()
    setAreaId(String(target.area.id))
    setStatus('')
    setSearch('')
    setSelectedId(target.id)
    board.reload()
  }

  function handleConflict(message) {
    setNotice('')
    setPlacementError(message)
    admissions.reload()
    board.reload()
  }

  function handleAreaSaved(area) {
    const key = String(area.id)
    if (key !== areaId) setSelectedId(null)
    setAreaId(key)
    setStatus('')
    setSearch('')
    refresh()
    setNotice(`Đã lưu khu chuồng ${area.name}.`)
  }

  function handleStallSaved(stall) {
    setAreaId(String(stall.area.id))
    setStatus('')
    setSearch('')
    setSelectedId(stall.id)
    refresh()
    setNotice(`Đã lưu ô chuồng ${stall.code}.`)
  }

  return (
    <div className="stable-board">
      <PageHeading page="stalls" action={
        <div className="mgr-list-tools">
          <StableAreaEditor token={token} disabled={busy} onSaved={handleAreaSaved} />
          <StableStallEditor token={token} areas={visibleAreas} defaultAreaId={areaId} disabled={busy} onSaved={handleStallSaved} />
          <button className="mgr-secondary-button" type="button" disabled={busy || board.loading || admissions.loading} onClick={refresh}>
            {board.loading || admissions.loading ? 'Đang cập nhật…' : 'Làm mới'}
          </button>
        </div>
      } />
      <StableAdmission token={token} admissions={admissions} stalls={stalls} disabled={disabled}
        onBusy={setBusy} onSaved={handleSaved} onConflict={handleConflict} />
      {notice && <p className="stable-notice" role="status">{notice}</p>}
      {placementError && <p className="stable-error" role="alert">{placementError}</p>}
      <section className="stable-toolbar" aria-labelledby="stable-map-title">
        <div className="stable-filters">
          <div><h2 id="stable-map-title">Sơ đồ chuồng</h2>
            {board.data && <p aria-live="polite">{visible.length} ô trong {groups.size} khu</p>}
          </div>
          <label>Khu chuồng<select ref={areaControl} value={areaId} onChange={(event) => setAreaId(event.target.value)}>
            <option value="">Tất cả khu</option>
            {visibleAreas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
          </select></label>
          <label>Tìm ô, ngựa hoặc Groom<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Mã ô, tên ngựa hoặc tên Groom" /></label>
        </div>
        <QueryFeedback query={areas} loadingLabel="Đang tải các khu chuồng…" />
        <QueryFeedback query={board} loadingLabel="Đang tải ô chuồng…" />
        {selectedArea && <div className="stable-area-tools">
          <div>
            <strong>{selectedArea.name}{selectedArea.quarantine && ' · Cách ly'}</strong>
            {selectedArea.description && <p>{selectedArea.description}</p>}
          </div>
          <StableAreaEditor key={selectedArea.id} token={token} area={selectedArea} disabled={busy} onSaved={handleAreaSaved} />
        </div>}
        {board.data && <div className="stable-counts" role="group" aria-label="Lọc theo trạng thái ô">
          {[['', 'Tất cả ô'], ...filters].map(([value, label]) => (
            <button key={value} type="button" data-status={value} aria-pressed={status === value} onClick={() => setStatus(value)}>
              <strong>{value ? areaStalls.filter((stall) => stall.status === value).length : areaStalls.length}</strong>
              <span>{label}</span>
            </button>
          ))}
        </div>}
      </section>
      <div className="stable-layout">
        <div className="stable-groups">
          {board.data && groups.size === 0 && <div className="mgr-empty">
            <p>{stalls.length ? 'Không có ô chuồng phù hợp với bộ lọc.' : 'Chưa có ô chuồng trong hệ thống.'}</p>
            {stalls.length > 0 && <button type="button" className="mgr-secondary-button" onClick={() => { setSearch(''); setStatus(''); setAreaId('') }}>Xóa lọc</button>}
          </div>}
          {[...groups.values()].map(({ area, stalls: groupStalls }) => (
            <section className="stable-area" key={area.id} aria-labelledby={`stable-area-${area.id}`}>
              <div className="stable-area-title">
                <h2 id={`stable-area-${area.id}`}>{area.name}</h2>
                <span>{groupStalls.length} ô{area.quarantine ? ' · Cách ly' : ''}</span>
              </div>
              <ul className="stable-stalls">
                {groupStalls.map((stall) => (
                  <li key={stall.id}>
                    <button className="stable-stall" type="button" data-status={stall.status}
                      aria-pressed={selectedId === stall.id} aria-controls="stable-inspector" disabled={disabled}
                      onClick={(event) => {
                        selectedButton.current = event.currentTarget
                        setPlacementError('')
                        if (selectedId === stall.id) detailHeading.current?.focus()
                        else setSelectedId(stall.id)
                      }}>
                      <strong>{stall.code}{selectedId === stall.id && <VetIcon name="check" />}</strong>
                      <span>{statuses[stall.status] ?? stall.status}</span>
                      {stall.horse && <small>{stall.horse.name}</small>}
                      <small className="stable-groom"><ManagerIcon name="users" />{groomLabel(stall)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <aside className="stable-inspector" id="stable-inspector" aria-labelledby="stable-inspector-title">
          <header>
            <div className="stable-area-title">
              <h2 id="stable-inspector-title" tabIndex={-1} ref={detailHeading}>{selected?.code ?? 'Chi tiết ô chuồng'}</h2>
              {selected && <button className="mgr-small-button" type="button" aria-label="Đóng chi tiết ô chuồng" disabled={busy}
                onClick={() => {
                  setSelectedId(null)
                  const origin = selectedButton.current
                  if (origin?.isConnected && !origin.disabled) origin.focus()
                  else areaControl.current?.focus()
                }}><VetIcon name="close" /></button>}
            </div>
            <p>{selected ? `${selected.area.name} · ${statuses[selected.status] ?? selected.status}` : 'Chọn một ô để xem thông tin và thao tác.'}</p>
          </header>
          {selected && <>
            <dl className="stable-facts">
              <div><dt>Groom của ô chuồng</dt><dd>{selected.groomName || 'Chưa phân công'}</dd></div>
              <div><dt>Ngựa đang ở</dt><dd>{selected.horse ? <a className="mgr-link" href={`/manager/horses?horseId=${selected.horse.id}`}>{selected.horse.name}</a> : '—'}</dd></div>
              {selectedHorse.data?.servicePackage && <div><dt>Gói dịch vụ</dt><dd><ServicePackageBadge code={selectedHorse.data.servicePackage} /></dd></div>}
              {selected.horse && <div><dt>Groom của ngựa</dt><dd>
                <a className="mgr-link" href={`/manager/groom-leaves?horseId=${selected.horse.id}`}>Xem phân công</a>
              </dd></div>}
              {selected.horse?.healthStatus && <div><dt>Sức khỏe</dt><dd>{horseHealthStatuses[selected.horse.healthStatus] ?? selected.horse.healthStatus}</dd></div>}
            </dl>
            <StableStallEditor key={selected.id} token={token} stall={selected} areas={visibleAreas}
              disabled={disabled} onSaved={handleStallSaved} />
            <button className="mgr-secondary-button" type="button" disabled={disabled}
              onClick={() => { workload.reload(); setChoosingGroom(true) }}>
              <ManagerIcon name="users" />{selected.groomId == null ? 'Chọn Groom' : 'Đổi Groom'}
            </button>
            {choosingGroom && <GroomAssignmentDialog token={token} stall={selected} stalls={stalls} workload={workload}
              onClose={() => setChoosingGroom(false)}
              onSaved={(message) => {
                setChoosingGroom(false)
                setPlacementError('')
                setNotice(message)
                board.reload()
              }}
              onConflict={(message) => { setChoosingGroom(false); handleConflict(message) }} />}
            {(selected.horse || available.includes(selected)) && <PlacementForm key={`${selected.id}-${selected.horse?.id ?? 'empty'}`} token={token}
              stall={selected} available={available} ready={!disabled}
              onBusy={setBusy} onSaved={handleSaved} onConflict={handleConflict} />}
            {!selected.horse && ['AVAILABLE', 'MAINTENANCE', 'CLOSED'].includes(selected.status) &&
              <form key={`status-${selected.id}-${selected.status}`} className="stable-placement" onSubmit={changeStatus}>
                <fieldset disabled={disabled}>
                  <legend>Tình trạng ô</legend>
                  <label>Chuyển trạng thái
                    <select name="status" defaultValue="" required>
                      <option value="" disabled>Chọn trạng thái mới</option>
                      {['AVAILABLE', 'MAINTENANCE', 'CLOSED'].filter((value) => value !== selected.status).map((value) =>
                        <option key={value} value={value}>{value === 'CLOSED' ? 'Đóng ô chuồng'
                          : value === 'AVAILABLE' && selected.status === 'CLOSED' ? 'Mở lại ô chuồng' : statuses[value]}</option>)}
                    </select>
                  </label>
                  <button type="submit" className="mgr-secondary-button">Cập nhật trạng thái</button>
                </fieldset>
              </form>}
            {selected.status === 'RESERVED' && <a className="mgr-link" href="/manager/horses">Mở danh sách hồ sơ nhập chuồng</a>}
            {selected.horse && <AssignmentHistory key={selected.horse.id} token={token} horseId={selected.horse.id} />}
          </>}
        </aside>
      </div>
    </div>
  )
}
