import { useState } from 'react'
import { assignHorseStaff } from '../../../api/horseService.js'
import { listStaffWorkload } from '../../../api/managerService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { Panel, QueryFeedback } from './ManagerPanels.jsx'

export function ResponsibleStaffFields({ query, change = false }) {
  const fields = [['trainerId', 'HLV phụ trách', query.data?.trainers]]
  if (change) fields.push(['vetId', 'Bác sĩ phụ trách', query.data?.vets])

  return <>
    <QueryFeedback query={query} loadingLabel="Đang tải người phụ trách…" />
    {fields.map(([name, label, people]) => (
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
