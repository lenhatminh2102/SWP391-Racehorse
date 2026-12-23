import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'

export default function MonitoringFields() {
  return <label className="vet-field">Ngày tái khám
    <input type="date" name="followUpDate" min={getOwnerToday()} required />
    <small>Bác sĩ phụ trách ngựa sẽ tái khám.</small>
  </label>
}
