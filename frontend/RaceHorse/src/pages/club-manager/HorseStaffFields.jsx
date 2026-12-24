import { useState } from 'react'
import { assignHorseStaff } from '../../../client-api/horseService.js'
import { listStaffWorkload } from '../../../client-api/managerService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { Panel, QueryFeedback } from './ManagerPanels.jsx'

function StaffSelect({ name, label, people, change, pending }) {
  const available = people.find(person => !person.full)
  const preferred = available ?? (name === 'vetId' ? people[0] : null)
  return <label>{label}
    <select name={name} disabled={pending || !people.length || (!change && !preferred)}
      required={!change} defaultValue={change ? '' : preferred?.id ?? ''}>
      {change && <option value="">Giữ người hiện tại</option>}
      {!change && !preferred && <option value="">{people.length ? 'Tất cả HLV đã đầy' : 'Chưa có nhân sự đang hoạt động'}</option>}
      {people.map(person => <option key={person.id} value={person.id}
        disabled={!change && person.full && (name === 'trainerId' || Boolean(available))}>
        {person.fullName} · {person.load}/{person.limit} {name === 'trainerId' ? 'giáo án' : 'ngựa'}{person.full ? ' · Đã đầy' : ''}
      </option>)}
    </select>
  </label>
}

export function ResponsibleStaffFields({ query, change = false, pending = false }) {
  if (!query.data || query.loading || query.error) return <QueryFeedback query={query} loadingLabel="Đang tải người phụ trách…" />
  return <>
    <StaffSelect name="trainerId" label="HLV phụ trách" people={query.data.trainers} change={change} pending={pending} />
    <StaffSelect name="vetId" label="Bác sĩ phụ trách" people={query.data.vets} change={change} pending={pending} />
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
      <ResponsibleStaffFields query={workload} change pending={pending} />
      {error && <p role="alert" className="mgr-form-error">{error}</p>}
      <div className="mgr-list-tools mgr-field-actions">
        <button className="mgr-primary-button" type="submit" disabled={pending || !workload.data}>{pending ? 'Đang lưu…' : 'Lưu người phụ trách'}</button>
        <button className="mgr-secondary-button" type="button" onClick={onClose} disabled={pending}>Hủy</button>
      </div>
    </form>
  </Panel>
}
