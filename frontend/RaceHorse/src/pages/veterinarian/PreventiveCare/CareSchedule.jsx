import { useRef, useState } from 'react'
import { cancelPreventiveCare, completePreventiveCare, createPreventiveCare, listPreventiveCare, updatePreventiveCare } from '../../../../api/medicalCareService.js'
import { listAllClubTrainingHorses } from '../../../../api/trainingService.js'
import { VetDialog, VetIcon } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { QueryNotice } from '../../../features/medical/MedicalFeedback.jsx'
import { readMedicalId } from '../../../routes/workspaceRoutes.js'
import { getOwnerToday } from '../../horse-owner/horseDates.js'
import './CareSchedule.css'

const types = { VACCINATION: 'Tiêm phòng', DEWORMING: 'Tẩy giun', FARRIER: 'Kiểm tra móng' }
const statuses = { SCHEDULED: 'Đã lên lịch', COMPLETED: 'Đã thực hiện', CANCELED: 'Đã hủy' }
const careIcons = { VACCINATION: 'vaccine', DEWORMING: 'deworm', FARRIER: 'farrier' }

function formatDay(value) {
  return value?.slice(0, 10).split('-').reverse().join('/')
}

function CareDialog({ action, item, horses, token, onClose, onSaved }) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const editing = action === 'edit'
  const creating = action === 'create'
  const scheduled = creating || editing
  const today = getOwnerToday()
  const title = { create: 'Thêm lịch chăm sóc', edit: 'Sửa lịch chăm sóc', complete: 'Xác nhận đã thực hiện', cancel: 'Hủy lịch chăm sóc' }[action]

  function close() {
    if (!submitting.current) onClose()
  }

  async function save(event) {
    event.preventDefault()
    if (submitting.current) return
    const form = new FormData(event.currentTarget)
    submitting.current = true
    setPending(true)
    setError('')
    try {
      const options = { token, id: item?.id }
      const schedule = scheduled ? {
        dueDate: form.get('dueDate'),
        repeatEveryDays: form.get('repeatEveryDays') ? Number(form.get('repeatEveryDays')) : null,
        note: form.get('note').trim() || null,
      } : null
      let saved
      if (creating) {
        saved = await createPreventiveCare({ token, body: { horseId: Number(form.get('horseId')), type: form.get('type'), schedule } })
      } else if (editing) {
        saved = await updatePreventiveCare({ ...options, body: schedule })
      } else if (action === 'complete') {
        saved = await completePreventiveCare(options)
      } else {
        saved = await cancelPreventiveCare(options)
      }
      const message = action === 'cancel' ? 'Đã hủy lịch chăm sóc.'
        : action === 'complete' ? (saved.nextScheduleId ? 'Đã ghi nhận hoàn thành và tạo lịch tiếp theo.' : 'Đã ghi nhận hoàn thành.')
          : 'Đã lưu lịch chăm sóc.'
      onSaved(message)
    } catch (err) {
      setError(err.message)
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <VetDialog title={title} onClose={close}>
      <form onSubmit={save}>
        {item && <div className="tw:flex tw:gap-3 tw:items-center">
          <span className="vet-row-symbol"><VetIcon name={careIcons[item.type]} /></span>
          <div><strong>{item.horseName}</strong><p className="vet-medical-muted">{types[item.type]} · {formatDay(item.dueDate)}</p></div>
        </div>}
        <fieldset className="vet-live-care-form" disabled={pending}>
          {creating && <>
            <label className="vet-field">Ngựa<select name="horseId" required defaultValue="">
              <option value="">Chọn ngựa</option>
              {horses.map((horse) => <option key={horse.id} value={horse.id}>{horse.name} · {horse.code}</option>)}
            </select></label>
            <label className="vet-field">Loại chăm sóc<select name="type" required defaultValue="">
              <option value="">Chọn loại chăm sóc</option>
              {Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
          </>}
          {scheduled && <>
            <label className="vet-field">Ngày thực hiện<input type="date" name="dueDate" min={today} required
              defaultValue={item?.dueDate >= today ? item.dueDate : today} /></label>
            {item?.standardInterval ? <p>Giữ chu kỳ chuẩn của câu lạc bộ.</p> : <label className="vet-field">Chu kỳ lặp (ngày)
              <input type="number" name="repeatEveryDays" min="1" max="3650" step="1" defaultValue={item?.repeatEveryDays ?? ''} placeholder="Để trống nếu làm một lần" />
            </label>}
            <label className="vet-field">Ghi chú<textarea name="note" maxLength={500} rows={3} defaultValue={item?.note ?? ''} /></label>
          </>}
          {action === 'complete' && item.repeatEveryDays && <p className="vet-message">Hệ thống sẽ tạo lần chăm sóc tiếp theo sau {item.repeatEveryDays} ngày.</p>}
        </fieldset>
        {error && <p role="alert" className="vet-message vet-error">{error}</p>}
        <div className="vet-actions">
          <button type="button" className="vet-button" onClick={close} disabled={pending}>Quay lại</button>
          <button type="submit" className={`vet-button ${action === 'cancel' ? 'vet-danger-button' : 'vet-primary'}`} disabled={pending}>
            {pending ? 'Đang lưu…' : scheduled ? 'Lưu lịch' : action === 'complete' ? 'Xác nhận hoàn thành' : 'Xác nhận hủy'}
          </button>
        </div>
      </form>
    </VetDialog>
  )
}

export default function CareSchedule({ token }) {
  const query = useApiQuery(listPreventiveCare, token, { keepPreviousData: true })
  const roster = useApiQuery(listAllClubTrainingHorses, token)
  const [horseFilter, setHorseFilter] = useState('')
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [date, setDate] = useState('')
  const [operation, setOperation] = useState(null)
  const [message, setMessage] = useState('')
  const noticeId = readMedicalId(new URLSearchParams(window.location.search).get('careId'))
  const all = query.data ?? []
  const records = all.filter((item) => (!horseFilter || String(item.horseId) === horseFilter) && (!type || item.type === type) && (!status || item.status === status) && (!date || item.dueDate === date))
  const horses = roster.data ?? []
  const filtering = Boolean(date || horseFilter || type || status)
  const today = getOwnerToday()

  function start(action, item) {
    setMessage('')
    setOperation({ action, item })
  }

  function saved(summary) {
    setOperation(null)
    setMessage(summary)
    query.reload()
  }

  return (
    <div className="vet-live-care">
      <DashboardHeading title="Chăm sóc dự phòng" description="Quản lý lịch tiêm phòng, tẩy giun và kiểm tra móng."
        controls={<button className="vet-button vet-primary" type="button" onClick={() => start('create')} disabled={roster.loading || horses.length === 0}>
          <VetIcon name="plus" />Thêm lịch chăm sóc
        </button>} />
      {roster.error && <div className="vet-actions"><p className="vet-message vet-error" role="alert">{roster.error.message}</p><button className="vet-button" type="button" onClick={roster.reload}>Tải lại danh sách ngựa</button></div>}
      {roster.data && !horses.length && <p className="vet-message vet-warning">Chưa có ngựa trong câu lạc bộ để lên lịch chăm sóc.</p>}
      {message && <p className="vet-message" role="status">{message}</p>}
      <section className="vet-panel" aria-labelledby="live-care-title">
        <header className="vet-panel-header"><h2 id="live-care-title">Lịch chăm sóc</h2>
          <div className="vet-actions">
            {filtering && <button className="vet-button" type="button" onClick={() => { setDate(''); setType(''); setHorseFilter(''); setStatus('') }}>Xóa bộ lọc</button>}
            <button className={date === today ? 'vet-button vet-primary' : 'vet-button'} type="button" aria-pressed={date === today}
              onClick={() => setDate(date === today ? '' : today)}><VetIcon name="calendar" />Hôm nay</button>
          </div>
        </header>
        <div className="vet-live-care-body">
          <div className="vet-live-care-filters">
            <label className="vet-field">Ngựa<select value={horseFilter} onChange={(event) => setHorseFilter(event.target.value)}>
              <option value="">Tất cả</option>
              {[...new Map(all.map((item) => [item.horseId, item.horseName]))].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select></label>
            <label className="vet-field">Loại chăm sóc<select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="">Tất cả</option>{Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label className="vet-field">Trạng thái<select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Tất cả</option>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label className="vet-field">Ngày xem lịch<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
          </div>
          <QueryNotice query={query} empty={!records.length && (filtering ? 'Không có lịch phù hợp. Thử xóa bộ lọc.' : 'Chưa có lịch chăm sóc.')} />
          {query.data && noticeId && !all.some((item) => String(item.id) === noticeId) && <p>Không tìm thấy lịch trong thông báo.</p>}
          {Object.entries(statuses).map(([value, label]) => {
            const group = records.filter((record) => record.status === value)
            if (!group.length) return null
            return <section key={value}>
              <header className="vet-area-header"><h3>{label}</h3><span>{group.length} lịch</span></header>
              <ul className="vet-live-care-list">{group.map((item) => {
                const scheduled = item.status === 'SCHEDULED'
                const overdue = item.overdue === true
                return <li key={item.id} className="vet-live-care-item" data-selected={String(item.id) === noticeId}>
                  <div className="vet-live-care-info">
                    <time dateTime={item.dueDate} aria-label={`Ngày hẹn ${formatDay(item.dueDate)}`} className="vet-care-date" data-overdue={overdue}>
                      <strong>{item.dueDate?.slice(8, 10)}</strong>
                      <span>{item.dueDate?.slice(5, 7)}/{item.dueDate?.slice(0, 4)}</span>
                    </time>
                    <div className="vet-care-summary"><strong>{item.horseName}</strong>
                      <p className="tw:flex tw:items-center tw:gap-2"><VetIcon name={careIcons[item.type]} />{types[item.type] || item.type}{item.standardInterval ? ' · Chu kỳ chuẩn' : item.repeatEveryDays ? ` · Lặp mỗi ${item.repeatEveryDays} ngày` : ''}</p>
                      {item.note && <p className="vet-live-care-note">{item.note}</p>}
                      {item.completedAt && <p>Đã thực hiện ngày {formatDay(item.completedAt)}</p>}
                    </div>
                    {overdue ? <span className="vet-badge" data-tone="injured">Quá hạn</span>
                      : scheduled && item.dueDate === today && <span className="vet-badge" data-tone="watch">Hôm nay</span>}
                  </div>
                  {scheduled && <div className="vet-actions">
                    <button className="vet-button" type="button" onClick={() => start('edit', item)} disabled={query.loading}>Sửa lịch</button>
                    <button className="vet-button vet-primary" type="button" onClick={() => start('complete', item)} disabled={query.loading}><VetIcon name="check" />Đã thực hiện</button>
                    <button className="vet-button vet-delete-button" type="button" onClick={() => start('cancel', item)} disabled={query.loading}>Hủy lịch</button>
                  </div>}
                </li>
              })}</ul>
            </section>
          })}
        </div>
      </section>
      {operation && <CareDialog action={operation.action} item={operation.item} horses={horses} token={token} onClose={() => setOperation(null)} onSaved={saved} />}
    </div>
  )
}
