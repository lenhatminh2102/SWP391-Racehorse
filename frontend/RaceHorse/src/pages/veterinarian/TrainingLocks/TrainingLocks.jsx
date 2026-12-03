import { isTrainingLocked, setTrainingLocked } from '../../../../demo/vetData.js'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import './TrainingLocks.css'

export default function TrainingLocks({ data, horse, update, today }) {
  const locked = isTrainingLocked(horse.id, data)

  function changeLock() {
    update((current) => setTrainingLocked(current, horse.id, !locked, today))
  }

  return (
    <section className="vet-panel vet-lock-panel" data-locked={locked} id="training-locks" aria-labelledby="vet-lock-title">
      <div className="vet-lock-symbol"><VetIcon name={locked ? 'lock' : 'unlock'} /></div>
      <div className="vet-lock-summary">
        <h2 id="vet-lock-title">Lệnh khóa tập</h2>
        <span className="vet-badge" data-tone={locked ? 'injured' : 'ready'} role="status">
          {locked ? 'Đang khóa' : 'Đã gỡ khóa'}
        </span>
      </div>
      <button className={`vet-button${locked ? '' : ' vet-danger-button'}`} type="button" onClick={changeLock}>
        {locked ? 'Gỡ khóa' : 'Khóa tập'}
      </button>
    </section>
  )
}
