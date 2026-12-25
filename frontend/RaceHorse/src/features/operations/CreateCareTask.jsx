import { saveOperation } from '../../../client-api/operationsService.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { Action, Field, HorseSelect, Select, Text } from './Controls.jsx'

export default function CreateCareTask({ token, horses, horse, day, onSaved }) {
  const today = getOwnerToday()
  return <Action primary label="Thêm công việc" onSaved={onSaved}
    submit={fields => saveOperation(token, 'care-tasks', 'POST', {
      horseId: Number(fields.get('horseId')), taskType: fields.get('taskType'), taskDate: fields.get('taskDate'),
      dueTime: fields.get('dueTime') || null, note: fields.get('note').trim() || null,
    })}>
    <HorseSelect query={horses} defaultValue={horse} />
    <Select name="taskType" label="Công việc" options={[['BATHING', 'Tắm ngựa'], ['ICE_SOAK', 'Ngâm đá']]} />
    <Field label="Ngày làm" name="taskDate" type="date" min={today} defaultValue={day < today ? today : day} />
    <Field label="Giờ làm" name="dueTime" type="time" required={false} />
    <Text />
  </Action>
}
