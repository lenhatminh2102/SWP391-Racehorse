import { useEffect, useRef, useState } from 'react'
import { horseToForm, toSaveHorseRequest } from '../../../api/horseForm.js'
import { assignHorseStaff, horseBreeds, horseSexes, saveManagedHorse } from '../../../api/horseService.js'
import { listStaff, listStaffWorkload } from '../../../api/managerService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../horse-owner/horseDates.js'
import { Panel, QueryFeedback } from './ManagerPanels.jsx'

async function findActiveOwners(options) {
  const response = await listStaff({ ...options, role: 'HORSE_OWNER', active: true })
  return response.items
}

export function ManagedHorseForm({ token, horse, onSaved, onClose }) {
  const [search, setSearch] = useState('')
  const [external, setExternal] = useState(horse?.external ?? false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const owners = useApiQuery(findActiveOwners, token, { search, enabled: !horse && !external })
  const form = horseToForm(horse)
  const nameInput = useRef(null)
  const editing = horse != null

  useEffect(() => {
    if (editing) nameInput.current?.focus()
  }, [editing])

  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setPending(true)
    setError('')
    try {
      const body = toSaveHorseRequest({ ...fields, id: horse?.id, external })
      if (!horse && !external) body.ownerId = Number(fields.ownerId)
      if (horse && !horse.external) body.ownerId = horse.ownerId
      const saved = await saveManagedHorse({ id: horse?.id, token, body })
      onSaved(saved)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }
  return (
    <Panel title={horse ? 'Sửa hồ sơ ngựa' : 'Thêm hồ sơ ngựa'}>
      <form className="mgr-live-content mgr-fields" onSubmit={submit}>
        <h3>Thông tin cơ bản</h3>
        <label>Tên ngựa<input ref={nameInput} name="name" required maxLength={100} defaultValue={form.name} /></label>
        <label>Giống<select name="breed" defaultValue={form.breed}><option value="">Chưa cập nhật</option>{Object.entries(horseBreeds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Ngày sinh<input type="date" name="dateOfBirth" max={getOwnerToday()} defaultValue={form.dateOfBirth} /></label>
        <label>Giới tính<select name="gender" required defaultValue={form.gender}><option value="" disabled>Chọn giới tính</option>{Object.entries(horseSexes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Màu lông<input name="color" maxLength={50} defaultValue={form.color} /></label>
        <label>Cân nặng (kg)<input type="number" name="weight" min={0.1} max={9999.9} step={0.1} defaultValue={form.weight} /></label>
        <h3>Nhận dạng và phả hệ</h3>
        <label>Mã microchip<input name="microchipId" inputMode="numeric" placeholder="15 chữ số" pattern="[0-9]{15}" maxLength={15} defaultValue={form.microchipId} /></label>
        <label>Số đăng ký<input name="registrationNo" maxLength={30} defaultValue={form.registrationNo} /></label>
        <label>ID ngựa bố<input name="sireId" type="number" min={1} step={1} defaultValue={form.sireId} /></label>
        <label>ID ngựa mẹ<input name="damId" type="number" min={1} step={1} defaultValue={form.damId} /></label>
        <h3>Sức khỏe và chủ ngựa</h3>
        <label className="mgr-field-full">Tiền sử sức khỏe<textarea name="medicalHistory" maxLength={2000} defaultValue={form.medicalHistory} /></label>
        {!horse && <label className="mgr-check-field mgr-field-full"><input type="checkbox" checked={external} onChange={(event) => setExternal(event.target.checked)} />Ngựa ngoài câu lạc bộ</label>}
        {!horse && !external && <>
          <label>Tìm chủ ngựa<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tên hoặc email" /></label>
          <label>Chủ ngựa<select name="ownerId" key={search} defaultValue="" required><option value="" disabled>Chọn chủ ngựa</option>{owners.data?.map((owner) => <option key={owner.id} value={owner.id}>{owner.fullName} · {owner.email}</option>)}</select></label>
          <QueryFeedback query={owners} loadingLabel="Đang tìm chủ ngựa…" />
          {owners.data?.length === 0 && <p>Không tìm thấy chủ ngựa. Thử tên hoặc email khác.</p>}
        </>}
        {error && <p role="alert" className="mgr-form-error">{error}</p>}
        <div className="mgr-list-tools mgr-field-actions"><button type="submit" className="mgr-primary-button" disabled={pending || (!horse && !external && !owners.data?.length)}>{pending ? 'Đang lưu…' : 'Lưu hồ sơ'}</button><button type="button" className="mgr-secondary-button" disabled={pending} onClick={onClose}>Quay lại</button></div>
      </form>
    </Panel>
  )
}

export function ResponsibleStaffFields({ query, change = false }) {
  return <>
    <QueryFeedback query={query} loadingLabel="Đang tải người phụ trách…" />
    {[['trainerId', 'HLV phụ trách', query.data?.trainers], ['vetId', 'Bác sĩ phụ trách', query.data?.vets]].map(([name, label, people]) => (
      <label key={name}>{label}<select name={name} defaultValue="">
        <option value="">{change ? 'Giữ người hiện tại' : 'Để hệ thống tự chọn'}</option>
        {people?.map((person) => <option key={person.id} value={person.id} disabled={person.full && !change}>{person.fullName} ({person.load}/{person.limit}){person.full ? ' · Đã đầy' : ''}</option>)}
      </select></label>
    ))}
  </>
}

export function ReassignHorseStaff({ token, id, onSaved, onClose }) {
  const workload = useApiQuery(listStaffWorkload, token)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    const body = { trainerId: Number(fields.get('trainerId')) || null, vetId: Number(fields.get('vetId')) || null }
    if (!body.trainerId && !body.vetId) { setError('Vui lòng chọn ít nhất một người phụ trách.'); return }
    setError('')
    setPending(true)
    try {
      await assignHorseStaff({ token, id, body })
      onSaved()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }
  return <Panel title="Đổi người phụ trách">
    <form className="mgr-live-content mgr-fields" onSubmit={submit}>
      <ResponsibleStaffFields query={workload} change />
      {error && <p role="alert" className="mgr-form-error">{error}</p>}
      <div className="mgr-list-tools mgr-field-actions">
        <button className="mgr-primary-button" type="submit" disabled={pending || !workload.data}>{pending ? 'Đang lưu…' : 'Lưu người phụ trách'}</button>
        <button className="mgr-secondary-button" type="button" onClick={onClose} disabled={pending}>Hủy</button>
      </div>
    </form>
  </Panel>
}
