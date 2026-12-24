import { useState } from 'react'
import { getHorseCosts, listMedicines } from '../../../client-api/medicalInventoryService.js'
import { getHealthMap } from '../../../client-api/medicalRecordsService.js'
import { listPreventiveCare } from '../../../client-api/medicalCareService.js'
import { getTrainingLockHistory } from '../../../client-api/trainingLockService.js'
import { horseHealthStatuses } from '../../../client-api/horseService.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { readMedicalId } from '../../routes/workspaceRoutes.js'
import { DetailBack, QueryNotice } from './MedicalFeedback.jsx'
import { HorseRaceEntries } from './RaceEntryView.jsx'
import MedicalHistory from './MedicalHistory.jsx'
import { medicalDate, vnd } from './medicalRules.js'
import '../../pages/veterinarian/MedicalRecords/MedicalWorkspace.css'

export function LockHistoryRows({ locks }) {
  return <ul className="vet-medical-list">{locks.map((lock) => <li className="vet-medical-entry vet-lock-events" key={lock.id}>
    <div><span className="vet-badge" data-tone={lock.liftedAt ? 'ready' : 'injured'}>
      <VetIcon name={lock.liftedAt ? 'unlock' : 'lock'} />{lock.liftedAt ? 'Đã gỡ khóa' : 'Đang khóa'}
    </span></div>
    <div><strong>Đặt khóa</strong><small>{lock.placedBy} · {medicalDate(lock.placedAt)}</small><p>{lock.reason}</p></div>
    {lock.liftedAt && <div><strong>Gỡ khóa</strong><small>{lock.liftedBy} · {medicalDate(lock.liftedAt)}</small><p>{lock.liftReason}</p>
      {lock.recoveryRecordId != null && <small>Phiếu hồi phục #{lock.recoveryRecordId}</small>}</div>}
  </li>)}</ul>
}

export function LockHistory({ horseId, token }) {
  const history = useApiQuery(getTrainingLockHistory, token, { id: horseId })
  return <section className="vet-panel">
    <header className="vet-panel-header"><h3><VetIcon name="lock" />Lịch sử khóa tập</h3></header>
    <div className="vet-medical-stack">
      <QueryNotice query={history} empty={!history.data?.length && 'Chưa có lịch sử khóa.'} />
      <LockHistoryRows locks={history.data ?? []} />
    </div>
  </section>
}

export function MedicalCosts({ horseId, token }) {
  const [month, setMonth] = useState(() => getOwnerToday().slice(0, 7))
  const costs = useApiQuery(getHorseCosts, token, { id: horseId, search: month, enabled: /^\d{4}-\d{2}$/.test(month) })
  const items = costs.data?.entries.filter((item) => item.category === 'MEDICAL') ?? []
  return <section className="vet-panel">
    <header className="vet-panel-header"><h3><VetIcon name="clipboard" />Chi phí y tế</h3></header>
    <div className="vet-medical-stack">
      <label className="vet-field">Tháng<input type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label>
      <QueryNotice query={costs} empty={costs.data && !items.length && 'Chưa có chi phí y tế trong tháng này.'} />
      {costs.data && <div className="vet-medical-summary">Tổng tiền <strong>{vnd.format(costs.data.byCategory?.MEDICAL ?? 0)}</strong></div>}
      {items.length > 0 && <ul className="vet-medical-list">{items.map((item) => <li key={item.id} className="vet-medical-slot">
        <div><strong>{item.description}</strong><small>{medicalDate(item.costDate)} · {item.billed ? 'Đã lập hóa đơn' : 'Chưa lập hóa đơn'}</small></div>
        <strong>{vnd.format(item.amount)}</strong>
      </li>)}</ul>}
    </div>
  </section>
}

const careTypes = { VACCINATION: 'Tiêm phòng', DEWORMING: 'Tẩy giun', FARRIER: 'Chăm sóc móng' }
const careStatuses = { SCHEDULED: 'Đã lên lịch', COMPLETED: 'Đã thực hiện', CANCELED: 'Đã hủy' }

export function HealthMap({ token, onSelect, selected, filterHorse }) {
  const health = useApiQuery(getHealthMap, token)
  const visible = filterHorse ? { ...health, data: health.data?.filter(filterHorse) } : health
  return <HealthMapGrid health={visible} onSelect={onSelect} selected={selected} />
}

function HealthMapGrid({ health, onSelect, selected }) {
  const areas = new Map()
  for (const horse of health.data ?? []) {
    if (!areas.has(horse.area)) areas.set(horse.area, [])
    areas.get(horse.area).push(horse)
  }
  return <div className="vet-medical-stack">
    <QueryNotice query={health} empty={!areas.size && 'Chưa có ngựa trong các ô chuồng đang sử dụng.'} />
    {[...areas].map(([area, horses]) => <section key={area}>
      <header className="vet-area-header"><h3>{area || 'Chưa xác định khu'}</h3><span>{horses.length} ngựa</span></header>
      <ul className="vet-stalls">{horses.map((horse) => <li key={horse.horseId}>
        <button type="button" className="vet-medical-row" aria-pressed={String(horse.horseId) === selected} onClick={() => onSelect(horse.horseId)}>
          <span className="vet-stall-code">Ô {horse.stall}<VetIcon name="chevronRight" /></span>
          <span className="vet-row-main"><strong>{horse.name}</strong><small>{horse.code}</small></span>
          <span className="vet-badge" data-tone={horse.healthStatus === 'ELIGIBLE' ? 'ready' : horse.healthStatus === 'MONITORING' ? 'watch' : horse.healthStatus ? 'injured' : 'neutral'}>{horseHealthStatuses[horse.healthStatus] ?? 'Chưa đánh giá'}</span>
          {horse.trainingLocked && <span className="vet-badge" data-tone="injured"><VetIcon name="lock" />Đang khóa tập</span>}
        </button>
      </li>)}</ul>
    </section>)}
  </div>
}

function loadCare({ id, ...options }) {
  return listPreventiveCare({ ...options, horseId: id })
}

function ManagerMedical({ horseId, token }) {
  const care = useApiQuery(loadCare, token, { id: horseId })
  return <>
    <section className="vet-panel">
      <header className="vet-panel-header"><h3><VetIcon name="vaccine" />Lịch dự phòng</h3></header>
      <div className="vet-medical-stack">
        <QueryNotice query={care} empty={!care.data?.length && 'Chưa có lịch dự phòng.'} />
        <ul className="vet-medical-list">{care.data?.map((item) => <li className="vet-medical-slot" key={item.id}>
          <div><strong>{careTypes[item.type]}</strong><small>{medicalDate(item.dueDate)}</small></div>
          <span className="vet-badge" data-tone={item.overdue ? 'injured' : item.status === 'COMPLETED' ? 'ready' : 'neutral'}>{item.overdue ? 'Quá hạn' : careStatuses[item.status]}</span>
        </li>)}</ul>
      </div>
    </section>
    <MedicalCosts horseId={horseId} token={token} />
  </>
}

export function MedicineStock({ token }) {
  const stock = useApiQuery(listMedicines, token)
  return <section className="vet-panel">
    <header className="vet-panel-header"><h3><VetIcon name="deworm" />Kho thuốc</h3></header>
    <div className="vet-medical-stack">
      <QueryNotice query={stock} empty={!stock.data?.length && 'Chưa có thuốc.'} />
      <ul className="vet-medical-list">{stock.data?.map((item) => <li className="vet-medical-slot" key={item.id}>
        <div><strong>{item.name}</strong><small>{vnd.format(item.unitPrice)}/{item.unit}</small></div>
        <span className="vet-badge" data-tone={item.quantity > 0 ? 'ready' : 'injured'}>{item.quantity} {item.unit}</span>
      </li>)}</ul>
    </div>
  </section>
}

export default function MedicalReadWorkspace({ token, role }) {
  const params = new URLSearchParams(window.location.search)
  const initial = readMedicalId(params.get('horseId'))
  const [horseId, setHorseId] = useState(initial)
  const health = useApiQuery(getHealthMap, token)
  const selectedHorse = health.data?.find((horse) => String(horse.horseId) === horseId)
  const manager = role === 'CLUB_MANAGER'
  return <div className="vet-medical-workspace">
    <DashboardHeading title="Giám sát sức khỏe" description="Chọn ô chuồng để xem bệnh án, lịch sử khóa tập và các lượt đăng ký đua của ngựa." />
    <div className="vet-medical-columns" data-detail={!!horseId}>
      <section className="vet-panel">
        <header className="vet-panel-header"><h2>Bản đồ sức khỏe</h2></header>
        <HealthMapGrid health={health} selected={horseId} onSelect={(id) => setHorseId(String(id))} />
      </section>
      {horseId && <div key={horseId} className="vet-medical-detail">
        <header className="vet-actions">
          <DetailBack label="Về bản đồ sức khỏe" onClick={() => setHorseId(null)} />
          <div className="tw:flex-1 tw:min-w-0 tw:wrap-anywhere">
            <h2>{selectedHorse?.name || `Hồ sơ ngựa #${horseId}`}</h2>
            {selectedHorse && <small className="vet-medical-muted">{[selectedHorse.code, selectedHorse.stall, selectedHorse.area].filter(Boolean).join(' · ')}</small>}
          </div>
        </header>
        <MedicalHistory horseId={horseId} token={token} incidentId={horseId === initial ? readMedicalId(params.get('incidentId')) : null} />
        {horseId === initial && params.has('incidentId') && <a className="vet-button" href={window.location.pathname + '?horseId=' + horseId}>Xem toàn bộ bệnh án</a>}
        <LockHistory horseId={horseId} token={token} />
        <HorseRaceEntries horseId={horseId} token={token} />
        {manager && <ManagerMedical horseId={horseId} token={token} />}
      </div>}
    </div>
    {manager && <MedicineStock token={token} />}
  </div>
}
