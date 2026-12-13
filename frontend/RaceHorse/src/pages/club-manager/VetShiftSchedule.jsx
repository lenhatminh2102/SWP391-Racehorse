import { useEffect, useId, useRef, useState } from 'react'
import {
  deleteClubHoliday, deleteVetShift, generateVetWeek, listClubHolidays, listScheduledVetOptions,
  listVetShifts, saveClubHoliday, saveVetShift,
} from '../../../api/vetShiftService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { ManagerIcon } from '../../layouts/ManagerLayout.jsx'
import { getOwnerToday } from '../horse-owner/horseDates.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { PageHeading, QueryFeedback, Status } from './ManagerPanels.jsx'
import './VetShiftSchedule.css'

const weekdays = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật']
const firstWeek = '0001-01-01'
const lastFullWeek = '9999-12-20'
const lastDate = '9999-12-26'
const shiftTypes = [
  { value: 'MORNING', label: 'Ca sáng', hours: '08:00–12:00' },
  { value: 'AFTERNOON', label: 'Ca chiều', hours: '13:00–17:00' },
]

function addDays(date, offset) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + offset)
  return value.toISOString().slice(0, 10)
}

function mondayOf(date) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay()
  return addDays(date, -((day + 6) % 7))
}

function initialWeek(fallback) {
  const date = new URLSearchParams(window.location.search).get('weekOf')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || date < firstWeek || date > lastDate) return fallback
  const value = new Date(`${date}T00:00:00Z`)
  return Number.isFinite(value.getTime()) && value.toISOString().slice(0, 10) === date ? mondayOf(date) : fallback
}

function formatDate(date, withYear = false) {
  const [year, month, day] = date.split('-')
  return withYear ? `${day}/${month}/${year}` : `${day}/${month}`
}

function isClosed(date, holidays) {
  return new Date(`${date}T00:00:00Z`).getUTCDay() === 0 || holidays.has(date)
}

function ShiftDay({ date, weekday, today, holiday, shifts, ready, onOpen }) {
  const closed = Boolean(holiday) || weekday === 'Chủ nhật'
  return (
    <article className={`vet-roster-day${date === today ? ' is-today' : ''}${closed ? ' is-closed' : ''}`}>
      <header className="vet-roster-day-heading">
        <div>
          <h3>{weekday}{date === today && <span>Hôm nay</span>}</h3>
          <time dateTime={date} aria-current={date === today ? 'date' : undefined}>{formatDate(date)}</time>
        </div>
        {(weekday !== 'Chủ nhật' || holiday) && (
          <button type="button" className="vet-roster-day-menu" title="Quản lý ngày nghỉ"
            aria-label={`Quản lý ngày nghỉ ${formatDate(date)}`} disabled={!ready}
            onClick={() => onOpen({ type: 'holiday', date, holiday })}>⋯</button>
        )}
      </header>
      {closed ? (
        <p className="vet-roster-closed"><ManagerIcon name="calendar" />{holiday?.name || 'Nghỉ Chủ nhật'}</p>
      ) : shiftTypes.map((type) => {
        const assigned = shifts.filter((shift) => shift.shiftType === type.value)
        return (
          <section key={type.value} className="vet-roster-slot" data-shift={type.value} aria-label={`${type.label} ${formatDate(date)}`}>
            <header><h4>{type.label}</h4><span>{type.hours}</span></header>
            {assigned.length > 0 && (
              <ul className="vet-roster-assigned">
                {assigned.map((shift) => (
                  <li key={shift.id}>
                    <button type="button" disabled={!ready} aria-label={`Sửa ca trực của ${shift.vetName}, ${type.label.toLowerCase()} ${formatDate(date)}`}
                      onClick={() => onOpen({ type: 'shift', date, shiftType: type.value, shift })}>
                      {shift.vetName}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="vet-roster-add-slot" disabled={!ready}
              aria-label={`Thêm bác sĩ, ${type.label.toLowerCase()} ${formatDate(date)}`}
              onClick={() => onOpen({ type: 'shift', date, shiftType: type.value })}>
              <VetIcon name="plus" /> Thêm bác sĩ
            </button>
          </section>
        )
      })}
    </article>
  )
}

function ScheduleDialog({ dialog, token, weekOf, holidays, onOpen, onClose, onSaved }) {
  const ref = useRef(null)
  const titleId = useId()
  const [date, setDate] = useState(dialog.date)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const isShift = dialog.type === 'shift'
  const isHoliday = dialog.type === 'holiday'
  const isGenerate = dialog.type === 'generate'
  const isDeleteShift = dialog.type === 'delete-shift'
  const { shift, holiday } = dialog
  const vets = useApiQuery(listScheduledVetOptions, token, { enabled: isShift })
  const dateClosed = isShift && date && isClosed(date, holidays)

  useEffect(() => {
    const element = ref.current
    element.showModal()
    return () => element.close()
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    try {
      let message
      if (isShift) {
        await saveVetShift({
          id: shift?.id, token,
          body: { vetId: Number(fields.get('vetId')), shiftDate: date, shiftType: fields.get('shiftType') },
        })
        message = shift ? 'Đã cập nhật ca trực.' : 'Đã thêm ca trực.'
      } else if (isHoliday) {
        await saveClubHoliday({ date: dialog.date, name: fields.get('name').trim(), token })
        message = 'Đã lưu ngày nghỉ.'
      } else if (isGenerate) {
        await generateVetWeek({ weekOf, token })
        message = 'Đã tạo lịch trực tuần.'
      } else if (isDeleteShift) {
        await deleteVetShift({ id: shift.id, token })
        message = 'Đã xóa ca trực.'
      } else {
        await deleteClubHoliday({ date: dialog.date, token })
        message = 'Đã bỏ ngày nghỉ.'
      }
      onSaved(message, { date: isShift ? date : null, refreshHolidays: isHoliday || dialog.type === 'delete-holiday' })
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  const title = {
    shift: shift ? 'Sửa ca trực' : 'Thêm ca trực',
    holiday: holiday ? 'Sửa ngày nghỉ' : 'Đặt ngày nghỉ',
    generate: 'Tạo lịch tuần',
    'delete-shift': 'Xóa ca trực',
    'delete-holiday': 'Bỏ ngày nghỉ',
  }[dialog.type]
  const saveLabel = isShift || isHoliday ? 'Lưu' : title
  const formFeedback = isShift && (vets.loading || vets.error || !vets.data?.length || dateClosed)

  return (
    <dialog ref={ref} aria-labelledby={titleId} className="vet-roster-dialog"
      onCancel={(event) => { event.preventDefault(); if (!pending) onClose() }}>
      <header className="vet-roster-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="mgr-secondary-button" aria-label="Đóng" disabled={pending} onClick={onClose}><VetIcon name="close" /></button>
      </header>
      <form onSubmit={submit}>
        {isShift && <>
          <div className="vet-roster-dialog-fields">
            <label>Ngày trực<input type="date" name="shiftDate" value={date} min={firstWeek} max={lastDate}
              onChange={(event) => setDate(event.target.value)} required /></label>
            <label>Ca trực<select name="shiftType" defaultValue={dialog.shiftType} required>
              {shiftTypes.map((type) => <option key={type.value} value={type.value}>{type.label} ({type.hours})</option>)}
            </select></label>
            <label>Bác sĩ thú y<select name="vetId" defaultValue={shift && vets.data?.some((vet) => vet.id === shift.vetId) ? shift.vetId : ''}
              key={vets.data ? 'loaded' : 'loading'} required disabled={!vets.data?.length}>
              <option value="" disabled>Chọn bác sĩ</option>
              {vets.data?.map((vet) => <option value={vet.id} key={vet.id}>{vet.fullName}</option>)}
            </select></label>
          </div>
          <QueryFeedback query={vets} loadingLabel="Đang tải danh sách bác sĩ…" />
          {vets.data?.length === 0 && <p className="vet-roster-help">Chưa có bác sĩ thú y đang hoạt động.</p>}
          {dateClosed && <p className="vet-roster-help">Ngày nghỉ không có ca trực. Chọn ngày khác.</p>}
        </>}
        {isHoliday && <div className="vet-roster-dialog-fields">
          <p>Ngày {formatDate(dialog.date, true)}</p>
          <label>Tên ngày nghỉ<input name="name" defaultValue={holiday?.name} maxLength={120} required /></label>
        </div>}
        {isGenerate && <p className="vet-roster-dialog-note">
          Điền các ca còn trống từ {formatDate(weekOf)} đến {formatDate(addDays(weekOf, 6), true)}. Hệ thống giữ các ca đã xếp và bỏ qua Chủ nhật, ngày nghỉ.
        </p>}
        {isDeleteShift && <p className="vet-roster-dialog-note">
          Xóa ca trực của {shift.vetName} ngày {formatDate(shift.shiftDate, true)}?
        </p>}
        {dialog.type === 'delete-holiday' && <p className="vet-roster-dialog-note">
          Bỏ ngày nghỉ “{holiday.name}” ngày {formatDate(dialog.date, true)}?
        </p>}
        {error && <p className="vet-roster-error" role="alert">{error}</p>}
        <footer className="vet-roster-dialog-actions">
          {isShift && shift && <button type="button" className="vet-roster-danger" disabled={pending}
            onClick={() => onOpen({ ...dialog, type: 'delete-shift' })}>Xóa ca trực</button>}
          {isHoliday && holiday && <button type="button" className="vet-roster-danger" disabled={pending}
            onClick={() => onOpen({ ...dialog, type: 'delete-holiday' })}>Bỏ ngày nghỉ</button>}
          <button type="button" className="mgr-secondary-button" disabled={pending} onClick={onClose}>Hủy</button>
          <button type="submit" className={isDeleteShift || dialog.type === 'delete-holiday' ? 'mgr-primary-button mgr-danger' : 'mgr-primary-button'} disabled={pending || Boolean(formFeedback)}>
            {pending ? 'Đang xử lý…' : saveLabel}
          </button>
        </footer>
      </form>
    </dialog>
  )
}

export default function VetShiftSchedule({ token }) {
  const today = getOwnerToday()
  const todayWeek = mondayOf(today)
  const [weekOf, setWeekOf] = useState(() => initialWeek(todayWeek))
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState('')
  const shifts = useApiQuery(listVetShifts, token, { id: weekOf, keepPreviousData: true })
  const holidays = useApiQuery(listClubHolidays, token, { keepPreviousData: true })
  const holidayMap = new Map(holidays.data?.map((holiday) => [holiday.date, holiday]))
  const days = weekdays.map((name, index) => ({ name, date: addDays(weekOf, index) }))
  const ready = Boolean(shifts.data && holidays.data && !shifts.loading && !holidays.loading)
  const grouped = new Map()
  for (const shift of shifts.data ?? []) {
    const dayShifts = grouped.get(shift.shiftDate) ?? []
    dayShifts.push(shift)
    grouped.set(shift.shiftDate, dayShifts)
  }
  const openDays = days.filter((day) => !isClosed(day.date, holidayMap))
  const totalSlots = openDays.length * shiftTypes.length
  const emptySlots = openDays.reduce((count, day) => count + shiftTypes.filter((type) => (
    !grouped.get(day.date)?.some((shift) => shift.shiftType === type.value)
  )).length, 0)
  const defaultDate = openDays.find((day) => day.date >= today)?.date ?? openDays[0]?.date ?? weekOf

  function navigateWeek(date) {
    setWeekOf(date)
    setNotice('')
  }

  function saved(message, { date, refreshHolidays }) {
    if (date) setWeekOf(mondayOf(date))
    shifts.reload()
    if (refreshHolidays) holidays.reload()
    setDialog(null)
    setNotice(message)
  }

  return (
    <div className="vet-roster">
      <PageHeading page="vet-shifts" action={
        <div className="mgr-list-tools">
          <button type="button" className="mgr-secondary-button" disabled={!ready}
            onClick={() => setDialog({ type: 'generate' })}>Tạo lịch tuần</button>
          <button type="button" className="mgr-primary-button" disabled={!ready}
            onClick={() => setDialog({ type: 'shift', date: defaultDate, shiftType: 'MORNING' })}>
            <VetIcon name="plus" /> Thêm ca trực
          </button>
        </div>
      } />
      {notice && <p className="vet-roster-notice" role="status">{notice}</p>}
      <section className="vet-roster-calendar" aria-labelledby="vet-roster-week">
        <header className="vet-roster-weekbar">
          <div aria-live="polite">
            <h2 id="vet-roster-week">{formatDate(weekOf)} – {formatDate(addDays(weekOf, 6), true)}</h2>
            {ready && <div className="vet-roster-summary">
              <span>{shifts.data.length} lượt trực</span>
              <Status tone={emptySlots ? 'amber' : 'green'}>{emptySlots} ca trống</Status>
            </div>}
          </div>
          <nav className="vet-roster-navigation" aria-label="Điều hướng lịch tuần">
            <button type="button" className="mgr-secondary-button" aria-label="Tuần trước" disabled={weekOf <= firstWeek}
              onClick={() => navigateWeek(addDays(weekOf, -7))}><VetIcon name="chevronLeft" /></button>
            <button type="button" className="mgr-secondary-button" onClick={() => navigateWeek(todayWeek)}>Tuần này</button>
            <button type="button" className="mgr-secondary-button" aria-label="Tuần sau" disabled={weekOf >= lastFullWeek}
              onClick={() => navigateWeek(addDays(weekOf, 7))}><VetIcon name="chevronRight" /></button>
            <input type="date" aria-label="Chọn ngày trong tuần" value={weekOf} min={firstWeek} max={lastDate}
              onChange={(event) => { if (event.target.value && event.target.validity.valid) navigateWeek(mondayOf(event.target.value)) }} />
          </nav>
        </header>
        {ready && openDays.length > 0 && <div className="vet-roster-coverage">
          <span>Đã xếp {totalSlots - emptySlots}/{totalSlots} ca</span>
          <progress aria-label="Số ca đã có bác sĩ" value={totalSlots - emptySlots} max={totalSlots} />
        </div>}
        <QueryFeedback query={shifts} loadingLabel="Đang tải lịch trực…" />
        <QueryFeedback query={holidays} loadingLabel="Đang tải ngày nghỉ…" />
        {shifts.data && holidays.data && (
          <div className="vet-roster-days">
            {days.map(({ name, date }) => <ShiftDay key={date} date={date} weekday={name} today={today}
              holiday={holidayMap.get(date)} shifts={grouped.get(date) ?? []} ready={ready} onOpen={setDialog} />)}
          </div>
        )}
      </section>
      {dialog && <ScheduleDialog key={dialog.type} dialog={dialog} token={token} weekOf={weekOf} holidays={holidayMap}
        onOpen={setDialog} onClose={() => setDialog(null)} onSaved={saved} />}
    </div>
  )
}
