import { createContext, useContext, useId, useState } from 'react'
import { packageLabel } from '../../../client-api/packageFields.js'
import { packageCodes, targetFields } from './planTargets.js'
import { dateNumber, formatDate } from './sessionFormat.js'
import { useTrainingRules } from './trainingConfig.js'
import { shiftLabel } from './trainingRules.js'

const FieldErrors = createContext({})

export function PlanForm({ error, onSubmit, onDraft, children }) {
  const [invalid, setInvalid] = useState({})
  const fields = { ...error?.fields, ...invalid }
  if (error?.code === 'TEMPLATE_NAME_TAKEN') fields.name = error.message
  if (error?.code === 'PLAN_SESSIONS_OUT_OF_RANGE') fields.endDate = error.message
  // The overlap response is a 409 without a specific error code.
  if (error?.status === 409 && /trùng thời gian/i.test(error.message)) fields.endDate = error.message
  if (fields.distanceRangeValid) fields.maxDistanceM = fields.distanceRangeValid
  if (fields.percentSumValid) fields.heavyPct = fields.percentSumValid

  function validate(event) {
    const form = event.currentTarget
    const errors = {}
    for (const control of form.elements) {
      if (control.willValidate && !control.validity.valid) {
        errors[control.name] = control.validity.valueMissing ? 'Vui lòng điền trường này.'
          : control.name === 'sessionsPerWeek' ? `Số buổi mỗi tuần phải từ 1 đến ${control.max}.`
            : control.validationMessage
      }
    }
    setInvalid(errors)
    const first = form.querySelector('input:invalid, select:invalid, textarea:invalid')
    if (!first) return onSubmit(event)
    event.preventDefault()
    first.focus()
  }

  return <FieldErrors value={fields}>
    <form className="training-plans-form" noValidate onSubmit={validate} onChange={event => {
      const name = event.target.name
      if (name === 'servicePackage' || name === 'horseId' || name === 'templateId') setInvalid({})
      else if (invalid[name]) setInvalid({ ...invalid, [name]: undefined })
      onDraft?.(event.currentTarget)
    }}>{children}</form>
  </FieldErrors>
}

export function PlanControl({ as: Control = 'input', name, ...props }) {
  const id = useId()
  const message = useContext(FieldErrors)[name]
  return <>
    <Control {...props} name={name} aria-invalid={message ? true : undefined}
      aria-describedby={message ? id : props['aria-describedby']} />
    {message && <small className="plan-field-error" id={id} role="alert">{message}</small>}
  </>
}

export function TargetSummary({ data }) {
  return <dl>
    {data.minAgeYears != null && <div><dt>Tuổi tối thiểu</dt><dd>{data.minAgeYears} tuổi</dd></div>}
    {data.sessionsPerWeek != null && <div><dt>Tần suất</dt><dd>{data.sessionsPerWeek} buổi/tuần</dd></div>}
    {data.minDistanceM != null && <div><dt>Cự ly</dt><dd>{dateNumber.format(data.minDistanceM)}–{dateNumber.format(data.maxDistanceM)} m</dd></div>}
    {data.lightPct != null && <div><dt>Nhẹ / Vừa / Nặng</dt><dd>{data.lightPct}% / {data.mediumPct}% / {data.heavyPct}%</dd></div>}
  </dl>
}

export function PackageOptions() {
  return packageCodes.map(code => <option key={code} value={code}>{packageLabel(code)}</option>)
}

export function TargetFields({ initial, limits, onPackageChange, editingPlan = false, awaitingLimits = false }) {
  const { distanceM, minAgeHeavyYears } = useTrainingRules()
  const template = Boolean(onPackageChange)
  const { basic, maxSessions } = limits
  const errors = useContext(FieldErrors)
  const [values, setValues] = useState(initial)
  const percentages = [values.lightPct, values.mediumPct, basic ? 0 : values.heavyPct].map(Number)
  const sum = percentages.reduce((total, value) => total + (value || 0), 0)
  const sessions = Number(values.sessionsPerWeek)
  const counts = percentages.map(value => sessions * value / 100)
  const exact = sessions > 0 && sum === 100 && counts.every(n => Number.isInteger(n) && n >= 0)
  return <>
    <label className="training-field">{template ? 'Tên mẫu' : 'Tên giáo án'}
      <PlanControl autoFocus name="name" defaultValue={initial.name ?? initial.templateName} required maxLength={100} />
    </label>
    {template && <>
      <label className="training-field">Gói dịch vụ
        <PlanControl as="select" name="servicePackage" defaultValue={initial.servicePackage || ''} required
          onChange={event => onPackageChange(event.target.value)}>
          <option value="" disabled>Chọn gói cho mẫu</option>
          <PackageOptions />
        </PlanControl>
      </label>
      <label className="training-recovery training-plans-wide">
        <input type="checkbox" name="recovery" defaultChecked={initial.recovery === true} />
        Mẫu hồi phục
        <small>Dùng cho giáo án đầu tiên sau khi gỡ khóa huấn luyện.</small>
      </label>
    </>}
    {targetFields(distanceM).map(([key, label, min, max]) => {
      const weekly = key === 'sessionsPerWeek'
      const locked = basic && key === 'heavyPct'
      return <label className="training-field" key={key}>{label}
        <PlanControl type="number" name={key} min={min} max={weekly ? maxSessions : max} required={key !== 'minAgeYears'}
          value={locked ? 0 : values[key] ?? ''} readOnly={locked} disabled={editingPlan && key === 'minAgeYears'}
          onChange={event => setValues({ ...values, [key]: event.target.value })} />
        {key === 'minAgeYears' && !editingPlan && <small>
          {template ? 'Có thể để trống.' : 'Để trống để dùng tuổi tối thiểu của mẫu.'}
          {!basic && minAgeHeavyYears != null && ` Bài Nặng yêu cầu từ ${minAgeHeavyYears} tuổi.`}
        </small>}
        {weekly && !awaitingLimits && !errors.sessionsPerWeek && <small aria-live="polite" className={sessions > maxSessions ? 'plan-field-error' : undefined}>
          {sessions > maxSessions ? `Giảm số buổi xuống tối đa ${maxSessions} buổi mỗi tuần.` : `Từ 1 đến ${maxSessions} buổi mỗi tuần.`}
        </small>}
        {locked && <small>Gói cơ bản chỉ tập Nhẹ hoặc Vừa.</small>}
      </label>
    })}
    <output className="training-ratio" data-valid={sum === 100}>Tổng tỷ lệ {sum}% / 100%</output>
    <p className="training-plans-wide training-ratio-help" aria-live="polite">
      Cự ly từ {dateNumber.format(distanceM.min)} đến {dateNumber.format(distanceM.max)} m. Tỷ lệ là mục tiêu phân bổ số buổi theo cường độ.
      {exact && ` Với ${sessions} buổi mỗi tuần, mục tiêu là ${counts[0]} buổi nhẹ, ${counts[1]} buổi vừa và ${counts[2]} buổi nặng.`}
    </p>
  </>
}

export function PlanError({ error, onReload, onEditTemplate }) {
  const { shifts } = useTrainingRules()
  if (!error) return null
  const fields = Object.values(error.fields || {})
  return <div role="alert" className="training-error">
    {[...new Set(fields.length ? fields : [error.message || error])].map((message) => <p key={message}>{message}</p>)}
    {error.code === 'TEMPLATE_PACKAGE_REQUIRED' && onEditTemplate &&
      <button type="button" className="training-button" onClick={onEditTemplate}>Mở mẫu để chọn gói</button>}
    {error.code === 'PLAN_SESSIONS_OUT_OF_RANGE' && Array.isArray(error.details) && error.details.filter(Boolean).map(({ sessionId, date, shift, reason }) =>
      <p key={sessionId}>Buổi #{sessionId} · {formatDate(typeof date === 'string' ? date : '')} · {shiftLabel(shifts.find(item => item.code === shift)) || 'Chưa rõ ca'} — {reason}</p>)}
    {onReload && ['PLAN_VERSION_CONFLICT', 'TEMPLATE_VERSION_CONFLICT'].includes(error.code) &&
      <button type="button" className="training-button" onClick={onReload}>Bỏ bản nháp và tải lại</button>}
  </div>
}
