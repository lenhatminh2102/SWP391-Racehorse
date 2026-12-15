import { useRef, useState } from 'react'
import { getHorse, horseHealthStatuses } from '../../../api/horseService.js'
import { updateIncident } from '../../../api/incidentService.js'
import { listMedicines } from '../../../api/medicalInventoryService.js'
import { recordTreatmentExam } from '../../../api/medicalRecordsService.js'
import { VetDialog } from '../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { MedicalError, QueryNotice } from './MedicalFeedback.jsx'
import PrescriptionFields from './PrescriptionFields.jsx'
import { examRestrictions, readMedicines } from './medicalRules.js'
import InjuryLocations from './InjuryLocations.jsx'

export default function ClinicalExamForm({ token, horse, incident, onClose, onSaved, onRefresh }) {
  const currentHorse = useApiQuery(getHorse, token, { id: incident?.horseId, enabled: !!incident })
  const horseState = horse ?? currentHorse.data
  const [locations, setLocations] = useState([])
  const stock = useApiQuery(listMedicines, token, { keepPreviousData: true })
  const [outcome, setOutcome] = useState('')
  const [injury, setInjury] = useState(false)
  const [severity, setSeverity] = useState('')
  const [initialHealth, setInitialHealth] = useState('')
  const [lock, setLock] = useState(false)
  const [reason, setReason] = useState('')
  const [examFee, setExamFee] = useState('')
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const sending = useRef(false)
  const recovered = outcome === 'true'
  const hasInjury = injury && !recovered
  const severe = hasInjury && severity === 'SEVERE'
  const placeLock = !recovered && !horseState?.trainingLocked && (lock || severe)
  const canChooseHealth = !!incident && !hasInjury && !placeLock && !horseState?.trainingLocked
    && (!horseState?.healthStatus || horseState.healthStatus === 'ELIGIBLE')
  const projectedHealth = recovered ? 'ELIGIBLE'
    : horseState?.healthStatus === 'QUARANTINE' ? 'QUARANTINE'
      : hasInjury ? ({ MILD: 'MONITORING', MODERATE: 'INJURED', SEVERE: 'INJURED' }[severity])
        : canChooseHealth ? initialHealth
          : horseState?.healthStatus === 'INJURED' ? 'INJURED' : 'MONITORING'

  async function submit(event) {
    event.preventDefault()
    if (sending.current || uncertain || !horseState) return
    const form = new FormData(event.currentTarget)
    const value = (name) => form.get(name)?.trim() || null
    const body = {
      symptoms: value('symptoms'), diagnosis: value('diagnosis'), treatmentPlan: value('treatmentPlan'),
      ...(canChooseHealth && { healthStatus: initialHealth }),
      weightKg: value('weightKg') === null ? null : Number(value('weightKg')),
      examFee: examFee === '' ? null : Number(examFee),
      ...(incident ? { careWarning: value('careWarning') } : { recovered }),
    }
    setError(null)
    try {
      if (!body.diagnosis || (incident && !body.symptoms)) throw new Error('Nhập chẩn đoán và các triệu chứng bắt buộc.')
      Object.assign(body, examRestrictions({ recovered, injury, locations, severity, placeLock, reason, followUpDate: value('followUpDate') }))
      body.medicines = readMedicines(form, stock.loading || stock.error ? [] : stock.data ?? [])
    } catch (validationError) {
      setError(validationError)
      return
    }
    sending.current = true
    setPending(true)
    try {
      const result = incident
        ? await updateIncident({ id: incident.id, token, action: 'exam', body })
        : await recordTreatmentExam({ id: horse.id, token, body })
      onSaved(result)
    } catch (requestError) {
      setError(requestError)
      if (requestError.status === 409) {
        stock.reload()
        onRefresh?.()
      }
      if (!requestError.status || requestError.status >= 500) {
        setUncertain(true)
        onRefresh?.()
      }
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  function close() {
    if (!sending.current) onClose()
  }

  function selectOutcome(event) {
    setOutcome(event.target.value)
    if (event.target.value !== 'true') return
    setInjury(false)
    setLocations([])
    setSeverity('')
    setLock(false)
    setReason('')
  }

  return <VetDialog title={incident ? 'Lập bệnh án sự cố' : 'Ghi kết quả tái khám'} onClose={close}>
    <form className="vet-clinical-form" onSubmit={submit}>
      <p>{horse?.name ?? incident?.horseName} · {horse?.code ?? incident?.horseCode}</p>
      {incident && <QueryNotice query={currentHorse} />}
      <fieldset className="vet-medical-form" disabled={pending || uncertain || !horseState}>
        {!incident && <label className="vet-field">Kết quả tái khám
          <select value={outcome} onChange={selectOutcome} required>
            <option value="">Chọn kết quả</option><option value="false">Tiếp tục theo dõi</option><option value="true">Đã hồi phục</option>
          </select>
        </label>}
        <label className="vet-field">Triệu chứng<textarea name="symptoms" required={!!incident} maxLength={1000} rows={2} /></label>
        <label className="vet-field">Chẩn đoán<textarea name="diagnosis" required maxLength={1000} rows={2} /></label>
        <label className="vet-field">Phác đồ<textarea name="treatmentPlan" maxLength={1000} rows={2} /></label>
        {incident && <label className="vet-field">Lưu ý chăm sóc gửi Groom
          <textarea name="careWarning" maxLength={250} rows={2} placeholder="Có thể gửi lưu ý mà không khóa tập" />
        </label>}
        {!recovered && <label><input type="checkbox" checked={injury} onChange={(event) => {
          setInjury(event.target.checked)
          if (!event.target.checked) {
            setSeverity('')
            setLocations([])
            if (severe) setReason('')
          }
        }} /> Có chấn thương</label>}
        {hasInjury && <>
          <InjuryLocations token={token} value={locations} onChange={setLocations} />
          <label className="vet-field">Mức độ<select name="severity" required value={severity} onChange={(event) => {
            setSeverity(event.target.value)
            if (event.target.value === 'SEVERE' && !reason.trim()) setReason('Chấn thương nặng')
            if (severe && reason === 'Chấn thương nặng') setReason('')
          }}>
            <option value="">Chọn mức độ</option><option value="MILD">Nhẹ · Theo dõi</option><option value="MODERATE">Vừa · Chấn thương</option><option value="SEVERE">Nặng · Chấn thương và khóa tập</option>
          </select></label>
        </>}
        {canChooseHealth && <label className="vet-field">Tình trạng sức khỏe
          <select value={initialHealth} onChange={(event) => setInitialHealth(event.target.value)} required>
            <option value="">Chọn tình trạng</option><option value="ELIGIBLE">Đủ điều kiện</option><option value="MONITORING">Theo dõi</option>
          </select>
        </label>}
        <div className="vet-medical-fields">
          <label className="vet-field">Cân nặng (kg)<input name="weightKg" type="number" min="50" max="1500" step=".1" /></label>
          <label className="vet-field">Phí khám (VND)<input type="number" min="0" max="999999999999" step="1" value={examFee} onChange={(event) => setExamFee(event.target.value)} /></label>
          {!recovered && <label className="vet-field">Ngày tái khám<input type="date" name="followUpDate" min={getOwnerToday()} /></label>}
        </div>
        {!recovered && !horseState?.trainingLocked && <>
          <label><input type="checkbox" checked={placeLock} disabled={severe} onChange={(event) => setLock(event.target.checked)} /> Đặt khóa huấn luyện</label>
          {placeLock && <label className="vet-field">Lý do khóa<input name="lockReason" maxLength={500} required value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
        </>}
        <PrescriptionFields stock={stock} examFee={examFee} />
        <div className="vet-medical-impact" aria-live="polite">
          {projectedHealth && <strong>Dự kiến sau khám · {horseHealthStatuses[projectedHealth]}</strong>}
          {incident && !placeLock && !horseState?.trainingLocked && <p>Không đặt khóa tập. Lưu ý chăm sóc sẽ được gửi cho Groom nếu có.</p>}
          {horseState?.trainingLocked && <p>Ngựa đang khóa tập. Bác sĩ gỡ khóa bằng thao tác riêng sau khi xác nhận hồi phục.</p>}
          {!recovered && (placeLock || horseState?.trainingLocked || ['INJURED', 'QUARANTINE'].includes(projectedHealth)) && <p>Lượt đăng ký đua còn hiệu lực của giải chưa diễn ra sẽ bị hủy.{placeLock && ' Các buổi Vừa/Nặng đã lên lịch từ hôm nay cũng sẽ bị hủy.'}</p>}
        </div>
      </fieldset>
      <MedicalError error={error} />
      {uncertain && <p role="alert">Chưa xác định được kết quả lưu. Xem lại sự cố hoặc bệnh án vừa tải lại trước khi gửi phiếu mới.</p>}
      <div className="vet-actions">
        <button type="button" className="vet-button" disabled={pending} onClick={close}>{uncertain ? 'Về hồ sơ' : 'Quay lại'}</button>
        <button type="submit" className="vet-button vet-primary" disabled={pending || uncertain || !horseState}>{pending ? 'Đang lưu…' : incident ? 'Lưu bệnh án' : 'Lưu tái khám'}</button>
      </div>
    </form>
  </VetDialog>
}
