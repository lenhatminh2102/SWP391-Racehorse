import { useState } from 'react'
import { getHorseCosts, listMedicines } from '../../../api/medicalInventoryService.js'
import { getHealthMap } from '../../../api/medicalRecordsService.js'
import { listPreventiveCare } from '../../../api/medicalCareService.js'
import { getTrainingLockHistory } from '../../../api/trainingLockService.js'
import { horseHealthStatuses } from '../../../api/horseService.js'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { readMedicalId } from '../../routes/workspaceRoutes.js'
import { QueryNotice } from './MedicalFeedback.jsx'
import { HorseRaceEntries } from './RaceEntryView.jsx'
import MedicalHistory from './MedicalHistory.jsx'
import { vnd } from './medicalRules.js'
import '../../pages/veterinarian/MedicalRecords/MedicalWorkspace.css'

export function LockHistoryRows({ locks }) {
  return <ul className="vet-medical-list">{locks.map((lock) => <li className="vet-medical-entry" key={lock.id}>
    <strong>{lock.liftedAt ? 'Đã gỡ khóa' : 'Đang khóa'}</strong>
    <p>{lock.placedBy} · {lock.placedAt?.replace('T', ' ').slice(0, 16)} · {lock.reason}</p>
    {lock.liftedAt && <p>{lock.liftedBy} · {lock.liftedAt.replace('T', ' ').slice(0, 16)} · {lock.liftReason}
      {lock.recoveryRecordId != null && ` · Phiếu hồi phục #${lock.recoveryRecordId}`}</p>}
  </li>)}</ul>
}

export function LockHistory({ horseId, token }) {
  const history = useApiQuery(getTrainingLockHistory, token, { id: horseId })
  return <section className="vet-panel">
    <header className="vet-panel-header"><h3>Lịch sử khóa tập</h3></header>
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
    <header className="vet-panel-header"><h3>Chi phí y tế</h3></header>
    <div className="vet-medical-stack">
      <label className="vet-field">Tháng<input type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label>
      <QueryNotice query={costs} empty={costs.data && !items.length && 'Chưa có chi phí y tế trong tháng này.'} />
      {costs.data && <p>Tổng tiền {vnd.format(costs.data.byCategory?.MEDICAL ?? 0)}</p>}
      {items.length > 0 && <ul>{items.map((item) => <li key={item.id}>{item.costDate} · {item.description} · {vnd.format(item.amount)} · {item.billed ? 'Đã lập hóa đơn' : 'Chưa lập hóa đơn'}</li>)}</ul>}
    </div>
  </section>
}

const careTypes = { VACCINATION: 'Tiêm phòng', DEWORMING: 'Tẩy giun', FARRIER: 'Chăm sóc móng' }
const careStatuses = { SCHEDULED: 'Đã lên lịch', COMPLETED: 'Đã thực hiện', CANCELED: 'Đã hủy' }

export function HealthMap({ token, onSelect, selected }) {
  const health = useApiQuery(getHealthMap, token)
  const areas = new Map()
  for (const horse of health.data ?? []) {
    if (!areas.has(horse.area)) areas.set(horse.area, [])
    areas.get(horse.area).push(horse)
  }
  return <div className="vet-medical-stack">
    <QueryNotice query={health} empty={!areas.size && 'Chưa có ngựa trong các ô chuồng đang sử dụng.'} />
    {[...areas].map(([area, horses]) => <section key={area}>
      <h3>{area}</h3>
      <ul className="vet-medical-list">{horses.map((horse) => <li key={horse.horseId}>
        <button type="button" className="vet-medical-row" aria-pressed={String(horse.horseId) === selected} onClick={() => onSelect(horse.horseId)}>
          <span><strong>{horse.stall} · {horse.name}</strong><small>{horse.code}</small></span>
          <span className="vet-badge" data-tone={horse.healthStatus === 'ELIGIBLE' ? 'ready' : horse.healthStatus === 'MONITORING' ? 'watch' : 'injured'}>{horseHealthStatuses[horse.healthStatus] ?? 'Chưa đánh giá'}</span>
          {horse.trainingLocked && <span className="vet-badge" data-tone="injured">Đang khóa tập</span>}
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
      <header className="vet-panel-header"><h3>Lịch dự phòng</h3></header>
      <div className="vet-medical-stack">
        <QueryNotice query={care} empty={!care.data?.length && 'Chưa có lịch dự phòng.'} />
        <ul className="vet-medical-list">{care.data?.map((item) => <li className="vet-medical-entry" key={item.id}>
          {careTypes[item.type]} · {item.dueDate} · {item.overdue ? <strong className="vet-message vet-error">Quá hạn</strong> : careStatuses[item.status]}
        </li>)}</ul>
      </div>
    </section>
    <MedicalCosts horseId={horseId} token={token} />
  </>
}

export function MedicineStock({ token }) {
  const stock = useApiQuery(listMedicines, token)
  return <section className="vet-panel">
    <header className="vet-panel-header"><h3>Kho thuốc</h3></header>
    <div className="vet-medical-stack">
      <QueryNotice query={stock} empty={!stock.data?.length && 'Chưa có thuốc.'} />
      <ul className="vet-medical-list">{stock.data?.map((item) => <li className="vet-medical-entry" key={item.id}>
        {item.name} · {item.quantity} {item.unit} · {vnd.format(item.unitPrice)}/{item.unit}
      </li>)}</ul>
    </div>
  </section>
}

export default function MedicalReadWorkspace({ token, role }) {
  const params = new URLSearchParams(window.location.search)
  const initial = readMedicalId(params.get('horseId'))
  const [horseId, setHorseId] = useState(initial)
  const manager = role === 'CLUB_MANAGER'
  return <div className="vet-medical-workspace">
    <DashboardHeading title="Giám sát sức khỏe" />
    <div className="vet-medical-columns" data-detail={!!horseId}>
      <section className="vet-panel">
        <header className="vet-panel-header"><h2>Bản đồ sức khỏe</h2></header>
        <HealthMap token={token} selected={horseId} onSelect={(id) => setHorseId(String(id))} />
      </section>
      {horseId && <div key={horseId} className="vet-medical-detail">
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
