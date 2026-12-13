import { useRef, useState } from 'react'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { vnd } from './medicalRules.js'
import { QueryNotice } from './MedicalFeedback.jsx'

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
        <div className="vet-medical-fields">
          <label className="vet-field">Số lượng{medicine && ` (${medicine.unit})`}
            <input name="quantity" type="number" required min=".01" max={medicine ? Math.min(medicine.quantity, 99999999.99) : 99999999.99} step=".01" value={row.quantity}
              onChange={(event) => change(row.key, { quantity: event.target.value })} />
          </label>
          <label className="vet-field">Số ngày dùng<input name="durationDays" type="number" min="1" max="2147483647" step="1" required /></label>
        </div>
        <label className="vet-field">Liều dùng<input name="dosage" maxLength={100} required /></label>
        <label className="vet-field">Hướng dẫn<textarea name="instructions" rows={2} maxLength={500} /></label>
        {medicine && <p>Tạm tính {vnd.format(Math.round(medicine.unitPrice * Number(row.quantity)))}</p>}
        <button type="button" className="vet-button vet-delete-button tw:justify-self-start" onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}><VetIcon name="close" />Xóa dòng thuốc</button>
      </fieldset>
    })}
    <button type="button" className="vet-button" disabled={stock.loading || !!stock.error || !available || rows.length >= 50}
      onClick={() => {
        const key = next.current++
        setRows((current) => [...current, { key, supplyId: '', quantity: '' }])
      }}><VetIcon name="plus" />Thêm thuốc</button>
    <dl className="vet-prescription-total">
      <div><dt>Tiền thuốc</dt><dd>{vnd.format(total)}</dd></div>
      <div><dt>Phí khám</dt><dd>{vnd.format(Number(examFee) || 0)}</dd></div>
      <div><dt>Tổng tạm tính</dt><dd aria-live="polite">{vnd.format(total + (Number(examFee) || 0))}</dd></div>
    </dl>
  </section>
}
