import { useEffect, useRef, useState } from 'react'
import { cancelPreventiveCare, completePreventiveCare, createPreventiveCare, getCareMonitoring, getCareTemplate, listPreventiveCare, updatePreventiveCare } from '../../../../client-api/medicalCareService.js'
import { horseHealthStatuses } from '../../../../client-api/horseService.js'
import { listAllClubTrainingHorses } from '../../../../client-api/trainingService.js'
import { VetDialog, VetIcon } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { readMedicalId } from '../../../routes/workspaceRoutes.js'
import { getOwnerToday } from '../../horse-owner/horseDates.js'
import { MedicalError, QueryNotice } from '../../../features/medical/MedicalFeedback.jsx'
import { assignedCare, careAreas, daysLabel, doseLabel, fixedInterval, nextVaccinationDate, pendingCare, schedulePayload } from './careRules.js'
import CareTemplate from './CareTemplate.jsx'
import './CareSchedule.css'

const extendedCare = import.meta.env.VITE_PREVENTIVE_CARE_EXTENSIONS === 'true'
const types = { VACCINATION: 'Tiêm phòng', DEWORMING: 'Tẩy giun', FARRIER: 'Kiểm tra móng' }
const statuses = { SCHEDULED: 'Đã lên lịch', COMPLETED: 'Đã thực hiện', CANCELED: 'Đã hủy' }
const careIcons = { VACCINATION: 'vaccine', DEWORMING: 'deworm', FARRIER: 'farrier' }

function formatDay(value) {
  return value?.slice(0, 10).split('-').reverse().join('/')
}

function CareDialog({ action, item, horses, horseId, token, onClose, onSaved, onOpen, onConflict }) {
  const [error, setError] = useState(null)
  const [uncertain, setUncertain] = useState(false)
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const editing = action === 'edit'
  const creating = action === 'create'
  const [selectedHorse, setSelectedHorse] = useState(horseId)
  const [selectedType, setSelectedType] = useState('')
  const pendingSchedules = useApiQuery(loadSchedules, token, {
    enabled: creating && !!selectedHorse, id: selectedHorse, search: 'SCHEDULED',
  })
  const conflict = creating && error?.status === 409 && error.code === 'PREVENTIVE_CARE_ALREADY_SCHEDULED'
  const existing = pendingCare(conflict && error.details ? [error.details] : pendingSchedules.data, selectedHorse, selectedType)
  const blocked = creating && selectedType !== 'FARRIER'
    && Boolean(pendingSchedules.loading || pendingSchedules.error || existing || conflict)
  const scheduled = creating || editing
  const today = getOwnerToday()
  const vaccine = item?.type === 'VACCINATION'
  const title = vaccine
    ? { create: 'Thêm lịch tiêm', edit: 'Sửa lịch tiêm', complete: 'Xác nhận đã tiêm', cancel: 'Hủy lịch tiêm' }[action]
    : { create: 'Thêm lịch chăm sóc', edit: 'Sửa lịch chăm sóc', complete: 'Xác nhận đã thực hiện', cancel: 'Hủy lịch chăm sóc' }[action]

  function close() {
    if (!submitting.current) onClose(uncertain)
  }

  async function save(event) {
    event.preventDefault()
    if (submitting.current || uncertain || blocked) return
    const form = new FormData(event.currentTarget)
    submitting.current = true
    setPending(true)
    setError(null)
    try {
      const options = { token, id: item?.id }
      const schedule = scheduled ? schedulePayload(form, item) : null
      if (scheduled && (vaccine || form.get('type') === 'VACCINATION') && new Date(schedule.dueDate).getUTCDay() === 0) {
        setError(new Error('Chủ nhật chỉ trực cấp cứu. Hãy chọn ngày tiêm khác.'))
        return
      }
      let saved
      if (creating) {
        saved = await createPreventiveCare({ token, body: { horseId: Number(form.get('horseId')), type: form.get('type'), schedule } })
      } else if (editing) {
        saved = await updatePreventiveCare({ ...options, body: schedule })
      } else if (action === 'complete') {
        if (!item.dueDate || item.dueDate > getOwnerToday()) {
          setError(new Error('Chưa đến ngày thực hiện. Không thể xác nhận hoàn thành trước lịch.'))
          return
        }
        saved = await completePreventiveCare(options)
      } else {
        saved = await cancelPreventiveCare(options)
      }
      const message = action === 'cancel' ? 'Đã hủy lịch chăm sóc.'
        : action === 'complete' ? (saved.nextScheduleId ? 'Đã ghi nhận hoàn thành và tạo lịch tiếp theo.' : 'Đã ghi nhận hoàn thành.')
          : 'Đã lưu lịch chăm sóc.'
      const periods = action === 'complete' && vaccine ? [
        saved.restUntil && 'Nghỉ tập đến hết ' + formatDay(saved.restUntil) + '.',
        saved.monitorUntil && 'Theo dõi đến hết ' + formatDay(saved.monitorUntil) + '.',
      ] : []
      onSaved([message, ...periods].filter(Boolean).join(' '), saved)
    } catch (err) {
      setError(err)
      if (creating && err.status === 409 && err.code === 'PREVENTIVE_CARE_ALREADY_SCHEDULED') {
        pendingSchedules.reload()
        onConflict()
      } else if (!err.status || err.status >= 500 || [404, 409].includes(err.status)) setUncertain(true)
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
        <fieldset className="vet-live-care-form" disabled={pending || uncertain}>
          {creating && <>
            <label className="vet-field">Ngựa<select name="horseId" required value={selectedHorse}
              onChange={event => { setSelectedHorse(event.target.value); setError(null) }}>
              <option value="">Chọn ngựa</option>
              {horses.map((horse) => <option key={horse.id} value={horse.id}>{horse.name} · {horse.code}</option>)}
            </select></label>
            <label className="vet-field">Loại chăm sóc<select name="type" required value={selectedType}
              onChange={event => { setSelectedType(event.target.value); setError(null) }}>
              <option value="">Chọn loại chăm sóc</option>
              {Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
          </>}
          {creating && selectedType !== 'FARRIER' && <QueryNotice query={pendingSchedules} />}
          {existing && <div className="vet-message vet-warning">
            <p role="status">{existing.horseName} đã có lịch {types[existing.type].toLowerCase()} ngày {formatDay(existing.dueDate)}
              {existing.dueDate < today ? ' · Quá hạn' : ' · Đang chờ'}</p>
            {showCareNote(existing.note) && <p>{existing.note}</p>}
            <div className="vet-actions">
              <button type="button" className="vet-button" onClick={() => onOpen('edit', existing)}>Sửa lịch</button>
              <button type="button" className="vet-button vet-delete-button" onClick={() => onOpen('cancel', existing)}>Hủy lịch</button>
            </div>
          </div>}
          {scheduled && !existing && <>
            <label className="vet-field">{vaccine ? 'Ngày tiêm dự kiến' : 'Ngày thực hiện'}<input type="date" name="dueDate" min={today} required disabled={item?.dailyHoof}
              defaultValue={item?.dailyHoof || item?.dueDate >= today ? item.dueDate : today} /></label>
            {fixedInterval(item) ? <p>Giữ chu kỳ chuẩn của câu lạc bộ.</p> : <label className="vet-field">Chu kỳ lặp (ngày)
              <input type="number" name="repeatEveryDays" min="1" max="3650" step="1" defaultValue={item?.repeatEveryDays ?? ''} placeholder="Để trống nếu làm một lần" />
            </label>}
            <label className="vet-field">Ghi chú<textarea name="note" maxLength={500} rows={3} defaultValue={item?.note ?? ''} /></label>
          </>}
          {action === 'complete' && item.dueDate < today && <p className="vet-message">
            Ghi bổ sung cho lịch ngày {formatDay(item.dueDate)}. Hệ thống ghi nhận hoàn thành vào hôm nay, {formatDay(today)}.
          </p>}
          {action === 'complete' && vaccine && <p className="vet-message">
            Ngày tiêm thực tế là hôm nay, {formatDay(today)}.
            {item.repeatEveryDays && !item.standardInterval && <> Mũi tiếp theo dự kiến ngày {formatDay(nextVaccinationDate(today, item.repeatEveryDays))}.</>}
          </p>}
          {action === 'complete' && !vaccine && item.repeatEveryDays && <p className="vet-message">Hệ thống sẽ tạo lần chăm sóc tiếp theo sau {item.repeatEveryDays} ngày.</p>}
        </fieldset>
        <MedicalError error={error} />
        {uncertain && <p role="alert">Quay lại để tải lại lịch và kiểm tra kết quả trước khi thử tiếp.</p>}
        <div className="vet-actions">
          <button type="button" className="vet-button" onClick={close} disabled={pending}>Quay lại</button>
          <button type="submit" className={`vet-button ${action === 'cancel' ? 'vet-danger-button' : 'vet-primary'}`} disabled={pending || uncertain || blocked}>
            {pending ? 'Đang lưu…' : scheduled ? 'Lưu lịch' : action === 'complete' ? (vaccine ? 'Xác nhận đã tiêm' : 'Xác nhận hoàn thành') : 'Xác nhận hủy'}
          </button>
        </div>
      </form>
    </VetDialog>
  )
}

function CareBoard({ areas, query, areaId, horseId, onArea, onHorse, onTemplate }) {
  const area = areas.find((item) => String(item.areaId) === areaId) ?? areas[0]
  return <section className="vet-panel">
    <header className="vet-panel-header">
      <h2>Chăm sóc theo khu chuồng</h2>
      {extendedCare && <button className="vet-button" type="button" disabled={!onTemplate} onClick={onTemplate}><VetIcon name="vaccine" />Cấu hình mẫu chung</button>}
      <button className="vet-button" type="button" disabled={query.loading} onClick={query.reload}>Làm mới</button>
    </header>
    <div className="vet-live-care-body">
      <QueryNotice query={query} empty={!areas.length && 'Chưa có ngựa trong khu nuôi.'} />
      <nav className="vet-actions" aria-label="Khu chuồng">
        {areas.map((item) => <button type="button" key={item.areaId} className={`vet-button${item === area ? ' vet-primary' : ''}`}
          aria-pressed={item === area} onClick={() => onArea(String(item.areaId))}>
          {item.areaName} · {item.horseCount} ngựa
        </button>)}
      </nav>
      {area && <div className="vet-care-board">
        <div className="vet-care-row vet-care-columns" aria-hidden="true">
          <span>Ô chuồng · Ngựa</span><span>Ngày nhập</span><span>Lịch chờ</span><span>Hạn gần nhất</span>
        </div>
        {area.horses.map((horse) => <button key={horse.horseId} type="button" className="vet-care-row"
          aria-pressed={String(horse.horseId) === horseId} onClick={() => onHorse(String(horse.horseId))}>
          <span><strong>{horse.stallCode} · {horse.horseName}</strong>
            <small>{horse.horseCode} · {horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</small>
          </span>
          <span>{formatDay(horse.admittedAt) || 'Chưa rõ ngày nhập'}
            {horse.daysSinceAdmission != null && <small>{horse.daysSinceAdmission} ngày ở chuồng</small>}
          </span>
          <span>{horse.scheduledCount} lịch chờ<small>{horse.overdueCount} quá hạn</small></span>
          <span><span className="vet-badge" data-tone={horse.daysRemaining < 0 ? 'injured' : horse.daysRemaining === 0 ? 'watch' : 'neutral'}>
            {daysLabel(horse.daysRemaining)}
          </span><small>{formatDay(horse.nextDueDate)}</small></span>
        </button>)}
      </div>}
    </div>
  </section>
}

function loadSchedules({ token, signal, id, search }) {
  return listPreventiveCare({ token, signal, horseId: id || undefined, status: search })
}

export default function CareSchedule({ token, vetId }) {
  const noticeId = readMedicalId(new URLSearchParams(window.location.search).get('careId'))
  const [areaId, setAreaId] = useState('')
  const [horseFilter, setHorseFilter] = useState('')
  const [status, setStatus] = useState(noticeId ? '' : 'SCHEDULED')
  const [type, setType] = useState('')
  const [date, setDate] = useState('')
  const [operation, setOperation] = useState(null)
  const [message, setMessage] = useState('')
  const [highlight, setHighlight] = useState(noticeId)
  const template = useApiQuery(getCareTemplate, token, { enabled: extendedCare })
  const board = useApiQuery(getCareMonitoring, token, { enabled: extendedCare, keepPreviousData: true })
  const query = useApiQuery(loadSchedules, token, extendedCare
    ? { id: horseFilter, search: status, keepPreviousData: true }
    : { keepPreviousData: true })
  const roster = useApiQuery(listAllClubTrainingHorses, token)
  const { horses, schedules: all, areas: assignedAreas } = assignedCare(vetId, roster.data, query.data, board.data?.areas)
  const records = all.filter((item) => (!horseFilter || String(item.horseId) === horseFilter) && (!type || item.type === type) && (!status || item.status === status) && (!date || item.dueDate === date))
  const filtering = Boolean(date || horseFilter || type || status)
  const today = getOwnerToday()
  const areas = extendedCare ? assignedAreas : careAreas(horses, all, today)
  const boardSource = extendedCare ? board : query
  const boardQuery = {
    loading: roster.loading || boardSource.loading,
    error: roster.error || boardSource.error,
    reload() { roster.reload(); query.reload(); board.reload() },
  }

  const detail = useRef(null)
  const { reload: reloadBoard } = board
  const { reload: reloadSchedules } = query

  useEffect(() => {
    let day = getOwnerToday()
    function checkDay() {
      const today = getOwnerToday()
      if (day === today) return
      day = today
      reloadBoard()
      reloadSchedules()
    }
    const timer = window.setInterval(checkDay, 30000)
    window.addEventListener('focus', checkDay)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', checkDay)
    }
  }, [reloadBoard, reloadSchedules])

  function selectHorse(id) {
    setHorseFilter(id)
    setStatus('SCHEDULED')
    setDate('')
    setType('')
    setHighlight(null)
    setMessage('')
  }

  function start(action, item) {
    setMessage('')
    setOperation({ action, item })
  }

  function close(reload) {
    setOperation(null)
    if (reload) {
      query.reload()
      board.reload()
      template.reload()
    }
  }

  function saved(summary, item) {
    setOperation(null)
    selectHorse(String(item.horseId))
    if (item.nextScheduleId || operation.action === 'create') setHighlight(String(item.nextScheduleId ?? item.id))
    setMessage(summary)
    board.reload()
    query.reload()
    detail.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="vet-live-care">
      <DashboardHeading title="Chăm sóc dự phòng"
        description="Lịch tiêm phòng, tẩy giun và kiểm tra móng của ngựa bạn phụ trách."
        controls={<button className="vet-button vet-primary" type="button" onClick={() => start('create')} disabled={roster.loading || horses.length === 0}>
          <VetIcon name="plus" />Thêm lịch chăm sóc
        </button>} />
      {roster.error && <div className="vet-actions"><p className="vet-message vet-error" role="alert">{roster.error.message}</p><button className="vet-button" type="button" onClick={roster.reload}>Tải lại danh sách ngựa</button></div>}
      {roster.data && !horses.length && <p className="vet-message vet-warning">Bạn chưa được phân công phụ trách ngựa nào.</p>}
      <QueryNotice query={template} />
      {template.data?.configured === false && <p className="vet-message vet-warning">Chưa cấu hình mẫu chung. Hãy lưu mẫu trước khi nhận ngựa để tự động lên lịch tiêm và tẩy giun.</p>}
      <CareBoard onTemplate={template.data ? () => start('template') : undefined} areas={areas} query={boardQuery} areaId={areaId} horseId={horseFilter}
        onArea={(id) => { setAreaId(id); selectHorse('') }}
        onHorse={(id) => { selectHorse(id); detail.current?.scrollIntoView({ block: 'start' }) }} />
      <section className="vet-panel" aria-labelledby="live-care-title" ref={detail}>
        <header className="vet-panel-header"><h2 id="live-care-title">Lịch chăm sóc</h2>
          <div className="vet-actions">
            {filtering && <button className="vet-button" type="button" onClick={() => { setDate(''); setType(''); setHorseFilter(''); setStatus('') }}>Xóa bộ lọc</button>}
            <button className={date === today ? 'vet-button vet-primary' : 'vet-button'} type="button" aria-pressed={date === today}
              onClick={() => setDate(date === today ? '' : today)}><VetIcon name="calendar" />Hôm nay</button>
          </div>
        </header>
        <div className="vet-live-care-body">
          {message && <p className="vet-message" role="status">{message}</p>}
          <div className="vet-live-care-filters">
            <label className="vet-field">Ngựa<select value={horseFilter} onChange={(event) => selectHorse(event.target.value)}>
              <option value="">Tất cả ngựa phụ trách</option>
              {horses.map((horse) => <option key={horse.id} value={horse.id}>{horse.name} · {horse.code}</option>)}
            </select></label>
            <label className="vet-field">Loại chăm sóc<select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="">Tất cả</option>{Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label className="vet-field">Trạng thái<select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Tất cả</option>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label className="vet-field">Ngày xem lịch<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
          </div>
          <QueryNotice query={query} empty={horses.length > 0 && !records.length && (filtering ? 'Không có lịch phù hợp. Thử xóa bộ lọc.' : 'Chưa có lịch chăm sóc.')} />
          {roster.data && query.data && !query.loading && highlight && !all.some((item) => String(item.id) === highlight) &&
            <p role="status">Chưa tìm thấy lịch #{highlight} trong danh sách hiện tại. <button type="button" className="vet-button" onClick={query.reload}>Tải lại lịch</button></p>}
          {Object.entries(statuses).map(([value, label]) => {
            const group = records.filter((record) => record.status === value)
            if (!group.length) return null
            return <section key={value}>
              <header className="vet-area-header"><h3>{label}</h3><span>{group.length} lịch</span></header>
              <ul className="vet-live-care-list">{group.map((item) => {
                const scheduled = item.status === 'SCHEDULED'
                const overdue = scheduled && item.dueDate < today
                const future = !item.dueDate || item.dueDate > today
                return <li key={item.id} className="vet-live-care-item" data-selected={String(item.id) === highlight}>
                  <div className="vet-live-care-info">
                    <time dateTime={item.dueDate} aria-label={`Ngày hẹn ${formatDay(item.dueDate)}`} className="vet-care-date" data-overdue={overdue}>
                      <strong>{item.dueDate?.slice(8, 10)}</strong>
                      <span>{item.dueDate?.slice(5, 7)}/{item.dueDate?.slice(0, 4)}</span>
                    </time>
                    <div className="vet-care-summary"><strong>{item.horseName}</strong>
                      <p className="tw:flex tw:items-center tw:gap-2"><VetIcon name={careIcons[item.type]} />{types[item.type] || item.type}{item.standardInterval ? ' · Chu kỳ chuẩn' : item.repeatEveryDays ? ` · Lặp mỗi ${item.repeatEveryDays} ngày` : ''}</p>
                      {item.vaccineName && <p>{item.vaccineName} · {doseLabel(item)}</p>}
                      {item.dueDate && item.nominalDueDate && item.dueDate !== item.nominalDueDate && <p>Ngày gốc {formatDay(item.nominalDueDate)} · Đã dời sang {formatDay(item.dueDate)}</p>}
                      {String(item.id) === highlight && <strong>{highlight === noticeId ? 'Từ thông báo' : 'Lịch mới'}</strong>}
                      {showCareNote(item.note) && <p className="vet-live-care-note">{item.note}</p>}
                      {item.completedAt && <p>Đã thực hiện ngày {formatDay(item.completedAt)}</p>}
                    </div>
                    {overdue ? <span className="vet-badge" data-tone="injured">Quá hạn</span>
                      : scheduled && item.dueDate === today && <span className="vet-badge" data-tone="watch">Hôm nay</span>}
                  </div>
                  {scheduled && <div className="vet-actions">
                    <button className="vet-button" type="button" onClick={() => start('edit', item)} disabled={query.loading}>Sửa lịch</button>
                    <button className="vet-button vet-primary" type="button" onClick={() => start('complete', item)} disabled={query.loading || future}>
                      <VetIcon name={future ? 'calendar' : 'check'} />
                      {future ? 'Chưa đến ngày' : overdue ? 'Ghi bổ sung' : item.type === 'VACCINATION' ? 'Đã tiêm' : 'Đã thực hiện'}
                    </button>
                    <button className="vet-button vet-delete-button" type="button" onClick={() => start('cancel', item)} disabled={query.loading}>Hủy lịch</button>
                  </div>}
                </li>
              })}</ul>
            </section>
          })}
        </div>
      </section>
      {operation?.action === 'template' ? <CareTemplate template={template.data} token={token} onClose={close} onSaved={(result) => {
        close(false)
        template.reload()
        setMessage(`Đã lưu mẫu #${result.templateId}. Mẫu mới chỉ áp dụng cho ngựa nhập chuồng sau khi lưu.`)
        detail.current?.scrollIntoView({ block: 'start' })
      }} /> : operation && <CareDialog key={operation.action} action={operation.action} item={operation.item} horses={horses}
        horseId={horseFilter} token={token} onClose={close} onSaved={saved} onOpen={start}
        onConflict={() => { query.reload(); board.reload() }} />}
    </div>
  )
}
function showCareNote(note) {
  return Boolean(note?.trim() && note.trim() !== 'Lịch tiêm phòng minh họa')
}
