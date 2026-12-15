import { useRef, useState } from 'react'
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

  return <section className="vet-medical-form" aria-label="Đơn thuốc từ kho">
    <strong>Đơn thuốc từ kho</strong>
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
        {medicine && Number(row.quantity) > medicine.quantity &&
          <p className="vet-message vet-error" role="alert">Kho còn {medicine.quantity} {medicine.unit}. Hãy giảm số lượng hoặc đổi thuốc.</p>}
        <button type="button" className="vet-button" onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}>Xóa dòng thuốc</button>
      </fieldset>
    })}
    <button type="button" className="vet-button" disabled={stock.loading || !!stock.error || !available || rows.length >= 50}
      onClick={() => {
        const key = next.current++
        setRows((current) => [...current, { key, supplyId: '', quantity: '' }])
      }}>Thêm thuốc</button>
    <p>Tiền thuốc {vnd.format(total)} · Phí khám {vnd.format(Number(examFee) || 0)} · Tổng tạm tính {vnd.format(total + (Number(examFee) || 0))}</p>
  </section>
}
