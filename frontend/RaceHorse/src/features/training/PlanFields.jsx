import { createContext, useContext, useId, useState } from 'react'
import { phases, targetFields } from './planTargets.js'
import { formatDate } from './sessionFormat.js'
import { shiftLabels } from './trainingRules.js'

const FieldErrors = createContext({})

export function PlanForm({ error, onSubmit, onDraft, children }) {
  const [invalid, setInvalid] = useState({})
  const fields = { ...error?.fields, ...invalid }
  if (error?.code === 'TEMPLATE_NAME_TAKEN') fields.name = error.message
  if (error?.code === 'PLAN_SESSIONS_OUT_OF_RANGE') fields.endDate = error.message
  if (fields.distanceRangeValid) fields.maxDistanceM = fields.distanceRangeValid
  if (fields.percentSumValid) fields.heavyPct = fields.percentSumValid

  function validate(event) {
    const form = event.currentTarget
    const errors = {}
    for (const control of form.elements) {
      if (control.willValidate && !control.validity.valid) {
        errors[control.name] = control.validity.valueMissing ? 'Vui lòng điền trường này.' : control.validationMessage
      }
    }
    setInvalid(errors)
    const first = form.querySelector('input:invalid, select:invalid, textarea:invalid')
    if (!first) return onSubmit(event)
    event.preventDefault()
    first.focus()
  }

  return <FieldErrors value={fields}>
    <form className="training-plans-form" noValidate onSubmit={validate} onInput={event => {
      const name = event.target.name
      if (invalid[name]) setInvalid({ ...invalid, [name]: undefined })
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
    {data.minDistanceM != null && <div><dt>Cự ly</dt><dd>{data.minDistanceM}–{data.maxDistanceM} m</dd></div>}
    {data.lightPct != null && <div><dt>Nhẹ / Vừa / Nặng</dt><dd>{data.lightPct}% / {data.mediumPct}% / {data.heavyPct}%</dd></div>}
  </dl>
}

export function TargetFields({ initial, template = false, editingPlan = false }) {
  const [ratios, setRatios] = useState(initial)
  const sum = Number(ratios.lightPct || 0) + Number(ratios.mediumPct || 0) + Number(ratios.heavyPct || 0)
  return <>
    <label className="training-field">{template ? 'Tên mẫu' : 'Tên giáo án'}
      <PlanControl autoFocus name="name" defaultValue={initial.name} required maxLength={100} />
    </label>
    {template && <label className="training-field">Giai đoạn
      <PlanControl as="select" name="phase" defaultValue={initial.phase || ''} required>
        <option value="">Chọn giai đoạn</option>
        {Object.entries(phases).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </PlanControl>
    </label>}
    {targetFields.map(([key, label, min, max]) => <label className="training-field" key={key}>{label}
      <PlanControl type="number" name={key} min={min} max={max} required defaultValue={initial[key]}
        disabled={editingPlan && key === 'minAgeYears'}
        onChange={key.endsWith('Pct') ? (event) => setRatios({ ...ratios, [key]: event.target.value }) : undefined} />
    </label>)}
    <output className="training-ratio" data-valid={sum === 100}>Tổng tỷ lệ {sum}% / 100%</output>
  </>
}

export function PlanError({ error, onReload }) {
  if (!error) return null
  const fields = Object.values(error.fields || {})
  return <div role="alert" className="training-error">
    {[...new Set(fields.length ? fields : [error.message || error])].map((message) => <p key={message}>{message}</p>)}
    {error.code === 'PLAN_SESSIONS_OUT_OF_RANGE' && Array.isArray(error.details) && error.details.filter(Boolean).map(({ sessionId, date, shift, reason }) =>
      <p key={sessionId}>Buổi #{sessionId} · {formatDate(typeof date === 'string' ? date : '')} · {shiftLabels[shift] || shift || 'Chưa rõ ca'} — {reason}</p>)}
    {onReload && ['PLAN_VERSION_CONFLICT', 'TEMPLATE_VERSION_CONFLICT'].includes(error.code) &&
      <button type="button" className="training-button" onClick={onReload}>Bỏ bản nháp và tải lại</button>}
  </div>
}
