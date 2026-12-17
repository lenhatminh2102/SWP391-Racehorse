import { useRef, useState } from 'react'
import { saveCheckTemplate, saveInjuryCheck } from '../../../api/medicalRecordsService.js'
import { VetDialog } from '../../components/ui/VetControls.jsx'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { MedicalError } from './MedicalFeedback.jsx'
import { checkBody, checkLabels, core, currentShift, decisions, findings, shifts } from './monitoring.js'

function Options({ values }) {
  return <>
    <option value="">Chọn kết quả</option>
    {Object.entries(values).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
  </>
}

function CheckFields({ template, previous }) {
  const serial = useRef(0)
  const [extra, setExtra] = useState([])
  const required = template?.labels ?? []
  const remaining = 30 - required.length - extra.length
  const recent = previous.filter(name => !required.includes(name))
  function add(names) {
    setExtra([...extra, ...names.map(name => ({ id: ++serial.current, name }))])
  }
  return <>
    {template && <strong>{template.stage} · Mẫu #{template.id}</strong>}
    <div className="vet-medical-fields">{Object.entries(core).map(([key, label]) =>
      <label key={key} className="vet-field">{label}<select required name={key}><Options values={findings} /></select></label>)}</div>
    {[...required.map(name => ({ name })), ...extra].map(({ id, name }) =>
      <div className="mc-item" key={id ?? 'label-' + name}>
        <label className="vet-field">Mục kiểm tra<input required name="label" readOnly={!id} defaultValue={name} maxLength={120} /></label>
        <label className="vet-field">Kết quả<select required name="finding"><Options values={findings} /></select></label>
        <label className="vet-field">Ghi chú riêng<input name="itemNote" maxLength={500} /></label>
        {id && <button type="button" className="vet-button" onClick={() => setExtra(extra.filter(row => row.id !== id))}>Bỏ mục</button>}
      </div>)}
    <div className="vet-actions">
      <button type="button" className="vet-button" disabled={!remaining} onClick={() => add([''])}>Thêm mục</button>
      {!extra.length && recent.length > 0 && recent.length <= remaining &&
        <button type="button" className="vet-button" onClick={() => add(recent)}>Dùng lại tên mục phiếu gần nhất</button>}
    </div>
    <label className="vet-field">Kết luận<select required name="decision"><Options values={decisions} /></select></label>
    <small>Đề nghị tái khám hoặc gỡ khóa cần bác sĩ xử lý riêng.</small>
    <label className="vet-field">Nhận xét<textarea name="note" required maxLength={1000} /></label>
  </>
}

export default function CheckDialog({ token, horse, editing, template, previous, shift, today, onClose, onSaved, onReload }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [stop, setStop] = useState(false)
  const [stale, setStale] = useState(false)
  async function submit(event) {
    event.preventDefault()
    if (busy || stale) return
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError(null)
    try {
      const options = { token, id: horse.id }
      if (editing) {
        const labels = stop ? [] : checkLabels(form.get('labels').split('\n').filter(line => line.trim()))
        const stage = form.get('stage').trim()
        const effectiveFrom = form.get('effectiveFrom')
        const selected = form.get('shift')
        if (!stage || (!stop && !labels.length)) throw new Error('Nhập giai đoạn và các mục của mẫu.')
        if (effectiveFrom < getOwnerToday() || (effectiveFrom === getOwnerToday() && currentShift() === 'AFTERNOON' && selected === 'MORNING')) {
          throw new Error('Không thể đổi mẫu cho ca đã qua.')
        }
        await saveCheckTemplate({ ...options, body: { stage, shift: selected, effectiveFrom, labels } })
        onSaved('Đã lưu mẫu cho ca ' + shifts[selected].toLowerCase() + '.', effectiveFrom)
      } else {
        if (today !== getOwnerToday() || shift !== currentShift()) {
          setStale(true)
          throw new Error('Đã chuyển ca. Tải lại trước khi ghi phiếu.')
        }
        const body = checkBody(form)
        await saveInjuryCheck({ ...options, planId: template?.id, body })
        onSaved('Đã lưu phiếu kiểm tra ca ' + shifts[shift].toLowerCase() + '.', today)
      }
    } catch (failure) {
      setError(failure)
      if (failure.status === 409 || failure.status >= 500 || failure.cause) setStale(true)
    } finally {
      setBusy(false)
    }
  }
  return <VetDialog title={editing ? 'Thiết lập mẫu kiểm tra' : 'Ghi phiếu kiểm tra'} onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={submit}>
      <strong>{horse.name} · {horse.code}</strong>
      <fieldset className="vet-medical-form" disabled={busy || stale}>
        {editing ? <>
          <label className="vet-field">Giai đoạn<input name="stage" required maxLength={100} /></label>
          <label className="vet-field">Ca áp dụng<select name="shift" defaultValue={shift}>
            <option value="MORNING">Sáng</option><option value="AFTERNOON">Chiều</option>
          </select></label>
          <label className="vet-field">Hiệu lực từ<input name="effectiveFrom" type="date" required min={today} defaultValue={today} /></label>
          <label><input type="checkbox" checked={stop} onChange={e => setStop(e.target.checked)} /> Dừng mẫu của ca này và dùng phiếu tự do</label>
          {!stop && <label className="vet-field">Mỗi dòng một mục kiểm tra (tối đa 30)<textarea name="labels" rows="5" required /></label>}
        </> : <>
          <p>Ca {shifts[shift].toLowerCase()} hôm nay · Chuyển ca lúc 13 giờ Việt Nam. Không ghi lùi ngày.</p>
          <CheckFields template={template} previous={previous} />
        </>}
      </fieldset>
      <MedicalError error={error} />
      <div className="vet-actions">
        <button className="vet-button" type="button" disabled={busy} onClick={onClose}>Hủy</button>
        {stale ? <button className="vet-button" type="button" onClick={onReload}>Tải lại lịch và phiếu</button>
          : <button className="vet-button vet-primary" disabled={busy}>{busy ? 'Đang lưu…' : editing ? 'Lưu mẫu' : 'Lưu phiếu'}</button>}
      </div>
    </form>
  </VetDialog>
}
