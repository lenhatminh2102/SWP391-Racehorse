import { useEffect, useRef, useState } from 'react'
import { cancelPreventiveCare, completePreventiveCare, createPreventiveCare, getCareMonitoring, getCareTemplate, listPreventiveCare, updatePreventiveCare } from '../../../../api/medicalCareService.js'
import { horseHealthStatuses } from '../../../../api/horseService.js'
import { listAllClubTrainingHorses } from '../../../../api/trainingService.js'
import { VetDialog, VetIcon } from '../../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import { readMedicalId } from '../../../routes/workspaceRoutes.js'
import { getOwnerToday } from '../../horse-owner/horseDates.js'
import { MedicalError, QueryNotice } from '../../../features/medical/MedicalFeedback.jsx'
import { daysLabel, doseLabel, fixedInterval, schedulePayload } from './careRules.js'
import CareTemplate from './CareTemplate.jsx'
import './CareSchedule.css'

const types = { VACCINATION: 'Tiêm phòng', DEWORMING: 'Tẩy giun', FARRIER: 'Kiểm tra móng' }
const statuses = { SCHEDULED: 'Đã lên lịch', COMPLETED: 'Đã thực hiện', CANCELED: 'Đã hủy' }

function formatDay(value) {
  return value?.slice(0, 10).split('-').reverse().join('/')
}

function CareDialog({ action, item, horses, horseId, token, onClose, onSaved }) {
  const [error, setError] = useState(null)
  const [uncertain, setUncertain] = useState(false)
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const editing = action === 'edit'
  const creating = action === 'create'
  const scheduled = creating || editing
  const today = getOwnerToday()
  const title = { create: 'Thêm lịch chăm sóc', edit: 'Sửa lịch chăm sóc', complete: 'Xác nhận đã thực hiện', cancel: 'Hủy lịch chăm sóc' }[action]

  function close() {
    if (!submitting.current) onClose(uncertain)
  }

  async function save(event) {
    event.preventDefault()
    if (submitting.current || uncertain) return
    const form = new FormData(event.currentTarget)
    submitting.current = true
    setPending(true)
    setError(null)
    try {
      const options = { token, id: item?.id }
      const schedule = scheduled ? schedulePayload(form, item) : null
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
      onSaved(message, saved)
    } catch (err) {
      setError(err)
      if (!err.status || err.status >= 500 || [404, 409].includes(err.status)) setUncertain(true)
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <VetDialog title={title} onClose={close}>
      <form onSubmit={save}>
        {item && <p>{[item.vaccineName || types[item.type], doseLabel(item), item.horseName, formatDay(item.dueDate)].filter(Boolean).join(' · ')}</p>}
        <fieldset className="vet-live-care-form" disabled={pending || uncertain}>
          {creating && <>
            <label className="vet-field">Ngựa<select name="horseId" required defaultValue={horseId}>
              <option value="">Chọn ngựa</option>
              {horses.map((horse) => <option key={horse.id} value={horse.id}>{horse.name} · {horse.code}</option>)}
            </select></label>
            <label className="vet-field">Loại chăm sóc<select name="type" required defaultValue="">
              <option value="">Chọn loại chăm sóc</option>
              {Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
          </>}
          {scheduled && <>
            <label className="vet-field">Ngày thực hiện<input type="date" name="dueDate" min={today} required disabled={item?.dailyHoof}
              defaultValue={item?.dailyHoof || item?.dueDate >= today ? item.dueDate : today} /></label>
            {fixedInterval(item) ? <p>{item.dailyHoof ? 'Ngày kiểm tra móng hằng ngày là cố định.' : 'Giữ chu kỳ chuẩn của câu lạc bộ.'}</p> : <label className="vet-field">Lặp sau bao nhiêu ngày
              <input type="number" name="repeatEveryDays" min="1" max="3650" step="1" defaultValue={item?.repeatEveryDays ?? ''} placeholder="Để trống nếu làm một lần" />
            </label>}
            <label className="vet-field">Ghi chú<textarea name="note" maxLength={500} rows={3} defaultValue={item?.note ?? ''} /></label>
          </>}
          {action === 'complete' && (item.nextIntervalDays || item.repeatEveryDays) && <p>Chu kỳ kế tiếp tính từ ngày thực hiện · {item.nextIntervalDays || item.repeatEveryDays} ngày.</p>}
          {action === 'cancel' && <p className="vet-care-warning">{item.dailyHoof
            ? 'Lịch kiểm tra móng ngày mai vẫn được tạo.'
            : 'Hủy lịch sẽ dừng chuỗi chăm sóc này. Hệ thống sẽ không tạo kỳ kế tiếp.'}</p>}
        </fieldset>
        <MedicalError error={error} />
        {uncertain && <p role="alert">Quay lại để tải lại lịch và kiểm tra kết quả trước khi thử tiếp.</p>}
        <div className="vet-actions">
          <button type="button" className="vet-button" onClick={close} disabled={pending}>Quay lại</button>
          <button type="submit" className={`vet-button ${action === 'cancel' ? 'vet-danger-button' : 'vet-primary'}`} disabled={pending || uncertain}>
            {pending ? 'Đang lưu…' : scheduled ? 'Lưu lịch' : action === 'complete' ? 'Xác nhận hoàn thành' : 'Xác nhận hủy'}
          </button>
        </div>
      </form>
    </VetDialog>
  )
}

function CareBoard({ query, areaId, horseId, onArea, onHorse }) {
  const areas = query.data?.areas ?? []
  const area = areas.find((item) => String(item.areaId) === areaId) ?? areas[0]
  return <section className="vet-panel">
    <header className="vet-panel-header">
      <h2>Chăm sóc theo khu chuồng</h2>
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

export default function CareSchedule({ token }) {
  const noticeId = readMedicalId(new URLSearchParams(window.location.search).get('careId'))
  const [areaId, setAreaId] = useState('')
  const [horseFilter, setHorseFilter] = useState('')
  const [status, setStatus] = useState(noticeId ? '' : 'SCHEDULED')
  const [type, setType] = useState('')
  const [date, setDate] = useState('')
  const [operation, setOperation] = useState(null)
  const [message, setMessage] = useState('')
  const [highlight, setHighlight] = useState(noticeId)
  const template = useApiQuery(getCareTemplate, token)
  const board = useApiQuery(getCareMonitoring, token, { keepPreviousData: true })
  const query = useApiQuery(loadSchedules, token, { id: horseFilter, search: status, keepPreviousData: true })
  const roster = useApiQuery(listAllClubTrainingHorses, token)
  const byHorse = new Map(roster.data?.map((horse) => [horse.id, horse]))
  for (const area of board.data?.areas ?? []) {
    for (const horse of area.horses) {
      byHorse.set(horse.horseId, { id: horse.horseId, name: horse.horseName, code: horse.horseCode })
    }
  }
  const horses = [...byHorse.values()]
  const all = query.data ?? []
  const records = all.filter((item) => (!type || item.type === type) && (!date || item.dueDate === date))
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
      <DashboardHeading title="Chăm sóc dự phòng" description="Chọn khu chuồng và ngựa để xem lịch tiêm phòng, tẩy giun và kiểm tra móng.">
        <button className="vet-button vet-primary" type="button" onClick={() => start('create')} disabled={!horses.length}>
          <VetIcon name="plus" />Thêm lịch chăm sóc
        </button>
        <button className="vet-button" type="button" disabled={!template.data} onClick={() => start('template')}>
          <VetIcon name="vaccine" />Cấu hình mẫu chung
        </button>
      </DashboardHeading>
      <QueryNotice query={template} />
      {template.data?.configured === false && <p className="vet-care-warning">Chưa cấu hình mẫu chung. Hãy lưu mẫu trước khi nhận ngựa để tự động lên lịch tiêm và tẩy giun.</p>}
      {roster.error && <QueryNotice query={roster} />}
      <CareBoard query={board} areaId={areaId} horseId={horseFilter}
        onArea={(id) => { setAreaId(id); selectHorse('') }}
        onHorse={(id) => { selectHorse(id); detail.current?.scrollIntoView({ block: 'start' }) }} />
      <section className="vet-panel" aria-labelledby="live-care-title" ref={detail}>
        <header className="vet-panel-header"><h2 id="live-care-title">Lịch chăm sóc{horseFilter && ' · ' + (horses.find((horse) => String(horse.id) === horseFilter)?.name ?? '#' + horseFilter)}</h2></header>
        <div className="vet-live-care-body">
          {message && <p className="vet-message" role="status">{message}</p>}
          <div className="vet-live-care-filters">
            <label className="vet-field">Ngựa<select value={horseFilter} onChange={(event) => selectHorse(event.target.value)}>
              <option value="">Tất cả các khu</option>
              {horses.map((horse) => <option key={horse.id} value={horse.id}>{horse.name} · {horse.code}</option>)}
            </select></label>
            <label className="vet-field">Loại chăm sóc<select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="">Tất cả</option>{Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label className="vet-field">Trạng thái<select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Tất cả</option>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label className="vet-field">Ngày xem lịch<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
            {date && <button className="vet-button" type="button" onClick={() => setDate('')}>Bỏ lọc ngày</button>}
          </div>
          {query.loading && <p role="status">Đang tải lịch chăm sóc…</p>}
          {query.error && <div className="vet-actions">
            <p className="vet-message vet-error" role="alert">{query.error.message}</p>
            <button className="vet-button" type="button" onClick={query.reload}>Thử lại</button>
          </div>}
          {query.data && noticeId && highlight === noticeId && !all.some((item) => String(item.id) === noticeId) && <p>Không tìm thấy lịch trong thông báo.</p>}
          {query.data && records.length === 0 && <p>Không có lịch chăm sóc phù hợp.</p>}
          {Object.entries(statuses).map(([value, label]) => {
            const group = records.filter((record) => record.status === value)
            if (!group.length) return null
            return <section key={value}>
              <h3>{label}</h3>
              <ul className="vet-live-care-list">{group.map((item) => {
                const scheduled = item.status === 'SCHEDULED'
                const overdue = item.overdue === true
                return <li key={item.id} className="vet-live-care-item" data-selected={String(item.id) === highlight}>
                  <div className="vet-live-care-info">
                    <div><strong>{[item.dailyHoof ? 'Kiểm tra móng hằng ngày' : item.vaccineName || types[item.type] || item.type, doseLabel(item), item.horseName].filter(Boolean).join(' · ')}</strong>
                      <p>Ngày hẹn {formatDay(item.dueDate)}{item.standardInterval ? ' · Chu kỳ chuẩn' : item.repeatEveryDays ? ` · Lặp mỗi ${item.repeatEveryDays} ngày` : ''}</p>
                      {item.dueDate && item.nominalDueDate && item.dueDate !== item.nominalDueDate && <p>Đã lùi từ Chủ nhật về thứ Bảy · Ngày gốc {formatDay(item.nominalDueDate)}</p>}
                      {String(item.id) === highlight && <strong>{highlight === noticeId ? 'Từ thông báo' : 'Lịch mới'}</strong>}
                      {item.note && <p className="vet-live-care-note">{item.note}</p>}
                      {item.completedAt && <p>Đã thực hiện ngày {formatDay(item.completedAt)}</p>}
                    </div>
                    <span className="vet-badge" data-tone={overdue ? 'injured' : item.status === 'COMPLETED' ? 'ready' : 'neutral'}>{overdue ? 'Quá hạn' : statuses[item.status] || item.status}</span>
                  </div>
                  {scheduled && <div className="vet-actions">
                    {!(item.dailyHoof && overdue) && <button className="vet-button" type="button" onClick={() => start('edit', item)} disabled={query.loading}>Sửa lịch</button>}
                    <button className="vet-button vet-primary" type="button" onClick={() => start('complete', item)} disabled={query.loading}>Đã thực hiện</button>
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
      }} /> : operation && <CareDialog action={operation.action} item={operation.item} horses={horses} horseId={horseFilter} token={token} onClose={close} onSaved={saved} />}
    </div>
  )
}
