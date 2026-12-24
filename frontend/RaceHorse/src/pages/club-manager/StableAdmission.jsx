import { useState } from 'react'
import { changeAdmission } from '../../../client-api/admissionService.js'
import { QueryFeedback, Status } from './ManagerPanels.jsx'
import StallSelect from './StallSelect.jsx'
import { canAdmit, stallChoices } from './stallRules.js'

export default function StableAdmission({ token, admissions, stalls, disabled, onBusy, onSaved, onConflict }) {
  const [admissionId, setAdmissionId] = useState('')
  const [stallId, setStallId] = useState('')
  const [saving, setSaving] = useState(false)
  const ready = admissions.data?.filter((item) => canAdmit(item)) ?? []
  const dossier = ready.find((item) => String(item.id) === admissionId)
  const choices = dossier ? stallChoices(stalls, dossier) : []
  const target = choices.find((stall) => String(stall.id) === stallId)

  async function admit(event) {
    event.preventDefault()
    if (disabled || saving || !canAdmit(dossier) || !target) return
    setSaving(true)
    onBusy(true)
    try {
      const result = await changeAdmission({ token, id: dossier.id, action: 'admit', body: { stallId: target.id } })
      setAdmissionId('')
      setStallId('')
      onSaved(target, dossier.horse, result?.warnings)
    } catch (error) {
      setStallId('')
      onConflict(error.message)
    } finally {
      setSaving(false)
      onBusy(false)
    }
  }

  return (
    <section className="stable-admission" aria-labelledby="stable-admission-title">
      <div className="stable-area-title">
        <h2 id="stable-admission-title">Nhận ngựa sau khám</h2>
        {admissions.data && !ready.length && <a className="mgr-link" href="/manager/horses">Xem hồ sơ ngựa</a>}
        {ready.length > 0 && <Status>{ready.length} ngựa đủ điều kiện</Status>}
      </div>
      <QueryFeedback query={admissions} loadingLabel="Đang kiểm tra kết quả khám…" />
      {admissions.data && !ready.length && <p>Chưa có ngựa được bác sĩ duyệt đang chờ xếp ô.</p>}
      {ready.length > 0 && <form onSubmit={admit}>
        <label>Ngựa đã được bác sĩ duyệt
          <select value={dossier ? admissionId : ''} required disabled={disabled}
            onChange={(event) => { setAdmissionId(event.target.value); setStallId('') }}>
            <option value="" disabled>Chọn ngựa</option>
            {ready.map((item) => <option key={item.id} value={item.id}>
              {item.horse.name} · {item.horse.code}{item.owner?.fullName && ` · ${item.owner.fullName}`}
            </option>)}
          </select>
        </label>
        <StallSelect stalls={choices} value={target ? stallId : ''} onChange={setStallId} disabled={disabled || !dossier}
          placeholder={!dossier ? 'Chọn ngựa trước' : undefined} />
        <button type="submit" className="mgr-primary-button" disabled={disabled || !target}>
          {saving ? 'Đang tiếp nhận…' : 'Nhận ngựa và xếp ô'}
        </button>
      </form>}
      {dossier && <div className="stable-admission-info">
        <a className="mgr-link" href={`/manager/admissions/${dossier.id}`}>Xem hồ sơ {dossier.horse.name}</a>
        {dossier.exam.vetName && <span>Bác sĩ khám · {dossier.exam.vetName}</span>}
        {dossier.queue?.reason === 'NO_STAFF' && <span>Đang chờ nhân sự</span>}
        {!disabled && !choices.length && <span role="status">Hiện chưa có ô trống dùng được cho ngựa này.</span>}
        {target && dossier.reservedStall && target.id !== dossier.reservedStall.id &&
          <span>Ô giữ chỗ {dossier.reservedStall.code} sẽ được trả lại khi nhận ngựa.</span>}
      </div>}
    </section>
  )
}
