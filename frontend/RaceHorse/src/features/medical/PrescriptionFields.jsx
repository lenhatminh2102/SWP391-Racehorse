import { useRef, useState } from 'react'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { splitDose, vnd } from './medicalRules.js'
import { QueryNotice } from './MedicalFeedback.jsx'

const times = { 1: '08:00', 2: '08:00, 20:00', 3: '08:00, 14:00, 20:00', 4: '06:00, 12:00, 18:00, 22:00' }

function DosePreview({ row, unit }) {
  const count = row.dosesPerDay * row.durationDays
  const dose = row.doseQuantity ? Number(row.doseQuantity) : splitDose(row.quantity, count)
  const total = Math.round(dose * 100) * count
  return <div className="vet-dose-preview" aria-live="polite">
    <strong>Giờ cho thuốc · {times[row.dosesPerDay]}</strong>
    {count > 0 && Number(row.quantity) > 0 && (dose > 0 && total <= Math.round(row.quantity * 100)
      ? <p>{count} liều theo đơn · {dose} {unit}/liều · Tổng {total / 100} {unit}</p>
      : <p role="alert">Kiểm tra tổng lượng cấp và lượng mỗi liều trước khi lưu.</p>)}
    <small>Giờ uống đã qua hôm nay được dời sang cuối đợt để ngựa uống đủ số liều. Mỗi liều thành việc “Cho thuốc” của Groom ô chuồng.</small>
  </div>
}

export default function PrescriptionFields({ stock, examFee }) {
  const [rows, setRows] = useState([])
  const next = useRef(0)
  const catalog = stock.data ?? []
  const selected = new Set(rows.map((row) => row.supplyId))
  const available = catalog.some((medicine) => medicine.quantity > 0 && !selected.has(String(medicine.id)))
  const total = rows.reduce((sum, row) => {
    const medicine = catalog.find(({ id }) => String(id) === row.supplyId)
    return sum + Math.round((medicine?.unitPrice ?? 0) * Number(row.quantity))
  }, 0)

  function change(index, values) {
    setRows((current) => current.map((row) => row.key === index ? { ...row, ...values } : row))
  }

  return <section className="vet-medical-form vet-prescription" aria-label="Đơn thuốc từ kho">
    <h3 className="tw:flex tw:items-center tw:gap-2"><VetIcon name="deworm" />Đơn thuốc từ kho</h3>
    <QueryNotice query={stock} empty={!catalog.length && 'Chưa có thuốc trong danh mục.'} />
    {rows.map((row, index) => {
      const medicine = catalog.find(({ id }) => String(id) === row.supplyId)
      return <fieldset key={row.key} className="vet-medical-entry">
        <legend>Thuốc {index + 1}</legend>
        <label className="vet-field">Thuốc
          <select name="supplyId" required value={row.supplyId} onChange={(event) => change(row.key, { supplyId: event.target.value })}>
            <option value="">Chọn thuốc</option>
            {catalog.map((item) => {
              const id = String(item.id)
              return <option key={id} value={id} disabled={id !== row.supplyId && (item.quantity <= 0 || selected.has(id))}>
                {item.name} · {vnd.format(item.unitPrice)}/{item.unit} · Còn {item.quantity}
              </option>
            })}
          </select>
        </label>
        <div className="vet-medical-fields vet-dose-fields">
          <label className="vet-field">Tổng lượng cấp{medicine && ` (${medicine.unit})`}
            <input name="quantity" type="number" required min=".01" max={medicine ? Math.min(medicine.quantity, 99999999.99) : 99999999.99} step=".01" value={row.quantity}
              onChange={(event) => change(row.key, { quantity: event.target.value })} />
          </label>
          <label className="vet-field">Số ngày dùng<input name="durationDays" type="number" min="1" max="2147483647" step="1" required
            value={row.durationDays} onChange={e => change(row.key, { durationDays: e.target.value })} /></label>
          <label className="vet-field">Số liều mỗi ngày
            <select name="dosesPerDay" value={row.dosesPerDay} onChange={e => change(row.key, { dosesPerDay: Number(e.target.value) })}>
              {[1, 2, 3, 4].map(n => <option key={n} value={n}>{n} liều/ngày</option>)}
            </select>
          </label>
          <label className="vet-field">Lượng mỗi liều{medicine && ' (' + medicine.unit + ')'}
            <input type="number" name="doseQuantity" min=".01" max="99999999.99" step=".01" placeholder="Để trống để chia đều"
              value={row.doseQuantity} onChange={e => change(row.key, { doseQuantity: e.target.value })} />
          </label>
        </div>
        <DosePreview row={row} unit={medicine?.unit} />
        <label className="vet-field">Liều dùng<input name="dosage" maxLength={100} required /></label>
        <label className="vet-field">Hướng dẫn<textarea name="instructions" rows={2} maxLength={500} /></label>
        {medicine && <p>Tạm tính {vnd.format(Math.round(medicine.unitPrice * Number(row.quantity)))}</p>}
        <button type="button" className="vet-button vet-delete-button tw:justify-self-start" onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}><VetIcon name="close" />Xóa dòng thuốc</button>
      </fieldset>
    })}
    <button type="button" className="vet-button" disabled={stock.loading || !!stock.error || !available || rows.length >= 50}
      onClick={() => {
        const key = next.current++
        setRows((current) => [...current, { key, supplyId: '', quantity: '', durationDays: '', dosesPerDay: 1, doseQuantity: '' }])
      }}><VetIcon name="plus" />Thêm thuốc</button>
    <dl className="vet-prescription-total">
      <div><dt>Tiền thuốc</dt><dd>{vnd.format(total)}</dd></div>
      <div><dt>Phí khám</dt><dd>{vnd.format(Number(examFee) || 0)}</dd></div>
      <div><dt>Tổng tạm tính</dt><dd aria-live="polite">{vnd.format(total + (Number(examFee) || 0))}</dd></div>
    </dl>
  </section>
}
