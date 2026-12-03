import { useState } from 'react'
import { getOwnerToday } from '../../../../demo/ownerData.js'
import { addVetDays, canSaveVetDate, careTypes, formatVetDate, getCareStatus, isVetDate } from '../../../../demo/vetData.js'
import { VetDeleteDialog, VetDialog, VetIcon, VetPagination } from '../../../components/ui/VetControls.jsx'
import { paginateVet } from '../../../utils/vetPagination.js'
import './CareSchedule.css'

const statusOptions = {
  pending: 'Cần thực hiện',
  overdue: 'Quá hạn',
  today: 'Hôm nay',
  upcoming: 'Sắp tới',
  done: 'Đã hoàn thành',
}
const reminderOptions = {
  '7,1': '7 ngày và 1 ngày',
  '3,1': '3 ngày và 1 ngày',
  '1': '1 ngày',
}
const weekdays = ['Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy', 'CN']
const dayMilliseconds = 86_400_000
const careIntervals = [0, 30, 90, 180, 365]

function normalizeSearch(text) {
  return text.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')
}

function readFilters(today) {
  const query = new URLSearchParams(window.location.search)
  const dayParam = query.get('day') || ''
  const day = isVetDate(dayParam) ? dayParam : ''
  const monthParam = query.get('month') || day.slice(0, 7)
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam) ? monthParam : today.slice(0, 7)
  const status = query.get('status')
  const type = query.get('type')

  return {
    month,
    day: day.startsWith(month) ? day : '',
    scope: query.get('scope') === 'all' ? 'all' : '',
    status: Object.hasOwn(statusOptions, status) ? status : 'pending',
    type: Object.hasOwn(careTypes, type) ? type : '',
    stable: query.get('stable') || '',
    q: query.get('q') || '',
    page: query.get('page'),
  }
}

function monthLabel(month) {
  return `Tháng ${Number(month.slice(5))}, ${month.slice(0, 4)}`
}

function careStatusLabel(task, status, today) {
  const days = (Date.parse(task.dueDate) - Date.parse(today)) / dayMilliseconds
  if (status === 'done') return `Đã ghi nhận ${formatVetDate(task.completedOn)}`
  if (status === 'overdue') return `Quá hạn ${-days} ngày`
  if (status === 'today') return 'Hôm nay'
  return days === 1 ? 'Ngày mai' : `Còn ${days} ngày`
}

function CareCalendar({ care, today, month, selectedDay, onMonth, onDay }) {
  const first = new Date(`${month}-01T00:00:00Z`)
  const offset = (first.getUTCDay() + 6) % 7
  const previous = new Date(first)
  previous.setUTCMonth(first.getUTCMonth() - 1)
  const next = new Date(first)
  next.setUTCMonth(first.getUTCMonth() + 1)
  const daysInMonth = (next - first) / dayMilliseconds
  const days = Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, index) => (
    addVetDays(`${month}-01`, index - offset)
  ))
  const scheduled = new Set(care.filter((task) => task.status !== 'done').map((task) => task.dueDate))

  return (
    <section className="vet-panel care-calendar" aria-label="Lịch tháng">
      <div className="care-aside-heading">
        <h2>{monthLabel(month)}</h2>
        <div className="care-calendar-navigation">
          <button type="button" className="care-calendar-arrow" aria-label="Tháng trước" onClick={() => onMonth(previous.toISOString().slice(0, 7))}><VetIcon name="chevronLeft" /></button>
          <button type="button" className="care-calendar-arrow" aria-label="Tháng sau" onClick={() => onMonth(next.toISOString().slice(0, 7))}><VetIcon name="chevronRight" /></button>
        </div>
      </div>

      <div className="care-calendar-grid">
        {weekdays.map((weekday) => <span key={weekday} className="care-weekday">{weekday}</span>)}
        {days.map((day) => {
          const dayNumber = Number(day.slice(8))
          if (!day.startsWith(month)) return <span key={day} className="care-other-month" aria-hidden="true">{dayNumber}</span>
          const hasCare = scheduled.has(day)
          const isOverdue = hasCare && day < today
          return (
            <button
              key={day}
              type="button"
              className="care-calendar-day"
              data-scheduled={hasCare || undefined}
              data-overdue={isOverdue || undefined}
              aria-current={day === today ? 'date' : undefined}
              aria-pressed={day === selectedDay}
              aria-label={`${formatVetDate(day)}${isOverdue ? ', có lịch chăm sóc quá hạn' : hasCare ? ', có lịch chăm sóc' : ''}`}
              onClick={() => onDay(day === selectedDay ? '' : day)}
            >{dayNumber}</button>
          )
        })}
      </div>

      <div className="care-calendar-legend">
        <span><i className="care-legend-today" />Hôm nay</span>
        <span><i />Có lịch chăm sóc</span>
        <span><i className="care-legend-overdue" />Quá hạn</span>
      </div>
    </section>
  )
}

function CareReminders({ reminders, preview, update, today }) {
  function setPreferences(change) {
    update((current) => ({ ...current, reminders: { ...current.reminders, ...change } }))
  }

  return (
    <section className="vet-panel care-reminders" aria-labelledby="care-reminders-title">
      <div className="care-aside-heading">
        <h2 id="care-reminders-title">Nhắc lịch tự động</h2>
        <span className={reminders.enabled ? 'care-reminders-on' : 'care-muted'}>
          {reminders.enabled && <VetIcon name="check" />}{reminders.enabled ? 'Đang bật' : 'Đang tắt'}
        </span>
      </div>
      <p>Nhận nhắc lịch để chuẩn bị chăm sóc trước ngày đến hạn.</p>
      <label className="care-reminder-setting">
        <span>Nhắc trước</span>
        <select value={reminders.leadDays} disabled={!reminders.enabled} onChange={(event) => setPreferences({ leadDays: event.target.value })}>
          {Object.entries(reminderOptions).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="care-reminder-setting">
        <span>Khi quá hạn</span>
        <select value={String(reminders.repeatOverdue)} disabled={!reminders.enabled} onChange={(event) => setPreferences({ repeatOverdue: event.target.value === 'true' })}>
          <option value="true">Nhắc hằng ngày</option>
          <option value="false">Nhắc sau 1 ngày</option>
        </select>
      </label>
      <label className="care-reminder-toggle">
        <input type="checkbox" checked={reminders.enabled} onChange={(event) => setPreferences({ enabled: event.target.checked })} />
        Thông báo trong ứng dụng
      </label>
      {reminders.enabled && preview && (
        <div className="care-reminder-preview">
          <strong><VetIcon name="bell" />{careTypes[preview.type]} / {preview.horse.name}</strong>
          <p>{preview.dueDate === today ? 'Đến hạn hôm nay, ' : 'Ngày đến hạn '}{formatVetDate(preview.dueDate)}.</p>
          <p>Mở lịch để ghi nhận sau khi thực hiện.</p>
          <small>Xem trước thông báo</small>
        </div>
      )}
    </section>
  )
}

function CareEditor({ task, horses, dueDate, today, error, onClose, onSubmit }) {
  const intervals = task?.intervalDays && !careIntervals.includes(task.intervalDays)
    ? [...careIntervals, task.intervalDays]
    : careIntervals

  return (
    <VetDialog title={task ? 'Sửa lịch chăm sóc' : 'Thêm lịch chăm sóc'} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <label className="vet-field">Ngựa
          <select name="horseId" defaultValue={task?.horseId || ''} required>
            <option value="" disabled>Chọn ngựa</option>
            {horses.map((horse) => <option key={horse.id} value={horse.id}>{horse.name} / {horse.id}</option>)}
          </select>
        </label>
        <label className="vet-field">Công việc
          <select name="type" defaultValue={task?.type || 'vaccine'} required>
            {Object.entries(careTypes).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
          </select>
        </label>
        <label className="vet-field">Ngày đến hạn
          <input type="date" name="dueDate" defaultValue={task?.dueDate || (dueDate < today ? today : dueDate)}
            min={task && task.dueDate < today ? task.dueDate : today} required />
        </label>
        <label className="vet-field">Lặp lại sau mỗi lần ghi nhận
          <select name="intervalDays" defaultValue={task?.intervalDays || 0}>
            {intervals.map((days) => <option key={days} value={days}>{days ? `${days} ngày` : 'Không lặp lại'}</option>)}
          </select>
        </label>
        {task?.completedOn && (
          <>
            <label className="vet-field">Ngày thực hiện
              <input type="date" name="completedOn" defaultValue={task.completedOn}
                min={today} max={today} readOnly={task.completedOn < today} required />
            </label>
            <p className="care-form-note">Bạn có thể sửa lịch kế tiếp trong danh sách lịch chăm sóc.</p>
          </>
        )}
        {error && <p className="care-form-error" role="alert">{error}</p>}
        <div className="vet-actions">
          <button type="button" className="vet-button" onClick={onClose}>Hủy</button>
          <button type="submit" className="vet-button vet-primary">{task ? 'Lưu thay đổi' : 'Thêm lịch chăm sóc'}</button>
        </div>
      </form>
    </VetDialog>
  )
}

export default function CareSchedule({ data, horses, update, today }) {
  const [filters, setFilters] = useState(() => readFilters(today))
  const [dialog, setDialog] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [formError, setFormError] = useState('')
  const stables = [...new Set(horses.map((horse) => horse.stable).filter(Boolean))]
  const horsesById = new Map(horses.map((horse) => [horse.id, horse]))
  const care = data.care.map((task) => ({ ...task, horse: horsesById.get(task.horseId), status: getCareStatus(task, today) }))
    .filter((task) => task.horse)
    .sort((first, second) => first.dueDate.localeCompare(second.dueDate))
  const query = normalizeSearch(filters.q)
  const filteredCare = care.filter((task) => (filters.scope === 'all' || task.dueDate.startsWith(filters.month))
    && (!filters.day || task.dueDate === filters.day)
    && (!filters.type || task.type === filters.type)
    && (!filters.stable || task.horse.stable === filters.stable)
    && normalizeSearch(`${task.horse.name} ${task.horse.id}`).includes(query))
  const careByStatus = { pending: [], overdue: [], today: [], upcoming: [], done: [] }
  for (const task of filteredCare) {
    careByStatus[task.status].push(task)
    if (task.status !== 'done') careByStatus.pending.push(task)
  }
  const matching = careByStatus[filters.status]
  const { items: visible, page: currentPage, totalPages } = paginateVet(matching, filters.page)
  const preview = care.find((task) => task.status === 'today' || task.status === 'upcoming') || care.find((task) => task.status === 'overdue')

  function changeFilters(changes) {
    const next = { ...filters, page: 1, ...changes }
    setFilters(next)
    setFeedback('')
    const url = new URL(window.location.href)
    const defaults = { month: today.slice(0, 7), status: 'pending', page: 1 }
    for (const [key, value] of Object.entries(next)) {
      if (!value || value === defaults[key]) {
        url.searchParams.delete(key)
      } else {
        url.searchParams.set(key, value)
      }
    }
    window.history.replaceState(null, '', url)
  }

  function changeMonth(month) {
    changeFilters({ month, day: '', scope: '' })
  }

  function closeDialog() {
    setFormError('')
    setDialog(null)
  }

  function saveCare(event) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const editing = dialog.task
    const horseId = values.get('horseId')
    const type = values.get('type')
    const dueDate = values.get('dueDate')
    const completedOn = values.get('completedOn') || undefined
    const intervalDays = Number(values.get('intervalDays')) || undefined
    const saveDate = getOwnerToday()
    if (!horsesById.has(horseId) || !Object.hasOwn(careTypes, type)) {
      setFormError('Chọn ngựa và công việc hợp lệ.')
      return
    }
    if (!canSaveVetDate(dueDate, saveDate, editing?.dueDate)) {
      setFormError('Ngày đến hạn mới phải là hôm nay hoặc sau đó.')
      return
    }
    if (editing?.completedOn && (!canSaveVetDate(completedOn, saveDate, editing.completedOn) || completedOn > saveDate)) {
      setFormError('Ngày thực hiện phải là hôm nay hoặc trùng ngày đã lưu.')
      return
    }

    const task = {
      id: editing?.id || crypto.randomUUID(),
      horseId,
      type,
      dueDate,
      intervalDays,
    }
    let stale = false
    const saved = update((current) => {
      if (!editing) return { ...current, care: [...current.care, task] }
      const latest = current.care.find((item) => item.id === task.id)
      if (!latest || latest.dueDate !== editing.dueDate || latest.completedOn !== editing.completedOn) {
        stale = true
        return current
      }
      return {
        ...current,
        care: current.care.map((item) => item.id === task.id ? { ...item, ...task, completedOn } : item),
      }
    })
    if (!saved || stale) {
      setFormError(stale ? 'Lịch đã thay đổi. Hãy đóng biểu mẫu và mở lại lịch.' : 'Không lưu được lịch. Hãy kiểm tra lưu trữ của trình duyệt rồi thử lại.')
      return
    }

    if (!editing || task.dueDate !== editing.dueDate || task.horseId !== editing.horseId || task.type !== editing.type) {
      changeFilters({ month: dueDate.slice(0, 7), day: '', scope: '', status: completedOn ? 'done' : 'pending', type: '', stable: '', q: '' })
    }
    closeDialog()
    setFeedback(editing ? 'Đã lưu thay đổi lịch chăm sóc.' : 'Đã thêm lịch chăm sóc.')
  }

  function deleteCare() {
    const id = dialog.task.id
    const saved = update((current) => ({
      ...current,
      care: current.care.filter((task) => task.id !== id),
    }))
    if (saved) setFeedback('Đã xóa lịch chăm sóc.')
    return saved
  }

  function recordCare(event) {
    event.preventDefault()
    const completedOn = new FormData(event.currentTarget).get('completedOn')
    const saveDate = getOwnerToday()
    if (completedOn !== saveDate) {
      setFormError('Ngày thực hiện phải là hôm nay.')
      return
    }
    const recordedId = dialog.task.id
    const nextId = crypto.randomUUID()
    let recordError = ''
    const saved = update((current) => {
      const task = current.care.find((item) => item.id === recordedId && !item.completedOn)
      if (!task) {
        recordError = 'Lịch đã được ghi nhận hoặc đã bị xóa. Hãy trở về danh sách.'
        return current
      }
      if (getCareStatus(task, saveDate) === 'upcoming') {
        recordError = `Lịch chưa đến hạn. Có thể ghi nhận từ ngày ${formatVetDate(task.dueDate)}.`
        return current
      }

      const nextCare = current.care.map((item) => item.id === recordedId ? { ...item, completedOn } : item)
      if (task.intervalDays) {
        nextCare.push({ ...task, id: nextId, dueDate: addVetDays(completedOn, task.intervalDays) })
      }
      return { ...current, care: nextCare }
    })
    if (!saved || recordError) {
      setFormError(recordError || 'Không lưu được ngày thực hiện. Hãy kiểm tra lưu trữ của trình duyệt rồi thử lại.')
      return
    }

    closeDialog()
    setFeedback('Đã ghi nhận chăm sóc.')
  }

  return (
    <div className="care-page">
      <div className="vet-heading">
        <div>
          <h1>Lịch chăm sóc định kỳ</h1>
          <p>Theo dõi tiêm phòng, tẩy giun và chăm sóc móng cho từng ngựa.</p>
        </div>
        <div className="vet-actions care-heading-actions">
          <details className="care-month-picker">
            <summary className="vet-button"><VetIcon name="calendar" />{filters.scope === 'all' ? 'Mọi tháng' : monthLabel(filters.month)}<VetIcon name="chevronDown" /></summary>
            <div className="care-month-popover">
              <label className="vet-field">Chọn tháng
                <input type="month" value={filters.month} onChange={(event) => {
                  if (!event.target.value) return
                  changeMonth(event.target.value)
                  event.target.closest('details').open = false
                }} />
              </label>
              <button type="button" className="vet-button" onClick={(event) => {
                changeMonth(today.slice(0, 7))
                event.currentTarget.closest('details').open = false
              }}>Về tháng hiện tại</button>
            </div>
          </details>
          <button type="button" className="vet-button vet-primary" onClick={() => setDialog({ mode: 'create' })} disabled={!horses.length}><VetIcon name="plus" />Thêm lịch chăm sóc</button>
        </div>
      </div>

      <nav className="care-status-tabs" aria-label="Lọc theo trạng thái lịch chăm sóc">
        {Object.entries(statusOptions).map(([status, label]) => (
          <button key={status} type="button" aria-pressed={filters.status === status} onClick={() => changeFilters({ status })}>
            {label}{status !== 'done' && <span data-status={status}>{careByStatus[status].length}</span>}
          </button>
        ))}
      </nav>

      <div className="care-grid">
        <section className="vet-panel care-queue" aria-labelledby="care-queue-title">
          <div className="care-queue-heading">
            <h2 id="care-queue-title">{filters.status === 'done' ? 'Công việc đã hoàn thành' : 'Công việc cần thực hiện'}</h2>
            <label className="care-search"><VetIcon name="search" /><input type="search" aria-label="Tìm tên hoặc mã ngựa" placeholder="Tìm tên hoặc mã ngựa" value={filters.q} onChange={(event) => changeFilters({ q: event.target.value })} /></label>
          </div>
          <div className="care-filters">
            <div className="care-types" aria-label="Lọc theo công việc" role="group">
              <button type="button" className="vet-button" aria-pressed={!filters.type} onClick={() => changeFilters({ type: '' })}>Tất cả</button>
              {Object.entries(careTypes).map(([type, label]) => (
                <button type="button" className="vet-button" aria-pressed={filters.type === type} onClick={() => changeFilters({ type })} key={type}><VetIcon name={type} />{label}</button>
              ))}
            </div>
            <label className="care-stable">
              <select value={filters.stable} aria-label="Lọc theo khu chuồng" onChange={(event) => changeFilters({ stable: event.target.value })}>
                <option value="">Mọi khu chuồng</option>
                {stables.map((stable) => <option key={stable}>{stable}</option>)}
              </select>
              <VetIcon name="chevronDown" />
            </label>
          </div>
          {filters.day && (
            <div className="care-day-filter">
              <span>Ngày {formatVetDate(filters.day)}</span>
              <button type="button" className="vet-button" onClick={() => changeFilters({ day: '' })}>Bỏ lọc theo ngày</button>
            </div>
          )}

          <table className="care-table" aria-labelledby="care-queue-title" role="table">
            <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Ngựa</th><th scope="col" role="columnheader">Chăm sóc</th><th scope="col" role="columnheader">Ngày đến hạn</th><th scope="col" role="columnheader">Trạng thái</th><th scope="col" role="columnheader">Thao tác</th></tr></thead>
            <tbody role="rowgroup">
              {visible.map((task) => (
                <tr key={task.id} role="row">
                  <th scope="row" role="rowheader"><strong>{task.horse.name}</strong><small>{task.horse.id}{task.horse.stall ? ` / Ô ${task.horse.stall}` : ''}</small></th>
                  <td role="cell"><button type="button" className="care-task-type" aria-label={`Xem lịch ${careTypes[task.type]} cho ${task.horse.name}`} onClick={() => setDialog({ mode: 'view', task })}><VetIcon name={task.type} />{careTypes[task.type]}</button></td>
                  <td role="cell" className="care-task-date"><time dateTime={task.dueDate}>{formatVetDate(task.dueDate)}</time></td>
                  <td role="cell"><span className="care-task-status" data-status={task.status}>{careStatusLabel(task, task.status, today)}</span></td>
                  <td role="cell" className="care-task-action">
                    <div className="vet-actions">
                      {task.status !== 'done' && (
                        <button
                          type="button"
                          className="vet-button"
                          disabled={task.status === 'upcoming'}
                          aria-label={`Ghi nhận ${careTypes[task.type]} cho ${task.horse.name}`}
                          onClick={() => setDialog({ mode: 'record', task })}
                        >Ghi nhận</button>
                      )}
                      <button type="button" className="vet-button" aria-label={`Sửa lịch ${careTypes[task.type]} cho ${task.horse.name}`} onClick={() => setDialog({ mode: 'edit', task })}>Sửa</button>
                      <button type="button" className="vet-button care-delete-button" aria-label={`Xóa lịch ${careTypes[task.type]} cho ${task.horse.name}`} onClick={() => setDialog({ mode: 'delete', task })}>Xóa</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visible.length && <div className="care-empty"><strong>Không có lịch chăm sóc phù hợp</strong><p>Chọn tháng khác hoặc thay đổi bộ lọc.</p></div>}
          <div className="care-queue-footer">
            <p aria-live="polite">{feedback || `Hiển thị ${visible.length}${totalPages > 1 ? ` trên ${matching.length}` : ''} công việc ${filters.status === 'done' ? 'đã hoàn thành' : 'cần thực hiện'}`}</p>
            <VetPagination page={currentPage} totalPages={totalPages} onPage={(page) => changeFilters({ page })} label="Phân trang lịch chăm sóc" />
          </div>
        </section>

        <aside className="care-aside" aria-label="Lịch tháng và nhắc việc">
          <CareCalendar care={care} today={today} month={filters.month} selectedDay={filters.day} onMonth={changeMonth} onDay={(day) => changeFilters({ day })} />
          <CareReminders reminders={data.reminders} preview={preview} update={update} today={today} />
        </aside>
      </div>

      {(dialog?.mode === 'create' || dialog?.mode === 'edit') && (
        <CareEditor task={dialog.task} horses={horses} today={today} error={formError}
          dueDate={filters.day || (today.startsWith(filters.month) ? today : `${filters.month}-01`)}
          onClose={closeDialog} onSubmit={saveCare} />
      )}
      {dialog?.mode === 'record' && (
        <VetDialog title="Ghi nhận chăm sóc" onClose={closeDialog}>
          <form onSubmit={recordCare}>
            <p>{careTypes[dialog.task.type]} / <strong>{dialog.task.horse.name}</strong></p>
            <label className="vet-field">Ngày thực hiện<input type="date" name="completedOn" defaultValue={today} min={today} max={today} required /></label>
            {dialog.task.intervalDays && <p>Lịch kế tiếp sẽ được tạo sau {dialog.task.intervalDays} ngày kể từ ngày thực hiện.</p>}
            {formError && <p className="care-form-error" role="alert">{formError}</p>}
            <div className="vet-actions"><button type="button" className="vet-button" onClick={closeDialog}>Hủy</button><button type="submit" className="vet-button vet-primary">Ghi nhận hoàn thành</button></div>
          </form>
        </VetDialog>
      )}
      {dialog?.mode === 'view' && (
        <VetDialog title="Chi tiết lịch chăm sóc" onClose={closeDialog}>
          <dl className="care-detail">
            <dt>Ngựa</dt><dd>{dialog.task.horse.name} / {dialog.task.horseId}</dd>
            <dt>Công việc</dt><dd>{careTypes[dialog.task.type]}</dd>
            <dt>Ngày đến hạn</dt><dd>{formatVetDate(dialog.task.dueDate)}</dd>
            <dt>Trạng thái</dt><dd>{careStatusLabel(dialog.task, dialog.task.status, today)}</dd>
            <dt>Chu kỳ</dt><dd>{dialog.task.intervalDays ? `${dialog.task.intervalDays} ngày` : 'Không lặp lại'}</dd>
          </dl>
        </VetDialog>
      )}
      {dialog?.mode === 'delete' && (
        <VetDeleteDialog title="Xóa lịch chăm sóc" onClose={closeDialog} onConfirm={deleteCare}
          description={`Xóa lịch ${careTypes[dialog.task.type].toLocaleLowerCase('vi')} của ${dialog.task.horse.name} ngày ${formatVetDate(dialog.task.dueDate)}?`} />
      )}
    </div>
  )
}
