import { horseToForm, toSaveHorseRequest } from '../../../client-api/horseForm.js'
import { horseBreeds, horseSexes } from '../../../client-api/horseService.js'
import { saveOperation } from '../../../client-api/operationsService.js'
import { Action, Field, Select, Text } from '../../features/operations/Controls.jsx'
import { latestAdmissionBirthDate, minAdmissionMonths } from '../horse-owner/horseDates.js'
import '../../features/operations/operations.css'

export default function ManagerHorseForm({ token, horse, onSaved }) {
  if (!horse?.id) return null
  const data = horseToForm(horse)
  function submit(fields) {
    const body = toSaveHorseRequest({ ...data, ...Object.fromEntries(fields) })
    body.ownerId = horse.ownerId ?? null
    return saveOperation(token, 'horses/' + horse.id, 'PUT', body)
  }
  return <div className="ops op-inline">
    <Action primary label="Sửa lý lịch" confirm="Lưu hồ sơ" submit={submit}
      onSaved={() => onSaved('Đã cập nhật lý lịch.')}>
      <Field label="Tên ngựa" name="name" maxLength={100} defaultValue={data.name} />
      <Select name="gender" label="Giới tính" options={Object.entries(horseSexes)} defaultValue={data.gender} />
      <Select name="breed" label="Giống" required={false} options={Object.entries(horseBreeds)} defaultValue={data.breed} />
      <Field label={`Ngày sinh (từ đủ ${minAdmissionMonths} tháng tuổi)`} type="date" max={latestAdmissionBirthDate()} required={false} name="dateOfBirth" defaultValue={data.dateOfBirth} />
      <Field label="Cân nặng (kg)" type="number" min="0.1" step="0.1" required={false} name="weight" defaultValue={data.weight} />
      <Field label="Màu lông" name="color" maxLength={50} required={false} defaultValue={data.color} />
      <Field label="Mã microchip" name="microchipId" pattern="[0-9]{15}" required={false} defaultValue={data.microchipId} />
      <Field label="Số đăng ký" name="registrationNo" required={false} maxLength={30} defaultValue={data.registrationNo} />
      <Field label="ID ngựa bố" name="sireId" type="number" min="1" required={false} defaultValue={data.sireId} />
      <Field label="ID ngựa mẹ" name="damId" type="number" min="1" required={false} defaultValue={data.damId} />
      <Text name="medicalHistory" label="Tiền sử sức khỏe" maxLength={1000} defaultValue={data.medicalHistory} />
    </Action>
  </div>
}
