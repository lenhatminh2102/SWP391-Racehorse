import InjuryMap from './InjuryMap.jsx'
import { injuryFields } from './injuryLocations.js'
import { useRef, useState } from 'react'
import { getHorse, getHorseMedicalHistory, horseHealthStatuses } from '../../../client-api/horseService.js'
import { updateIncident } from '../../../client-api/incidentService.js'
import { listMedicines } from '../../../client-api/medicalInventoryService.js'
import { listInjuryLocations, recordTreatmentExam } from '../../../client-api/medicalRecordsService.js'
import { VetDialog } from '../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import MonitoringFields from './MonitoringFields.jsx'
import { DailyHistory } from './DailyHealth.jsx'
import { CheckFields } from './CheckDialog.jsx'
import { getCheckWeek } from '../../../client-api/medicalRecordsService.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { checkBody, checkLabels, checkTemplateForSlot, currentShift, readMonitoring } from './monitoring.js'
import { HorsePhoto, MedicalError, QueryNotice } from './MedicalFeedback.jsx'
import PrescriptionFields from './PrescriptionFields.jsx'
import { isAssignedVet, readMedicines } from './medicalRules.js'
import { readDailyExam } from './useDailyExam.js'

export default function ClinicalExamForm({ vetId, token, horse, incident, appointment, overdueDate, onClose, onSaved, onRefresh }) {
  const history = useApiQuery(getHorseMedicalHistory, token, { id: horse?.id, enabled: !!horse && !incident, page: 0 })
  const lastExam = history.data?.items?.find(entry => ['FOLLOW_UP', 'INCIDENT'].includes(entry.examType))
  const currentHorse = useApiQuery(getHorse, token, { id: incident?.horseId, enabled: !!incident })
  const horseState = horse ?? currentHorse.data
  const locations = useApiQuery(listInjuryLocations, token)
  const stock = useApiQuery(listMedicines, token, { keepPreviousData: true })
  const [outcome, setOutcome] = useState('')
  const [injury, setInjury] = useState(false)
  const [selected, setSelected] = useState([])
  const [severity, setSeverity] = useState('')
  const [initialHealth, setInitialHealth] = useState('')
  const [lock, setLock] = useState(false)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const sending = useRef(false)
  const recovered = outcome === 'true'
  const reviewLock = !incident && recovered && horseState?.trainingLocked === true
  const [unlock, setUnlock] = useState(false)
  const today = getOwnerToday()
  const week = useApiQuery(getCheckWeek, token, { id: horse?.id, search: today, enabled: reviewLock && unlock })
  const template = checkTemplateForSlot(week.data, today, currentShift())
  const hasInjury = injury && !recovered
  const placeLock = !recovered && !horseState?.trainingLocked && (lock || (hasInjury && severity === 'SEVERE'))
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
      injuryLocations: [],
      severity: hasInjury ? value('severity') : null,
      healthStatus: canChooseHealth ? initialHealth : null,
      weightKg: value('weightKg') === null ? null : Number(value('weightKg')),
      placeLock, lockReason: placeLock ? value('lockReason') : null,
      ...(incident ? { careWarning: value('careWarning') } : {}),
      ...(incident ? {} : { recovered }),
    }
    setError(null)
    try {
      if (!body.diagnosis || (incident && !body.symptoms)) throw new Error('Nhập chẩn đoán và các triệu chứng bắt buộc.')
      Object.assign(body, readMonitoring(form, recovered, projectedHealth === 'ELIGIBLE'))
      body.groomChecklist = checkLabels((value('groomChecklist') || '').split(/\r?\n/).filter(line => line.trim()))
      if (reviewLock && unlock) {
        if (!week.data || !value('unlockReason')) throw new Error('Cần tải mẫu và nhập lý do mở khóa.')
        body.clearance = { reason: value('unlockReason'), planId: template?.id, check: checkBody(form) }
      }
      if (hasInjury) Object.assign(body, injuryFields(selected, body.symptoms))
      body.medicines = readMedicines(form, stock.loading || stock.error ? [] : stock.data ?? [])
    } catch (validationError) {
      setError(validationError)
      return
    }
    sending.current = true
    setPending(true)
    let checking = !incident
    try {
      if (checking) {
        const { entry } = await readDailyExam({ id: horse.id, token })
        if (entry) {
          onClose()
          onRefresh?.()
          return
        }
        checking = false
      }
      const result = incident
        ? await updateIncident({ id: incident.id, token, action: 'exam', body })
        : await recordTreatmentExam({ id: horse.id, token, body })
      onSaved(result, reviewLock && !body.clearance)
    } catch (requestError) {
      setError(requestError)
      if (checking) return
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
    setSelected([])
    setSeverity('')
    setLock(false)
  }

  return <VetDialog title={incident ? 'Lập bệnh án sự cố' : 'Ghi kết quả tái khám'} onClose={close}>
    <form onSubmit={submit} className="vet-clinical-exam">
      <div className="tw:flex tw:gap-3 tw:items-center">
        <HorsePhoto horse={horseState} />
        <div><strong>{horse?.name ?? incident?.horseName}</strong><p className="vet-medical-muted">{horse?.code ?? incident?.horseCode}</p></div>
      </div>
      {incident && <QueryNotice query={currentHorse} />}
      {overdueDate && <p className="vet-message">Ghi bổ sung cho lịch tái khám ngày {overdueDate.split('-').reverse().join('/')}. Kết quả khám được ghi nhận vào hôm nay.</p>}
      <fieldset className="vet-medical-form" disabled={pending || uncertain || !horseState}>
        {!incident && <label className="vet-field">Kết quả tái khám
          <select value={outcome} onChange={selectOutcome} required>
            <option value="">Chọn kết quả</option><option value="false">Tiếp tục theo dõi</option><option value="true">Đã hồi phục</option>
          </select>
        </label>}
        <div className="vet-medical-fields">
          <label className="vet-field">Triệu chứng<textarea name="symptoms" required={!!incident} maxLength={1000} rows={2} /></label>
          <label className="vet-field">Chẩn đoán<textarea name="diagnosis" required maxLength={1000} rows={2} /></label>
        </div>
        <label className="vet-field">Phác đồ<textarea name="treatmentPlan" maxLength={1000} rows={2} /></label>
        {!recovered && <label><input type="checkbox" checked={injury} onChange={(event) => {
          setInjury(event.target.checked)
          if (!event.target.checked) { setSeverity(''); setSelected([]) }
        }} /> Có chấn thương</label>}
        {hasInjury && <>
          <QueryNotice query={locations} />
          {locations.data && <InjuryMap locations={locations.data} selected={selected} onChange={setSelected} />}
          <label className="vet-field">Mức độ<select name="severity" required value={severity} onChange={(event) => setSeverity(event.target.value)}>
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
        </div>
        {!recovered && history.error && <p role="alert">Không tải được chỉ định trước. <button type="button" onClick={history.reload}>Thử lại</button></p>}
        {!recovered && !history.loading && <MonitoringFields previous={lastExam?.groomChecklist} allowInterval={!incident && !appointment} key={projectedHealth === 'ELIGIBLE' ? 'healthy' : 'tracking'} optional={projectedHealth === 'ELIGIBLE'} />}
        {!recovered && !horseState?.trainingLocked && <>
          <label><input type="checkbox" checked={placeLock} disabled={hasInjury && severity === 'SEVERE'} onChange={(event) => setLock(event.target.checked)} /> Đặt khóa huấn luyện</label>
          {placeLock && <label className="vet-field">Lý do khóa<input name="lockReason" required={!(hasInjury && severity === 'SEVERE')} maxLength={500} /></label>}
        </>}
        {incident && <label className="vet-field">Lưu ý cho người chăm ngựa<textarea name="careWarning" maxLength={250} rows={2} /></label>}
        {horseState && (!incident || isAssignedVet(horseState, vetId)) && <DailyHistory token={token} id={incident?.horseId ?? horse.id} />}
        {reviewLock && <label><input type="checkbox" checked={unlock} onChange={e => setUnlock(e.target.checked)} /> Đánh giá và mở khóa ngay khi lưu</label>}
        {reviewLock && unlock && <>
          {week.error && <p role="alert">{week.error.message}</p>}
          {week.data && <CheckFields template={template} previous={[]} clearance />}
          <label className="vet-field">Lý do mở khóa<textarea required name="unlockReason" maxLength={500} /></label>
        </>}
        {reviewLock && !unlock && <p className="vet-message">Sau khi lưu, bạn có thể kiểm tra phiếu đánh giá hôm nay và xác nhận gỡ khóa tập ngay tại đây. Ngựa vẫn bị khóa cho đến khi bạn xác nhận.</p>}
        {!recovered && projectedHealth && <p className="vet-medical-summary">Dự kiến sau khám <strong>{horseHealthStatuses[projectedHealth]}</strong></p>}
        {!recovered && (placeLock || horseState?.trainingLocked || ['INJURED', 'QUARANTINE'].includes(projectedHealth)) && <p className="vet-message vet-warning" role="status">Lượt đăng ký đua còn hiệu lực sẽ bị hủy.{placeLock && ' Các buổi Vừa/Nặng đã lên lịch từ hôm nay cũng sẽ bị hủy.'}</p>}
        <PrescriptionFields stock={stock} />
      </fieldset>
      <MedicalError error={error} />
      {uncertain && <p role="alert">Chưa xác định được kết quả lưu. Xem lại sự cố hoặc bệnh án vừa tải lại trước khi gửi phiếu mới.</p>}
      <div className="vet-actions">
        <button type="button" className="vet-button" disabled={pending} onClick={close}>{uncertain ? 'Về hồ sơ' : 'Quay lại'}</button>
        <button type="submit" className="vet-button vet-primary" disabled={pending || uncertain || !horseState}>{pending ? 'Đang lưu…' : incident ? 'Lưu bệnh án' : reviewLock && unlock ? 'Lưu và mở khóa' : reviewLock ? 'Lưu và kiểm tra gỡ khóa' : 'Lưu tái khám'}</button>
      </div>
    </form>
  </VetDialog>
}
