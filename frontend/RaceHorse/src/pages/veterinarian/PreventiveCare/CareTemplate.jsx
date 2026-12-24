import { useRef, useState } from 'react'
import { saveCareTemplate } from '../../../../client-api/medicalCareService.js'
import { VetDialog } from '../../../components/ui/VetControls.jsx'
import { MedicalError } from '../../../features/medical/MedicalFeedback.jsx'
import { templatePayload } from './careRules.js'

function VaccineFields({ option, rule }) {
  const [enabled, setEnabled] = useState(!!rule)
  const [doses, setDoses] = useState(rule?.primaryDoses ?? 1)
  const prefix = option.code + '.'
  return <section className="vet-care-vaccine">
    <label><input type="checkbox" name="vaccine" value={option.code} checked={enabled}
      onChange={(event) => setEnabled(event.target.checked)} /> {option.name}</label>
    <fieldset hidden={!enabled} disabled={!enabled} className="vet-care-intervals">
      <label className="vet-field">Mũi đầu sau khi nhập (ngày)
        <input name={prefix + 'firstAfterDays'} type="number" min="1" max="3650" required defaultValue={rule?.firstAfterDays} />
      </label>
      <label className="vet-field">Số mũi cơ bản
        <input name={prefix + 'primaryDoses'} type="number" min="1" required value={doses} onChange={(event) => setDoses(event.target.value)} />
      </label>
      {doses > 1 && <label className="vet-field">Cách mỗi mũi (ngày)
        <input name={prefix + 'doseIntervalDays'} type="number" min="1" max="3650" required defaultValue={rule?.doseIntervalDays} />
      </label>}
      <label className="vet-field">Chu kỳ nhắc (ngày)
        <input name={prefix + 'boosterEveryDays'} type="number" min="1" max="3650" required defaultValue={rule?.boosterEveryDays} />
      </label>
    </fieldset>
  </section>
}

export default function CareTemplate({ template, token, onClose, onSaved }) {
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [error, setError] = useState(null)
  const sending = useRef(false)

  function close() {
    if (!sending.current) onClose(uncertain)
  }

  async function save(event) {
    event.preventDefault()
    if (sending.current || uncertain) return
    const body = templatePayload(new FormData(event.currentTarget))
    sending.current = true
    setPending(true)
    setError(null)
    try {
      const result = await saveCareTemplate({ token, body })
      onSaved(result)
    } catch (err) {
      setError(err)
      if (!err.status || err.status >= 500 || err.status === 409) setUncertain(true)
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  return <VetDialog title="Cấu hình mẫu chung" onClose={close}>
    <form onSubmit={save} className="vet-care-template">
      <p className="vet-care-warning">Mẫu mới chỉ áp dụng cho ngựa nhập chuồng sau khi lưu. Ngựa đã nhập giữ lịch và chu kỳ cũ.</p>
      <fieldset className="vet-live-care-form" disabled={pending || uncertain}>
        <label className="vet-field">Chu kỳ tẩy giun (ngày)
          <input name="dewormingEveryDays" type="number" min="1" max="3650" required defaultValue={template.dewormingEveryDays ?? ''} />
        </label>
        <p><strong>Kiểm tra móng</strong> · Hằng ngày, kể cả Chủ nhật (cố định)</p>
        <h3>Vắc-xin áp dụng</h3>
        {template.availableVaccines.map((option) => <VaccineFields key={option.code} option={option}
          rule={template.vaccines.find((rule) => rule.vaccine === option.code)} />)}
      </fieldset>
      <MedicalError error={error} />
      {uncertain && <p role="alert">Quay lại và kiểm tra phiên bản mẫu trước khi lưu lại.</p>}
      <div className="vet-actions">
        <button className="vet-button" type="button" onClick={close} disabled={pending}>Quay lại</button>
        <button className="vet-button vet-primary" type="submit" disabled={pending || uncertain}>{pending ? 'Đang lưu…' : 'Lưu mẫu'}</button>
      </div>
    </form>
  </VetDialog>
}
