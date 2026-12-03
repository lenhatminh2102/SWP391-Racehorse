import { useId, useState } from 'react'
import { getOwnerToday } from '../../../demo/ownerData.js'
import { canSaveVetDate, formatVetDate } from '../../../demo/vetData.js'
import { VetDeleteDialog, VetDialog, VetIcon } from '../../components/ui/VetControls.jsx'
import './ClinicalRecordControls.css'

const recordLabels = { exams: 'lần khám', injuries: 'ghi nhận chấn thương', prescriptions: 'đơn thuốc' }

export function HorseSelect({ horses, selected, onChange, allowAll = false }) {
  return (
    <label className="vet-field vet-record-horse-select">
      <span>Ngựa</span>
      <select value={selected} onChange={(event) => onChange(event.target.value)}>
        {allowAll && <option value="">Tất cả ngựa</option>}
        {horses.map((horse) => <option key={horse.id} value={horse.id}>{horse.name} / {horse.id}</option>)}
      </select>
    </label>
  )
}

export function RecordDialog({ title, record, fields, horses, today, followUp = false, regions, onClose, onSave }) {
  const [failedToSave, setFailedToSave] = useState(false)
  const [draftDate, setDraftDate] = useState(record.date || today)
  const [invalidFollowUp, setInvalidFollowUp] = useState(false)
  const followUpErrorId = useId()
  const historicalDate = Boolean(record.date && record.date < today)
  const date = historicalDate ? record.date : draftDate
  const followUpMin = record.followUpDate && record.followUpDate < today ? record.followUpDate : today

  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    const saveDate = getOwnerToday()
    if (!horses.some((horse) => horse.id === values.horseId) ||
        !canSaveVetDate(values.date, saveDate, record.date) || values.date > saveDate) {
      setFailedToSave(true)
      return
    }
    if (followUp && values.followUpDate &&
        (!canSaveVetDate(values.followUpDate, saveDate, record.followUpDate) || values.followUpDate < values.date)) {
      setInvalidFollowUp(true)
      form.elements.followUpDate.focus()
      return
    }
    for (const field of fields) {
      if (!values[field.name].trim()) {
        form.elements[field.name].setCustomValidity('Nhập nội dung cho mục này.')
        form.reportValidity()
        return
      }
      values[field.name] = values[field.name].trim()
    }
    if (!onSave({ ...record, ...values, id: record.id || crypto.randomUUID() })) {
      setFailedToSave(true)
    }
  }

  return (
    <VetDialog title={title} onClose={onClose}>
      <form className="vet-record-form" onSubmit={submit}>
        <label className="vet-field">
          <span>Ngựa</span>
          <select name="horseId" defaultValue={record.horseId || ''} required>
            <option value="">Chọn ngựa</option>
            {horses.map((horse) => <option key={horse.id} value={horse.id}>{horse.name} / {horse.id}</option>)}
          </select>
        </label>
        <label className="vet-field">
          <span>{followUp ? 'Ngày khám' : 'Ngày ghi nhận'}</span>
          <input type="date" name="date" value={date} min={today} max={today} readOnly={historicalDate} required onChange={(event) => {
            setDraftDate(event.target.value)
            setInvalidFollowUp(false)
          }} />
        </label>
        {followUp && (
          <div className="vet-record-follow-up">
            <label className="vet-field">
              <span>Ngày hẹn tái khám</span>
              <input
                type="date"
                name="followUpDate"
                min={date > followUpMin ? date : followUpMin}
                defaultValue={record.followUpDate || ''}
                aria-invalid={invalidFollowUp || undefined}
                aria-describedby={invalidFollowUp ? followUpErrorId : undefined}
                onBlur={(event) => setInvalidFollowUp(event.target.validity.rangeUnderflow)}
                onInvalid={(event) => setInvalidFollowUp(event.target.validity.rangeUnderflow)}
                onInput={() => setInvalidFollowUp(false)}
              />
            </label>
            {invalidFollowUp && <p id={followUpErrorId} className="vet-record-error" role="alert">Ngày hẹn tái khám mới phải từ hôm nay và từ ngày khám trở đi.</p>}
          </div>
        )}
        {regions && (
          <label className="vet-field">
            <span>Vị trí chấn thương</span>
            <select name="region" defaultValue={record.region} required>
              {Object.entries(regions).map(([id, region]) => <option value={id} key={id}>{region.label}</option>)}
            </select>
          </label>
        )}
        {fields.map(({ name, label, type }) => {
          const Field = type === 'textarea' ? 'textarea' : 'input'
          return (
            <label className="vet-field" key={name}>
              <span>{label}</span>
              <Field name={name} defaultValue={record[name] || ''} onInput={(event) => event.target.setCustomValidity('')} required />
            </label>
          )
        })}
        {failedToSave && <p className="vet-record-error" role="alert">Không lưu được hồ sơ. Kiểm tra dữ liệu rồi thử lại.</p>}
        <div className="vet-actions vet-record-form-actions">
          <button className="vet-button" type="button" onClick={onClose}>Hủy</button>
          <button className="vet-button vet-primary" type="submit">Lưu thay đổi</button>
        </div>
      </form>
    </VetDialog>
  )
}

export function RecordActions({ collection, onEdit, onDelete }) {
  return (
    <div className="vet-actions">
      <button type="button" className="vet-button" onClick={onEdit}><VetIcon name="edit" /> Chỉnh sửa</button>
      <button type="button" className="vet-button vet-record-delete" aria-label={`Xóa ${recordLabels[collection]}`} onClick={onDelete}>Xóa</button>
    </div>
  )
}

export function RecordDeleteDialog({ collection, record, update, onClose }) {
  const label = recordLabels[collection]
  return (
    <VetDeleteDialog
      title={`Xóa ${label}`}
      description={`Bạn có muốn xóa ${label} ngày ${formatVetDate(record.date)}?`}
      onClose={onClose}
      onConfirm={() => update((current) => ({
        ...current,
        [collection]: current[collection].filter((item) => item.id !== record.id),
      }))}
    />
  )
}
