import { useRef, useState } from 'react'
import ServicePackageBadge from '../../../components/ui/ServicePackageBadge.jsx'
import { getHorse, horseHealthStatuses } from '../../../../api/horseService.js'
import { getRoutineExamSchedule, listInjuryLocations, listMedicalHorses, listTreatmentQueue, recordRoutineExam } from '../../../../api/medicalRecordsService.js'
import { VetDialog, VetIcon, VetPagination } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { medicalPaths, readMedicalId } from '../../../routes/workspaceRoutes.js'
import ClinicalExamForm from '../../../features/medical/ClinicalExamForm.jsx'
import MonitoringPanel from '../../../features/medical/MonitoringPanel.jsx'
import { isSickHorse, sickStatuses } from '../../../features/medical/medicalRules.js'
import InjuryMap from '../../../features/medical/InjuryMap.jsx'

import MedicalHistory from '../../../features/medical/MedicalHistory.jsx'
import { HealthMap, LockHistory } from '../../../features/medical/MedicalReadViews.jsx'
import MedicalNotices, { OpenedNotice } from '../../../features/medical/MedicalNotices.jsx'
import { DetailBack, HorsePhoto, MedicalError, QueryNotice } from '../../../features/medical/MedicalFeedback.jsx'
import './MedicalWorkspace.css'

const healthTones = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'injured', QUARANTINE: 'injured' }
const slotLabels = { UPCOMING: 'Sắp tới', DUE: 'Đến hẹn', OVERDUE: 'Quá hạn', COMPLETED: 'Đã khám' }
const tabs = [
  ['horses', 'Ngựa đang bệnh', 'horse', 'Danh sách ngựa đang bệnh'],
  ['map', 'Bản đồ sức khỏe', 'dashboard', 'Bản đồ sức khỏe theo khu'],
  ['queue', 'Theo dõi điều trị', 'cross', 'Hàng chờ điều trị'],
  ['routine', 'Lịch khám định kỳ', 'calendar', 'Lịch khám trong tuần'],
]

function shortDate(value) {
  return value?.slice(0, 10).split('-').reverse().join('/')
}

function HealthBadge({ status }) {
  return <span className="vet-badge" data-tone={healthTones[status] || 'neutral'}>{horseHealthStatuses[status] || 'Chưa đánh giá'}</span>
}

function HorseRows({ horses, selected, onSelect }) {
  return <ul className="vet-medical-list">{horses.map((horse) => (
    <li key={horse.id}>
      <button type="button" className="vet-medical-row" aria-pressed={String(horse.id) === selected} onClick={() => onSelect(horse.id)}>
        <HorsePhoto horse={horse} />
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
      </button>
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

function RoutineSchedule({ token, query, focus, onSelect, roster }) {
  const ids = new Set(roster.data?.map(horse => String(horse.id)))
  const slots = query.data?.items.filter(slot => ids.has(String(slot.horseId))) ?? []
  const matching = slots.filter((slot) => (!focus.areaId || String(slot.areaId) === focus.areaId)
    && (!focus.routineDate || slot.scheduledFor === focus.routineDate))
  const [all, setAll] = useState(false)
  const focused = Boolean(focus.areaId || focus.routineDate)
  const rows = focused && !all ? matching : slots
  return (
    <div className="vet-medical-stack">
      <MedicalNotices token={token} role="VETERINARIAN" routine />
      {focused && matching.length > 0 && <OpenedNotice token={token} />}
      {focused && !all && <button type="button" className="vet-button" onClick={() => setAll(true)}>Xem cả tuần</button>}
      <QueryNotice query={roster} />
      <QueryNotice query={query} empty={roster.data && !rows.length && (focused && !all ? 'Không có ngựa đang bệnh trong ca này.' : 'Không có lịch khám cho ngựa đang bệnh trong tuần.')} />
      <ul className="vet-medical-list">{rows.map((slot) => (
        <li className="vet-medical-slot" key={`${slot.stallId}-${slot.scheduledFor}`}>
          <span className="vet-row-symbol"><VetIcon name="calendar" /></span>
          <div><strong>{slot.horseName}</strong><small>{[shortDate(slot.scheduledFor), slot.horseCode, slot.areaName, slot.stallCode].filter(Boolean).join(' · ')}</small></div>
          <span className="vet-badge" data-tone={slot.status === 'COMPLETED' ? 'ready' : slot.status === 'OVERDUE' ? 'injured' : slot.status === 'DUE' ? 'watch' : 'neutral'}>{slotLabels[slot.status]}</span>
          <button className="vet-button" type="button" onClick={() => onSelect(slot.horseId, slot)}>
            {['DUE', 'OVERDUE'].includes(slot.status) ? 'Ghi khám theo lịch' : 'Xem hồ sơ'}
          </button>
        </li>
      ))}</ul>
    </div>
  )
}

function RoutineForm({ horse, slot, token, needsFollowUp, onClose, onSaved, onRefresh, onTreatment }) {
  const [status, setStatus] = useState(needsFollowUp && horse.healthStatus === 'ELIGIBLE' ? '' : horse.healthStatus ?? '')
  const [selected, setSelected] = useState([])
  const locations = useApiQuery(listInjuryLocations, token, { enabled: status === 'INJURED' })
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const sending = useRef(false)

  async function submit(event) {
    event.preventDefault()
    if (sending.current || uncertain) return
    const form = new FormData(event.currentTarget)
    const note = form.get('note').trim()
    sending.current = true
    setPending(true)
    setError(null)
    try {
      await recordRoutineExam({ token, id: horse.id, body: {
        healthStatus: form.get('healthStatus'),
        weightKg: Number(form.get('weightKg')),
        note: note || null,
        injuryLocations: status === 'INJURED' ? selected : [],
        examFee: form.get('examFee') ? Number(form.get('examFee')) : null,
        ...(slot ? { scheduledFor: slot.scheduledFor, stallId: slot.stallId } : {}),
      } })
      onSaved('Đã lưu kết quả khám.')
    } catch (requestError) {
      setError(requestError)
      if (requestError.status === 409 || !requestError.status || requestError.status >= 500) {
        setUncertain(true)
        onRefresh()
      }
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  return <VetDialog title="Ghi khám sức khỏe" onClose={() => { if (!sending.current) onClose() }}>
    <form onSubmit={submit}>
      <div className="tw:flex tw:items-center tw:gap-3"><HorsePhoto horse={horse} />
        <strong>{horse.name} · {horse.code}{slot && ` · ${shortDate(slot.scheduledFor)} · Ô ${slot.stallCode}`}</strong>
      </div>
      <ServicePackageBadge code={horse.servicePackage} />
      {needsFollowUp && <div className="vet-message vet-warning">
        <p>Ngựa đang điều trị nên phiếu này không chọn được "Đủ điều kiện". Để xác nhận hồi phục và gỡ khóa,
          dùng <strong>Ghi khám điều trị</strong> và chọn kết quả <strong>Hồi phục</strong>.</p>
        {onTreatment && <button type="button" className="vet-button vet-primary" onClick={onTreatment}>Mở Ghi khám điều trị</button>}
      </div>}
      <fieldset className="vet-medical-form" disabled={pending || uncertain}>
        <label className="vet-field">Tình trạng sức khỏe
          <select name="healthStatus" required value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">Chọn tình trạng</option>
            {Object.entries(horseHealthStatuses).map(([value, label]) => <option key={value} value={value} disabled={needsFollowUp && value === 'ELIGIBLE'}>{label}</option>)}
          </select>
        </label>
        <div className="vet-medical-fields">
          <label className="vet-field">Cân nặng (kg)<input name="weightKg" type="number" min="50" max="1500" step=".1" required defaultValue={horse.weightKg ?? ''} /></label>
          <label className="vet-field">Phí khám (VND)<input name="examFee" type="number" min="0" max="999999999999" step="1" /></label>
        </div>
        <label className="vet-field">Ghi chú<textarea name="note" rows={2} maxLength={1000} /></label>
        {status === 'INJURED' && <>
          <QueryNotice query={locations} />
          {locations.data && <InjuryMap routine locations={locations.data} selected={selected} onChange={setSelected} />}
        </>}
      </fieldset>
      <MedicalError error={error} />
      {uncertain && <p role="alert">Kiểm tra hồ sơ và lịch sau khi tải lại trước khi gửi phiếu mới.</p>}
      <div className="vet-actions">
        <button className="vet-button" type="button" disabled={pending} onClick={onClose}>Quay lại</button>
        <button className="vet-button vet-primary" type="submit" disabled={pending || uncertain}>{pending ? 'Đang lưu…' : 'Lưu kết quả khám'}</button>
      </div>
    </form>
  </VetDialog>
}

function HorseMedicalDetail({ user, token, selection, queue, onEdit, onClose, onBack, onSaved, revision, onRefresh, incidentId }) {
  const query = useApiQuery(getHorse, token, { id: selection.id, keepPreviousData: true })
  const horse = query.data
  const treatmentHorse = queue.data?.find((item) => String(item.id) === selection.id)
  const followUp = !!treatmentHorse && (!treatmentHorse.trainingLocked || horse?.healthStatus !== 'ELIGIBLE')

  function refresh() {
    query.reload()
    onRefresh()
  }

  function saved(message) {
    query.reload()
    onSaved(message)
  }

  return (
    <div className="vet-medical-detail">
      <section className="vet-panel">
        <header className="vet-panel-header">
          <DetailBack label="Về danh sách ngựa" onClick={onBack} />
          <h2 className="tw:flex-1">{horse?.name || 'Hồ sơ sức khỏe'}</h2>{horse && <HealthBadge status={horse.healthStatus} />}
        </header>
        <div className="vet-medical-stack">
          <QueryNotice query={query} />
          {horse && <>
            <div className="tw:flex tw:items-center tw:gap-3"><HorsePhoto horse={horse} />
              <div><strong>{horse.code}</strong><p className="vet-medical-muted">{[horse.stallCode, horse.stableAreaName, horse.weightKg != null && `${horse.weightKg} kg`].filter(Boolean).join(' · ')}</p><ServicePackageBadge code={horse.servicePackage} fallback={<small>Chưa có thông tin gói</small>} /></div>
            </div>
            {followUp && <p className="vet-message vet-warning">Ngựa đang được theo dõi điều trị. Xác nhận hồi phục bằng phiếu điều trị.</p>}
            <div className="vet-actions">
              {horse.lifeStatus === 'ACTIVE' && <button type="button" className={treatmentHorse ? 'vet-button' : 'vet-button vet-primary'} onClick={() => onEdit('routine')} disabled={query.loading || !queue.data}><VetIcon name="clipboard" />Ghi khám sức khỏe</button>}
              {horse.lifeStatus === 'ACTIVE' && treatmentHorse && <button type="button" className="vet-button vet-primary" onClick={() => onEdit('treatment')} disabled={query.loading}>Ghi khám điều trị</button>}
              <a className="vet-button" href={`${medicalPaths.locks}?horseId=${selection.id}`}><VetIcon name="lock" />Khóa huấn luyện</a>
            </div>
            {queue.error && <QueryNotice query={queue} />}
          </>}
        </div>
      </section>
      {horse && user.role === 'VETERINARIAN' && <MonitoringPanel key={'monitor-' + revision} token={token} horse={horse} onCheck={queue.reload}
        onExam={treatmentHorse && horse.lifeStatus === 'ACTIVE' ? () => onEdit('treatment') : null} />}
      <MedicalHistory key={revision} token={token} user={user} horseId={selection.id} incidentId={incidentId} onChange={refresh} />
      {incidentId && <a className="vet-button" href={medicalPaths.health + '?horseId=' + selection.id}>Xem toàn bộ bệnh án</a>}
      <LockHistory key={'lock-' + revision} token={token} horseId={selection.id} />
      {horse && queue.data && selection.action === 'routine' && <RoutineForm horse={horse} slot={selection.slot} token={token}
        needsFollowUp={followUp} onClose={onClose} onSaved={saved} onRefresh={refresh}
        onTreatment={horse.lifeStatus === 'ACTIVE' && treatmentHorse ? () => onEdit('treatment') : null} />}
      {horse && selection.action === 'treatment' && <ClinicalExamForm token={token} horse={horse} onClose={onClose} onRefresh={refresh}
        onSaved={(record) => saved(record.recovered ? 'Đã ghi nhận hồi phục. Có thể kiểm tra điều kiện gỡ khóa.' : 'Đã lưu kết quả tái khám.')} />}

    </div>
  )
}

export default function MedicalWorkspace({ user, token, horseId }) {
  const params = new URLSearchParams(window.location.search)
  const focus = { routineDate: params.get('routineDate'), areaId: params.get('areaId') }
  const [tab, setTab] = useState(focus.routineDate || focus.areaId ? 'routine'
    : ['routine', 'queue', 'map'].includes(params.get('view')) ? params.get('view') : 'horses')
  const [selection, setSelection] = useState({ id: horseId ?? '', incidentId: readMedicalId(params.get('incidentId')) })
  const [search, setSearch] = useState('')
  const [health, setHealth] = useState('')
  const [page, setPage] = useState(0)
  const [message, setMessage] = useState('')
  const [revision, setRevision] = useState(0)
  const roster = useApiQuery(loadSickHorses, token, { enabled: tab === 'horses' || tab === 'routine' })
  const queue = useApiQuery(listTreatmentQueue, token, { keepPreviousData: true })
  const schedule = useApiQuery(getRoutineExamSchedule, token, { enabled: tab === 'routine' })
  const term = search.trim().toLocaleLowerCase('vi')
  const horses = (roster.data ?? []).filter(horse => (!health || horse.healthStatus === health)
    && [horse.name, horse.code].some(value => value?.toLocaleLowerCase('vi').includes(term)))
  const totalPages = Math.ceil(horses.length / 10)
  const currentPage = Math.min(page, Math.max(0, totalPages - 1))
  const sickQueue = queue.data?.filter(isSickHorse) ?? []

  function choose(id, slot) {
    setMessage('')
    setSelection(['DUE', 'OVERDUE'].includes(slot?.status) ? { id: String(id), action: 'routine', slot } : { id: String(id) })
  }

  function closeForm() {
    setSelection({ id: selection.id, incidentId: selection.incidentId })
  }

  function refresh() {
    roster.reload()
    queue.reload()
    schedule.reload()
    setRevision((value) => value + 1)
  }

  function saved(summary) {
    setSelection({ id: selection.id })
    setMessage(summary)
    refresh()
  }

  return (
    <div className="vet-medical-workspace">
      <DashboardHeading title="Khám và điều trị" description="Chọn ngựa để ghi kết quả khám, theo dõi điều trị và xem lịch sử y tế." />
      <nav className="vet-medical-tabs" aria-label="Mục y tế">
        {tabs.map(([value, label, icon]) => (
          <button type="button" aria-pressed={tab === value} key={value} onClick={() => { setTab(value); setSelection({ id: '' }); setMessage('') }}>
            <VetIcon name={icon} />{label}
          </button>
        ))}
      </nav>
      {message && <p className="vet-message" role="status">{message}</p>}
      <div className="vet-medical-columns" data-detail={Boolean(selection.id)}>
        <section className="vet-panel">
          <header className="vet-panel-header"><h2>{tabs.find(([value]) => value === tab)[3]}</h2>
            {tab === 'horses' && roster.data && <span className="vet-badge">{horses.length} ngựa</span>}
            {tab === 'queue' && queue.data && <span className="vet-badge">{sickQueue.length} ngựa</span>}
          </header>
          {tab === 'horses' && <div className="vet-medical-stack">
            <div className="vet-medical-fields">
              <label className="vet-field">Tìm ngựa<input type="search" placeholder="Tên hoặc mã ngựa" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} /></label>
              <label className="vet-field">Sức khỏe<select value={health} onChange={(event) => { setHealth(event.target.value); setPage(0) }}>
                <option value="">Tất cả tình trạng bệnh</option>{sickStatuses.map(value => <option key={value} value={value}>{horseHealthStatuses[value]}</option>)}
              </select></label>
            </div>
            <QueryNotice query={roster} empty={!horses.length && 'Không tìm thấy ngựa.'} />
            <HorseRows horses={horses.slice(currentPage * 10, currentPage * 10 + 10)} selected={selection.id} onSelect={choose} />
            {totalPages > 1 && <VetPagination page={currentPage + 1} totalPages={totalPages} onPage={(next) => setPage(next - 1)} />}
          </div>}
          {tab === 'queue' && <div className="vet-medical-stack">
            <QueryNotice query={queue} empty={!sickQueue.length && 'Không có ngựa chờ theo dõi điều trị.'} />
            <HorseRows horses={sickQueue} selected={selection.id} onSelect={choose} />
          </div>}
          {tab === 'map' && <HealthMap key={revision} token={token} filterHorse={isSickHorse} selected={selection.id} onSelect={choose} />}
          {tab === 'routine' && <RoutineSchedule token={token} roster={roster} query={schedule} focus={focus} onSelect={choose} />}
        </section>
        {selection.id && <HorseMedicalDetail key={selection.id} user={user} token={token} incidentId={selection.id === horseId ? params.get('incidentId') : null} onRefresh={refresh} selection={selection} queue={queue} revision={revision}
          onEdit={(action) => setSelection({ id: selection.id, action })} onClose={closeForm} onSaved={saved}
          onBack={() => { setSelection({ id: '' }); setMessage('') }} />}
      </div>
    </div>
  )
}
