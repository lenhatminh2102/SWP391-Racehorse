import { useEffect, useRef, useState } from 'react'
import { assignStallGroom } from '../../../client-api/managerService.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { Initials, QueryFeedback } from './ManagerPanels.jsx'
import { groomLabel } from './stallRules.js'
import './GroomAssignments.css'

export function GroomRoster({ workload, stalls, selectedId, onSelect, currentId, disabled, compactFilter = false }) {
  const [search, setSearch] = useState('')
  const grooms = workload.data?.grooms ?? []
  const term = search.trim().toLocaleLowerCase('vi')
  const people = grooms.filter((person) => person.fullName.toLocaleLowerCase('vi').includes(term)
    || String(person.id) === term.replace(/^#/, ''))
  const counts = new Map()
  for (const stall of stalls) {
    counts.set(stall.groomId, (counts.get(stall.groomId) ?? 0) + 1)
  }
  return (
    <div className="groom-roster">
      <QueryFeedback query={workload} loadingLabel="Đang tải danh sách Groom…" />
      {workload.data && !grooms.length && <div className="mgr-empty">
        <p>Chưa có Groom đang hoạt động.</p>
        <a className="mgr-link" href="/manager/staff?role=GROOM">Quản lý tài khoản Groom</a>
      </div>}
      {compactFilter && grooms.length > 0 && <div className="mgr-fields groom-compact">
        <select aria-label="Lọc theo Groom" value={typeof selectedId === 'number' ? selectedId : ''}
          onChange={(event) => onSelect(Number(event.target.value) || 'all')}>
          <option value="">Lọc theo Groom</option>
          {grooms.map((person) => <option key={person.id} value={person.id}>
            {person.fullName} #{person.id} · {counts.get(person.id) ?? 0} ô · {person.horses}/{person.limit} ngựa
          </option>)}
        </select>
      </div>}
      {(grooms.length > 5 || search) && <div className="mgr-list-tools mgr-search">
        <VetIcon name="search" />
        <input type="search" aria-label="Tìm Groom" placeholder="Tìm tên hoặc mã Groom" disabled={disabled}
          value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>}
      {grooms.length > 0 && !people.length && <p className="mgr-empty groom-no-match">Không tìm thấy Groom.</p>}
      <div className="groom-people" role="group" aria-label="Groom đang hoạt động">
        {people.map((person) => (
          <button type="button" key={person.id} aria-pressed={person.id === selectedId}
            disabled={disabled || person.id === currentId} onClick={() => onSelect(person.id)}>
            <Initials name={person.fullName} />
            <span className="groom-info">
              <strong>{person.fullName} <small>#{person.id}</small></strong>
              <span>{counts.get(person.id) ?? 0} ô · {person.horses}/{person.limit} ngựa
                {person.full && <b> · Đạt giới hạn</b>}</span>
            </span>
            {person.id === currentId ? <small>Hiện tại</small> : person.id === selectedId && <VetIcon name="check" />}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function GroomAssignmentDialog({ token, stall, stalls, workload, onClose, onSaved, onConflict }) {
  const dialog = useRef(null)
  const [groomId, setGroomId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const selected = workload.data?.grooms?.find((person) => person.id === groomId)
  const changing = stall.groomId != null
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  async function save() {
    if (!selected || saving || selected.id === stall.groomId || workload.loading) return
    setSaving(true)
    setError('')
    try {
      await assignStallGroom({ token, stall, groomId: selected.id })
      onSaved(`Đã phân công ${selected.fullName} phụ trách ô ${stall.code}.`)
    } catch (failure) {
      if (failure.status === 409 || failure.status === 404) {
        onConflict(failure.message)
      } else {
        setError(failure.message)
        setGroomId(null)
        workload.reload()
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog className="groom-dialog" ref={dialog} aria-labelledby="groom-dialog-title"
      onCancel={(event) => { event.preventDefault(); if (!saving) onClose() }}>
      <header>
        <div>
          <h2 id="groom-dialog-title">{changing ? 'Đổi' : 'Chọn'} Groom · Ô {stall.code}</h2>
          <p>{stall.area.name}{stall.horse && ` · ${stall.horse.name} (${stall.horse.code})`}</p>
        </div>
        <button className="mgr-small-button" type="button" aria-label="Đóng" disabled={saving} onClick={onClose}>
          <VetIcon name="close" />
        </button>
      </header>
      <div className="groom-dialog-body">
        <p>Phụ trách hiện tại · <strong>{groomLabel(stall)}</strong></p>
        <GroomRoster workload={workload} stalls={stalls} selectedId={groomId} currentId={stall.groomId}
          disabled={saving} onSelect={(id) => { setGroomId(id); setError('') }} />
        {workload.data?.grooms?.length === 1 && workload.data.grooms[0].id === stall.groomId &&
          <p>Chưa có Groom khác đang hoạt động để thay thế.</p>}
        {selected && <p role="status">Đã chọn <strong>{selected.fullName} #{selected.id}</strong>.</p>}
        {selected?.full && <p className="groom-warning">Groom này đã đạt giới hạn {selected.limit} ngựa. Hãy cân nhắc chọn người khác.</p>}
        {changing && stall.horse && <p>Việc chăm sóc đã giao vẫn thuộc người nhận ban đầu.</p>}
        {error && <p role="alert" className="mgr-form-error">{error}</p>}
      </div>
      <footer>
        <button type="button" className="mgr-secondary-button" disabled={saving} onClick={onClose}>Hủy</button>
        <button type="button" className="mgr-primary-button" disabled={!selected || saving || workload.loading} onClick={save}>
          {saving ? 'Đang lưu…' : 'Lưu phân công'}
        </button>
      </footer>
    </dialog>
  )
}
