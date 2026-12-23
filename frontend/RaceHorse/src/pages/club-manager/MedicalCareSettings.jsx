import { useRef, useState } from 'react'
import { getMedicalSettings, saveMedicalSettings } from '../../../client-api/medicalSettingsService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { PageHeading, Panel } from './ManagerPanels.jsx'
import { medicalFields, settingsForm, validateSettings } from './medicalSettings.js'
import './MedicalCareSettings.css'

const groups = [
  ['Chu kỳ chăm sóc', 'Để trống để dùng chu kỳ mặc định theo tháng hoặc tuần của câu lạc bộ. Thay đổi chỉ áp dụng cho lịch chuẩn được tạo sau khi lưu. Lịch đã đặt giữ nguyên.', 0, 3],
  ['Sau tiêm phòng', 'Ngày tiêm là ngày đầu tiên. Nhập 0 để tắt từng mục. Các đợt đã bắt đầu giữ nguyên thời hạn.', 3, 5],
  ['Nhắc lịch', 'Áp dụng chung cho lịch chăm sóc dự phòng. Nhập 0 ở lần cuối để nhắc đúng ngày hẹn.', 5, 7],
]

async function loadSettings(options) {
  return settingsForm(await getMedicalSettings(options))
}

function message(error) {
  return ({
    401: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    403: 'Chỉ quản lý câu lạc bộ có quyền truy cập cấu hình này.',
    404: 'Không tìm thấy /api/settings/medical-care. Kiểm tra địa chỉ và phiên bản máy chủ.',
  })[error.status] || error.message
}

function SettingsEditor({ initial, token, reload }) {
  const [baseline, setBaseline] = useState(initial)
  const [form, setForm] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const sending = useRef(false)
  const {body, errors} = validateSettings(form)
  const dirty = medicalFields.some(({key}) => form[key] !== baseline[key])

  function change(next) {
    setForm(next)
    setSaved(false)
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    if (!dirty || sending.current || !body) return
    sending.current = true
    setSaving(true)
    setError('')
    try {
      const updated = settingsForm(await saveMedicalSettings({token, body}))
      setBaseline(updated)
      setForm(updated)
      setSaved(true)
    } catch (err) {
      setError(message(err))
    } finally {
      sending.current = false
      setSaving(false)
    }
  }

  return <form className="medical-settings" onSubmit={submit}>
    {groups.map(([title, subtitle, start, end]) => <Panel key={title} title={title} subtitle={subtitle}>
      <div className="medical-settings-fields">
        {medicalFields.slice(start, end).map(({key,label,optional}) => <label key={key}>{label}
          <span><input type="text" inputMode="numeric" required={!optional} disabled={saving} name={key}
            placeholder={optional ? 'Dùng chu kỳ mặc định' : undefined}
            aria-invalid={!!errors[key]} aria-describedby={errors[key] ? key + '-error' : undefined}
            value={form[key]} onChange={event => change({...form, [key]: event.target.value})} /> ngày</span>
          {errors[key] && <small id={key + '-error'} role="alert">{errors[key]}</small>}
        </label>)}
      </div>
    </Panel>)}
    <footer>
      {error && <p role="alert">{error}</p>}
      {saved && <p role="status">Đã lưu cấu hình y tế.</p>}
      <button type="button" className="mgr-secondary-button" disabled={saving || dirty} onClick={reload}>Tải lại</button>
      <button type="button" className="mgr-secondary-button" disabled={saving || !dirty}
        onClick={() => change(baseline)}>Hoàn tác</button>
      <button className="mgr-primary-button" disabled={saving || !dirty || !body}>{saving ? 'Đang lưu…' : 'Lưu cấu hình'}</button>
    </footer>
  </form>
}

export default function MedicalCareSettings({ token }) {
  const query = useApiQuery(loadSettings, token)
  return <>
    <PageHeading page="medical-care" />
    {query.data ? <SettingsEditor initial={query.data} token={token} reload={query.reload} /> :
      <div className="medical-settings">
        {query.error ? <p role="alert">{message(query.error)}</p> : <p role="status">Đang tải cấu hình y tế…</p>}
        <footer>
          <button className="mgr-secondary-button" disabled={query.loading} onClick={query.reload}>Tải lại</button>
          <button className="mgr-primary-button" disabled>Lưu cấu hình</button>
        </footer>
      </div>}
  </>
}
