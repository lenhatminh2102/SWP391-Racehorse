import { listInjuryLocations } from '../../../client-api/medicalRecordsService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { QueryNotice } from './MedicalFeedback.jsx'

export default function InjuryLocations({ token, value, onChange }) {
  const query = useApiQuery(listInjuryLocations, token)
  const options = [...new Set([...(query.data ?? []), ...value])]
  return <fieldset className="vet-injury-picker">
    <legend>Vị trí chấn thương · Đã chọn {value.length}</legend>
    <QueryNotice query={query} empty={!options.length && 'Chưa có danh mục vị trí.'} />
    <div>{options.map((name) => <label key={name}>
      <input type="checkbox" checked={value.includes(name)} onChange={(event) =>
        onChange(event.target.checked ? [...value, name] : value.filter((item) => item !== name))} />
      {name}
    </label>)}</div>
  </fieldset>
}
