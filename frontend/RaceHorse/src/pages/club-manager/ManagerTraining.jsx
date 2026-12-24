import { useState } from 'react'
import { assignHorseStaff } from '../../../client-api/horseService.js'
import { listStaffWorkload } from '../../../client-api/managerService.js'
import { listAllClubTrainingHorses } from '../../../client-api/trainingService.js'
import { sameTrainingId } from '../../features/training/trainingRules.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { Initials, QueryFeedback, Status } from './ManagerPanels.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import './ManagerTraining.css'

function AssignTrainer({ token, horse, trainers, onBack, onSaved }) {
  const [trainerId, setTrainerId] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const available = trainers.filter((trainer) => !sameTrainingId(trainer.id, horse.trainerId))

  async function submit(event) {
    event.preventDefault()
    const trainer = available.find((item) => sameTrainingId(item.id, trainerId))
    if (!trainer || pending) return
    setPending(true)
    setError('')
    try {
      await assignHorseStaff({ id: horse.id, token, body: { trainerId: trainer.id } })
      onSaved(trainer)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="training-panel manager-training-assignment">
      <div className="mgr-horse-summary">
        <span className="mgr-horse-thumb"><VetIcon name="horse" /></span>
        <div><h2>Phân công HLV cho {horse.name}</h2><small>{horse.code}</small></div>
      </div>
      {available.length === 0 && <p className="training-placeholder">Hiện chưa có HLV khác đang hoạt động để phân công.</p>}
      <form onSubmit={submit}>
        <label className="training-field">HLV phụ trách
          <select autoFocus required value={trainerId} onChange={(event) => setTrainerId(event.target.value)} disabled={pending || !available.length}>
            <option value="" disabled>Chọn HLV</option>
            {available.map((trainer) => <option key={trainer.id} value={trainer.id}>{trainer.fullName} ({trainer.horses} ngựa phụ trách)</option>)}
          </select>
        </label>
        {error && <p className="training-error" role="alert">{error}</p>}
        <div className="training-row-actions">
          <button className="training-button" type="button" onClick={onBack} disabled={pending}>Quay lại danh sách</button>
          <button className="training-button training-button-primary" type="submit" disabled={pending || !trainerId}>
            {pending ? 'Đang lưu…' : 'Lưu phân công'}
          </button>
        </div>
      </form>
    </section>
  )
}

export default function ManagerTraining({ token }) {
  const roster = useApiQuery(listAllClubTrainingHorses, token)
  const workload = useApiQuery(listStaffWorkload, token)
  const [trainerFilter, setTrainerFilter] = useState(null)
  const [search, setSearch] = useState('')
  const [selection, setSelection] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const trainers = workload.data?.trainers ?? []
  const trainersById = new Map(trainers.map((trainer) => [String(trainer.id), trainer]))
  const horses = roster.data ?? []
  const activeCounts = new Map()
  for (const horse of horses) {
    if (horse.trainerId == null) continue
    const id = String(horse.trainerId)
    activeCounts.set(id, (activeCounts.get(id) ?? 0) + 1)
  }
  const term = search.trim().toLocaleLowerCase('vi')
  const visible = horses.filter((horse) => {
    if (trainerFilter === 'unassigned' && horse.trainerId != null) return false
    if (trainerFilter != null && trainerFilter !== 'unassigned' && !sameTrainingId(horse.trainerId, trainerFilter)) return false
    return !term || [horse.name, horse.code].some((value) => value?.toLocaleLowerCase('vi').includes(term))
  })

  function emptyRosterLabel() {
    if (term) return 'Không tìm thấy ngựa phù hợp.'
    if (trainerFilter === 'unassigned') return 'Không có ngựa chờ phân công.'
    if (trainerFilter == null) return 'Chưa có ngựa đã vào câu lạc bộ.'
    return 'HLV này chưa phụ trách ngựa nào trong câu lạc bộ.'
  }

  function select(horse) {
    setFeedback(null)
    setSelection(horse)
  }

  function assigned(trainer) {
    setFeedback(`Đã giao ${selection.name} cho HLV ${trainer.fullName}.`)
    setSearch('')
    setTrainerFilter(trainer.id)
    setSelection(null)
    roster.reload()
    workload.reload()
  }

  const closeForm = () => setSelection(null)

  return (
    <div className="manager-assignment">
      {feedback && <p className="training-notice" role="status">{feedback}</p>}
      {selection && <AssignTrainer token={token} horse={selection} trainers={trainers} onBack={closeForm} onSaved={assigned} />}
      {!selection && <div className="manager-training-columns">
        <section className="training-panel">
          <h2>HLV phụ trách</h2>
          <QueryFeedback query={workload} loadingLabel="Đang tải danh sách HLV…" />
          {workload.data && !trainers.length && <p className="training-placeholder">Chưa có HLV đang hoạt động.</p>}
          {trainers.length > 0 && <div className="manager-training-filters" aria-label="Lọc ngựa theo HLV" role="group">
            <button type="button" className="training-button" aria-pressed={trainerFilter == null} onClick={() => setTrainerFilter(null)}>
              Tất cả ngựa {roster.data && <strong>{horses.length}</strong>}
            </button>
            <button type="button" className="training-button" aria-pressed={trainerFilter === 'unassigned'} onClick={() => setTrainerFilter('unassigned')}>
              Chưa phân công {roster.data && <strong>{horses.filter((horse) => horse.trainerId == null).length}</strong>}
            </button>
            {trainers.map((trainer) => (
              <button key={trainer.id} className="training-button" type="button" aria-pressed={sameTrainingId(trainer.id, trainerFilter)} onClick={() => setTrainerFilter(trainer.id)}>
                <Initials name={trainer.fullName} />
                <span className="mgr-trainer-detail">
                  <strong>{trainer.fullName}</strong>
                  {roster.data && <small>{activeCounts.get(String(trainer.id)) ?? 0} ngựa trong CLB</small>}
                  <small>{trainer.activePlans}/{trainer.limit} giáo án đang chạy</small>
                </span>
              </button>
            ))}
          </div>}
        </section>
        <section className="training-panel">
          <div className="training-panel-heading">
            <h2>Ngựa trong câu lạc bộ</h2>
            {roster.data && <span className="training-placeholder">{visible.length} ngựa</span>}
          </div>
          <label className="training-field">
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
              aria-label="Tìm tên hoặc mã ngựa" placeholder="Tìm tên hoặc mã ngựa" />
          </label>
          <QueryFeedback query={roster} loadingLabel="Đang tải danh sách ngựa…" />
          {roster.data && !visible.length && <p className="training-placeholder">{emptyRosterLabel()}</p>}
          <ul className="training-list">
            {visible.map((horse) => {
              const trainer = trainersById.get(String(horse.trainerId))
              const assignLabel = horse.trainerId == null ? 'Giao HLV' : 'Đổi HLV'
              return (
                <li key={horse.id}>
                  <div className="mgr-horse-summary">
                    <span className="mgr-horse-thumb"><VetIcon name="horse" /></span>
                    <div><strong>{horse.name}</strong><small>{horse.code}</small></div>
                  </div>
                  {workload.data && (trainer
                    ? <span>{trainer.fullName}</span>
                    : <Status tone="amber">{horse.trainerId == null ? 'Chưa phân công' : 'HLV ngừng hoạt động'}</Status>)}
                  <div className="training-row-actions">
                    {trainers.some((item) => !sameTrainingId(item.id, horse.trainerId)) &&
                      <button className="training-button" type="button" onClick={() => select(horse)} aria-label={`${assignLabel} cho ${horse.name}`}>{assignLabel}</button>}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      </div>}
    </div>
  )
}
