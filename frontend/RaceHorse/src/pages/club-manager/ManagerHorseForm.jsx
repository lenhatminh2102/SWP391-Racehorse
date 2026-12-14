import { horseToForm, toSaveHorseRequest } from '../../../api/horseForm.js'
import { horseBreeds, horseSexes } from '../../../api/horseService.js'
import { saveOperation } from '../../../api/operationsService.js'
import { Action, Field, Select, Text } from '../../features/operations/Controls.jsx'
import { getOwnerToday } from '../horse-owner/horseDates.js'
import '../../features/operations/operations.css'

export default function ManagerHorseForm({ token, horse, onSaved }) {
  const data = horseToForm(horse)
  function submit(fields) {
    const body = toSaveHorseRequest({ ...data, ...Object.fromEntries(fields) })
    body.ownerId = horse?.ownerId ?? (Number(fields.get('ownerId')) || null)
    return saveOperation(token, horse ? 'horses/' + horse.id : 'horses', horse ? 'PUT' : 'POST', body)
  }
  return <div className="ops op-inline">
    <Action primary label={horse ? 'Sửa lý lịch' : 'Tạo hồ sơ'} confirm="Lưu hồ sơ" submit={submit}
      onSaved={saved => onSaved(horse ? 'Đã cập nhật lý lịch.' : 'Đã tạo nháp ' + saved.code + ' cho chủ ngựa. Bản nháp chỉ hiển thị trong tài khoản của chủ ngựa.')}>
      {!horse && <Field label="ID tài khoản chủ ngựa" type="number" min="1" name="ownerId" />}
      <Field label="Tên ngựa" name="name" maxLength={100} defaultValue={data.name} />
      <Select name="gender" label="Giới tính" options={Object.entries(horseSexes)} defaultValue={data.gender} />
      <Select name="breed" label="Giống" required={false} options={Object.entries(horseBreeds)} defaultValue={data.breed} />
      <Field label="Ngày sinh" type="date" max={getOwnerToday()} required={false} name="dateOfBirth" defaultValue={data.dateOfBirth} />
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
