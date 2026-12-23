import { useState } from 'react'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { modes, shifts } from './monitoring.js'

export default function MonitoringFields({ optional, allowInterval, previous }) {
  const [mode, setMode] = useState(optional ? 'NONE' : '')
  const today = getOwnerToday()
  const repeat = mode === 'DAILY' || mode === 'INTERVAL'
  return <>
    <label className="vet-field">Kế hoạch theo dõi sau khám
      <select name="mode" required value={mode} onChange={e => setMode(e.target.value)}>
        <option value="">Chọn hình thức</option>
        {Object.entries(modes).filter(([key]) => key === 'APPOINTMENT' || (optional && key === 'NONE') || (allowInterval && key === 'INTERVAL')).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {mode && mode !== 'NONE' && <>
      <div className="vet-medical-fields">
        {repeat ? <>
          <label className="vet-field">Bắt đầu<input type="date" name="startDate" min={today} required /></label>
          <label className="vet-field">Kết thúc<input type="date" name="endDate" min={today} required /></label>
          {mode === 'INTERVAL' && <label className="vet-field">Cách nhau (ngày)<input type="number" name="intervalDays" min="2" step="1" required /></label>}
        </> : <label className="vet-field">Ngày tái khám<input type="date" name="followUpDate" min={today} required /></label>}
        <label className="vet-field">Ca khám<select name="shiftType" required={repeat}>
          <option value="">{repeat ? 'Chọn ca' : 'Tự xếp ca'}</option>
          {Object.entries(shifts).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
      </div>
      {!repeat && <label className="vet-field">Chỉ định Groom theo dõi (mỗi dòng một mục, tối đa 30)
        <textarea name="groomChecklist" defaultValue={previous?.join('\n')} rows={3} placeholder="Ví dụ: Sưng chân trái" />
      </label>}
      {!repeat && <small>Danh sách này thay thế chỉ định cũ. Để trống nếu không cần theo dõi thêm.</small>}
      <small>Phiếu mới thay thế lịch cũ. Không bắt đầu hoặc hẹn vào Chủ nhật.{repeat && ' Lịch lặp bỏ qua Chủ nhật và giữ nguyên chu kỳ.'}</small>
      <label className="vet-field">Giai đoạn<input name="stage" maxLength={100} /></label>
      <label className="vet-field">Ghi chú theo dõi<textarea name="monitorNote" maxLength={500} rows={2} /></label>
    </>}
  </>
}
