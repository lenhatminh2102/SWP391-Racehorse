import { useState } from 'react'
import { careTypes, formatVetDate, getCareStatus, getVetHorses, getVetStableOptions, healthStatuses, isTrainingLocked, removeVetHorse, setVetHorse } from '../../../../demo/vetData.js'
import { VetDeleteDialog, VetDialog, VetIcon, VetPagination } from '../../../components/ui/VetControls.jsx'
import { paginateVet } from '../../../utils/vetPagination.js'
import './HerdHealth.css'

const workStatuses = {
  overdue: { label: 'Quá hạn', tone: 'injured' },
  today: { label: 'Hôm nay', tone: 'watch' },
  upcoming: { label: 'Sắp tới' },
}

function UpcomingWork({ care, exams, horses, today }) {
  const [requestedPage, setRequestedPage] = useState(1)
  const horsesById = new Map(horses.map((horse) => [horse.id, horse]))
  const latestExams = new Map()
  for (const exam of exams) {
    const latest = latestExams.get(exam.horseId)
    if (!latest || exam.date > latest.date) latestExams.set(exam.horseId, exam)
  }

  const careWork = care
    .filter((task) => !task.completedOn && horsesById.has(task.horseId))
    .map((task) => ({
      key: `care-${task.id}`,
      horse: horsesById.get(task.horseId),
      label: careTypes[task.type],
      icon: task.type,
      dueDate: task.dueDate,
      href: `/medical/care?${new URLSearchParams({ day: task.dueDate, type: task.type, q: task.horseId })}`,
    }))
  const followUps = [...latestExams.values()]
    .filter((exam) => exam.followUpDate && horsesById.has(exam.horseId))
    .map((exam) => ({
      key: `exam-${exam.id}`,
      horse: horsesById.get(exam.horseId),
      label: 'Tái khám',
      icon: 'clipboard',
      dueDate: exam.followUpDate,
      href: `/medical/health?horse=${encodeURIComponent(exam.horseId)}`,
    }))
  const pending = [...careWork, ...followUps].sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const { items, page, totalPages } = paginateVet(pending, requestedPage)

  return (
    <section className="vet-panel vet-herd-work" aria-labelledby="vet-work-title">
      <div className="vet-panel-header">
        <h2 id="vet-work-title">Công việc cần làm gần nhất</h2>
      </div>
      {items.length ? (
        <>
          <ul className="vet-herd-work-list">
            {items.map((item) => {
              const status = workStatuses[getCareStatus(item, today)]
              return (
                <li key={item.key}>
                  <a className="vet-herd-work-link" href={item.href}>
                    <span className="vet-herd-work-kind"><VetIcon name={item.icon} /><strong>{item.label}</strong></span>
                    <span className="vet-herd-work-horse">{item.horse.name}</span>
                    <span className="vet-herd-work-due">
                      <time dateTime={item.dueDate}>{formatVetDate(item.dueDate)}</time>
                      <span className="vet-badge" data-tone={status.tone}>{status.label}</span>
                    </span>
                    <VetIcon name="chevronRight" />
                  </a>
                </li>
              )
            })}
          </ul>
          <VetPagination page={page} totalPages={totalPages} onPage={setRequestedPage} label="Phân trang công việc cần làm" />
        </>
      ) : <p className="vet-empty">Chưa có lịch chăm sóc hoặc hẹn tái khám cần thực hiện.</p>}
    </section>
  )
}

function HorseEditor({ horse, stables, onClose, onSave }) {
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const name = String(fields.get('name') || '').trim()
    const stable = String(fields.get('stable') || '').trim()
    const stall = String(fields.get('stall') || '').trim()
    const status = fields.get('status')
    if (!name || !stables.includes(stable) || !Object.hasOwn(healthStatuses, status)) {
      setError('Nhập tên, chọn khu chuồng hiện có và trạng thái sức khỏe.')
      return
    }

    const result = onSave({ id: horse.id, name, stable, stall, status })
    if (result) setError(result)
  }

  return (
    <VetDialog title="Chỉnh sửa ngựa" onClose={onClose}>
      <form onSubmit={submit}>
        <label className="vet-field">Tên ngựa<input name="name" defaultValue={horse.name} required maxLength={80} /></label>
        <label className="vet-field">Khu chuồng
          <select name="stable" defaultValue={stables.includes(horse.stable) ? horse.stable : ''} required>
            <option value="" disabled>Chọn khu chuồng</option>
            {stables.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="vet-field">Ô chuồng<input name="stall" defaultValue={horse.stall} maxLength={24} /></label>
        <label className="vet-field">Trạng thái sức khỏe
          <select name="status" defaultValue={horse.status || 'ready'}>
            {Object.entries(healthStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {error && <p className="vet-message vet-error" role="alert">{error}</p>}
        <div className="vet-actions">
          <button className="vet-button" type="button" onClick={onClose}>Hủy</button>
          <button className="vet-button vet-primary" type="submit">Lưu ngựa</button>
        </div>
      </form>
    </VetDialog>
  )
}

export default function HerdHealth({ data, horses, today, update }) {
  const [status, setStatus] = useState('')
  const [stable, setStable] = useState('')
  const [editor, setEditor] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [message, setMessage] = useState(null)
  const overdueCount = data.care.filter((task) => getCareStatus(task, today) === 'overdue').length
  const stables = [...new Set(horses.map((horse) => horse.stable))]
  const stableFilter = stables.includes(stable) ? stable : ''
  const visibleStables = (stableFilter ? [stableFilter] : stables).map((name) => ({
    name,
    horses: horses
      .filter((horse) => horse.stable === name && (!status || horse.status === status))
      .sort((a, b) => a.stall.localeCompare(b.stall) || a.name.localeCompare(b.name, 'vi')),
  })).filter((group) => group.horses.length > 0)

  function saveHorse(horse) {
    let changedHorse
    const saved = update((current) => {
      const next = setVetHorse(current, horse)
      if (next === current) return current
      changedHorse = getVetHorses(next).find((item) => item.id === horse.id)
      return next
    })
    if (!saved) return 'Không lưu được thông tin ngựa. Hãy thử lại.'
    if (!changedHorse) return 'Thông tin ngựa đã thay đổi. Hãy đóng biểu mẫu và thử lại.'

    const nextStable = stableFilter === changedHorse.stable ? stableFilter : ''
    const nextStatus = status === changedHorse.status ? status : ''
    setStable(nextStable)
    setStatus(nextStatus)
    setMessage({ text: `Đã lưu thay đổi cho ${changedHorse.name}.` })
    setEditor(null)
    return ''
  }

  function openDelete(horse) {
    setMessage(null)
    setDeleting(horse)
  }

  function deleteHorse() {
    let blocked = false
    const saved = update((current) => {
      const next = removeVetHorse(current, deleting.id)
      blocked = next === current
      return next
    })
    if (blocked) {
      setMessage({ error: true, text: `Ngựa ${deleting.name} còn dữ liệu liên quan. Xóa lần khám, đơn thuốc, chấn thương, lịch chăm sóc hoặc lệnh khóa trước.` })
      return true
    }
    if (saved) setMessage({ text: `Đã xóa ${deleting.name}.` })
    return saved
  }

  return (
    <>
      <div className="vet-heading">
        <div>
          <h1>Tổng quan sức khỏe đàn ngựa</h1>
          <p>Theo dõi sức khỏe từng ngựa theo khu chuồng và mở hồ sơ để cập nhật.</p>
        </div>
        <div className="vet-actions">
          <a className="vet-button" href={overdueCount > 0 ? '/medical/care?status=overdue&scope=all' : '/medical/care'}><VetIcon name="calendar" /> {overdueCount > 0 ? `${overdueCount} lịch quá hạn` : 'Lịch chăm sóc'}</a>
        </div>
      </div>

      <UpcomingWork care={data.care} exams={data.exams} horses={horses} today={today} />

      <div className="vet-herd-status" role="group" aria-label="Lọc theo trạng thái sức khỏe">
        <button type="button" className="vet-button" aria-pressed={!status} onClick={() => setStatus('')}>
          Tất cả <strong>{horses.length}</strong>
        </button>
        {Object.entries(healthStatuses).map(([key, label]) => (
          <button key={key} type="button" className="vet-button" aria-pressed={status === key} onClick={() => setStatus(status === key ? '' : key)}>
            <span className="vet-badge" data-tone={key}>{label}</span>
            <strong>{horses.filter((horse) => horse.status === key).length}</strong>
          </button>
        ))}
      </div>

      {message && <p className={`vet-message${message.error ? ' vet-error' : ''}`} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
      <section className="vet-panel" aria-labelledby="vet-stable-title">
        <div className="vet-panel-header">
          <h2 id="vet-stable-title">Sơ đồ khu chuồng</h2>
          <div className="vet-actions">
            <select aria-label="Khu chuồng" value={stableFilter} onChange={(event) => setStable(event.target.value)}>
              <option value="">Mọi khu chuồng</option>
              {stables.map((name) => <option key={name}>{name}</option>)}
            </select>
          </div>
        </div>
        <div className="vet-herd-barns">
          {visibleStables.length === 0 && <p className="vet-empty">Không có ngựa khớp bộ lọc.</p>}
          {visibleStables.map((group) => (
            <section className="vet-herd-barn" key={group.name}>
              <h3>{group.name} <small>{group.horses.length} ngựa</small></h3>
              <div className="vet-herd-stalls">
                {group.horses.map((horse) => {
                  const locked = isTrainingLocked(horse.id, data)
                  return (
                    <article className="vet-herd-stall" data-tone={horse.status} key={horse.id}>
                      <a className="vet-herd-stall-link" href={`/medical/horses/${encodeURIComponent(horse.id)}`}>
                        <span className="vet-herd-stall-id">{horse.stall ? `Ô ${horse.stall}` : 'Chưa có ô chuồng'} / {horse.id}</span>
                        <strong>{horse.name}</strong>
                      </a>
                      <span className="vet-herd-stall-meta">
                        <span className="vet-badge" data-tone={horse.status}>{healthStatuses[horse.status]}</span>
                        {locked && <span className="vet-herd-lock"><VetIcon name="lock" /> Đang khóa</span>}
                      </span>
                      <div className="vet-actions vet-herd-stall-actions">
                        <button className="vet-button" type="button" aria-label={`Sửa ${horse.name}`} onClick={() => { setMessage(null); setEditor(horse) }}>Sửa</button>
                        <button className="vet-button" type="button" aria-label={`Xóa ${horse.name}`} onClick={() => openDelete(horse)}>Xóa</button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      </section>
      {editor && <HorseEditor horse={editor} stables={getVetStableOptions(horses)} onClose={() => setEditor(null)} onSave={saveHorse} />}
      {deleting && (
        <VetDeleteDialog
          title="Xóa ngựa"
          description={`Xóa ${deleting.name} khỏi danh sách ngựa trong khu bác sĩ thú y?`}
          onClose={() => setDeleting(null)}
          onConfirm={deleteHorse}
        />
      )}
    </>
  )
}
