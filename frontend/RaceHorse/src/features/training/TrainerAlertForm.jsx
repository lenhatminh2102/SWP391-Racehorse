import { useState } from 'react'
import { createThresholdAlert, listAlertReadings, updateThresholdAlert } from '../../../client-api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'

export default function TrainerAlertForm({ token, horses, initialHorse, item, onCancel, onSaved }) {
  const [horseId, setHorseId] = useState(initialHorse || '')
  const [readingId, setReadingId] = useState('')
  const [metric, setMetric] = useState(item?.metric || 'HEART_RATE')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const readings = useApiQuery(listAlertReadings, token, { id: horseId, enabled: !item && Boolean(horseId) })
  const reading = readings.data?.find(row => String(row.id) === readingId)
  const heart = metric === 'HEART_RATE'
  const value = item?.value ?? (heart ? reading?.heartRateBpm : reading?.temperatureC)
  const unit = heart ? 'bpm' : '°C'

  async function submit(event) {
    event.preventDefault()
    if (pending || value == null) return
    const threshold = Number(new FormData(event.currentTarget).get('threshold'))
    setError('')
    setPending(true)
    try {
      const saved = item
        ? await updateThresholdAlert({ token, id: item.id, body: { threshold } })
        : await createThresholdAlert({ token, body: { vitalSignId: reading.id, metric, threshold } })
      onSaved(saved)
    } catch (reason) {
      setError(reason.message)
    } finally {
      setPending(false)
    }
  }

  return <form className="trainer-alert-form" onSubmit={submit}>
    <h3>{item ? 'Sửa ngưỡng · ' + item.horseName + ' · ' + item.metricName : 'Tạo cảnh báo từ sinh hiệu sau tập'}</h3>
    {!item && <>
      <label className="training-field">Ngựa phụ trách
        <select required value={horseId} onChange={e => { setHorseId(e.target.value); setReadingId(''); setError('') }}>
          <option value="">Chọn ngựa</option>
          {horses.map(h => <option key={h.id} value={h.id}>{h.name} · {h.code}</option>)}
        </select>
      </label>
      {readings.loading && <p role="status">Đang tải sinh hiệu…</p>}
      {readings.error && <p role="alert">{readings.error.message} <button className="training-button" type="button" onClick={readings.reload}>Thử lại</button></p>}
      {readings.data?.length === 0 && <p>Chưa có sinh hiệu sau tập của ngựa này.</p>}
      {readings.data?.length > 0 && <label className="training-field">Lần đo (50 lần gần nhất)
        <select required value={readingId} onChange={e => { setReadingId(e.target.value); setError('') }}>
          <option value="">Chọn lần đo</option>
          {readings.data.map(row => <option key={row.id} value={row.id}>
            Buổi #{row.sessionId} · {new Date(row.recordedAt).toLocaleString('vi-VN')} · {row.heartRateBpm} bpm · {row.temperatureC} °C
          </option>)}
        </select>
      </label>}
      {reading && <label className="training-field">Chỉ số
        <select value={metric} onChange={e => { setMetric(e.target.value); setError('') }}>
          <option value="HEART_RATE">Nhịp tim</option><option value="TEMPERATURE">Thân nhiệt</option>
        </select>
      </label>}
    </>}
    {value != null && <label className="training-field">Ngưỡng cảnh báo ({unit}) · Số đo thực tế {value} {unit}
      <input key={readingId + metric} type="number" name="threshold" min="0.1" step="0.1" required
        max={(Number(value) - 0.1).toFixed(1)} defaultValue={item?.threshold} />
      <small>Nhập ngưỡng thấp hơn số đo. Chỉ áp dụng cho lần đo này.</small>
    </label>}
    {error && <p role="alert" className="training-error">{error}</p>}
    <div className="training-row-actions">
      <button className="training-button training-button-primary" disabled={pending || value == null}>
        {pending ? 'Đang lưu…' : 'Lưu cảnh báo'}
      </button>
      <button type="button" className="training-button" onClick={onCancel} disabled={pending}>Bỏ qua</button>
    </div>
  </form>
}
