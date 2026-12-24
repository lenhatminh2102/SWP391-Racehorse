import { previousRaceLimit } from '../../../../client-api/horseForm.js'
import { getHorseRaceHistory } from '../../../../client-api/horseService.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import { getOwnerToday } from '../horseDates.js'

const dateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })
const numberFormat = new Intl.NumberFormat('vi-VN')
const moneyFormat = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
let nextRaceKey = 0

const raceFields = [
  { name: 'raceName', label: 'Tên giải', type: 'text', required: true, maxLength: 150 },
  { name: 'raceDate', label: 'Ngày đua', type: 'date', required: true },
  { name: 'racecourse', label: 'Trường đua', type: 'text', maxLength: 150 },
  { name: 'distanceM', label: 'Cự ly (m)', type: 'number', min: 200, max: 5000 },
  { name: 'finishPosition', label: 'Hạng về đích', type: 'number', min: 1, max: 2147483647 },
  { name: 'prizeAmount', label: 'Tiền thưởng (VNĐ)', type: 'number', min: 0, max: 99999999999999 },
]

export function PreviousRacesFields({ races, onChange, disabled }) {
  const today = getOwnerToday()

  function addRace() {
    const race = { formKey: `new-${nextRaceKey++}` }
    onChange((current) => current.length < previousRaceLimit ? [...current, race] : current)
  }

  function updateRace(index, name, value) {
    onChange((current) => current.map((race, position) => (
      position === index ? { ...race, [name]: value } : race
    )))
  }

  function removeRace(index) {
    onChange((current) => current.filter((_, position) => position !== index))
  }

  return (
    <section className="owner-previous-races owner-form-field-wide" aria-labelledby="owner-races-editor-title">
      <h3 id="owner-races-editor-title"><VetIcon name="farrier" />Thành tích thi đấu trước đây</h3>
      {races.map((race, index) => (
        <fieldset className="owner-race-fields" key={race.formKey ?? race.id ?? index} disabled={disabled}>
          <legend>{`Giải đua ${index + 1}`}</legend>
          {raceFields.map(({ name, label, ...attributes }) => (
            <label className="owner-form-field" key={name}>
              <span>{label}</span>
              <input {...attributes}
                max={name === 'raceDate' ? today : attributes.max}
                value={race[name] ?? ''}
                onChange={(event) => updateRace(index, name, event.target.value)}
              />
            </label>
          ))}
          <button className="owner-secondary-button owner-race-remove" type="button"
            aria-label={`Xóa giải đua ${index + 1}`} onClick={() => removeRace(index)}
          >Xóa giải đua</button>
        </fieldset>
      ))}
      {races.length >= previousRaceLimit && <p>Tối đa {previousRaceLimit} giải đua.</p>}
      <button className="owner-secondary-button" type="button" onClick={addRace} disabled={disabled || races.length >= previousRaceLimit}>
        <VetIcon name="plus" /> Thêm giải đua
      </button>
    </section>
  )
}

export function HorseRaceHistory({ id, token }) {
  const history = useApiQuery(getHorseRaceHistory, token, { id })
  const races = history.data?.races ?? []
  return (
    <section className="owner-previous-races" aria-labelledby="owner-races-history-title">
      <h3 id="owner-races-history-title"><VetIcon name="farrier" />Thành tích thi đấu</h3>
      {history.loading && <p role="status">Đang tải thành tích thi đấu…</p>}
      {history.error && <div role="alert">
        <p>{history.error.message}</p>
        <button type="button" className="owner-secondary-button" onClick={history.reload}>Thử lại</button>
      </div>}
      {races.length > 0 && (
        <ul className="owner-race-history">
          {races.map((race, index) => {
            const details = [
              race.source === 'CENTER' ? 'Thi đấu tại trung tâm' : 'Trước khi nhập chuồng',
              race.raceDate && dateFormat.format(new Date(`${race.raceDate}T00:00:00Z`)),
              race.location,
              race.distanceM != null && `${numberFormat.format(race.distanceM)} m`,
              race.notFinished ? 'Không hoàn thành' : race.finishPosition != null && `Hạng ${race.finishPosition}`,
              race.finishTime && `Thời gian ${race.finishTime}`,
              race.prizeAmount != null && `Tiền thưởng ${moneyFormat.format(race.prizeAmount)}`,
            ].filter(Boolean)
            return <li key={race.entryId == null ? `previous-${index}` : `entry-${race.entryId}`}>
              <strong>{race.raceName}</strong>
              <p>{details.join(' · ')}</p>
            </li>
          })}
        </ul>
      )}
      {history.data && races.length === 0 && <p>Chưa ghi nhận thành tích thi đấu.</p>}
    </section>
  )
}
