import { useWithdrawal } from '../../features/horses/useWithdrawal.js'
import { departureRequest, departureTypes } from '../../../client-api/operationFields.js'
import { saveOperation } from '../../../client-api/operationsService.js'
import { Action, Field, Select, Text } from '../../features/operations/Controls.jsx'
import { dateLabel } from '../../features/operations/resources.js'
import { getOwnerToday } from '../horse-owner/horseDates.js'
import '../../features/operations/operations.css'

function summary(result) {
  const changes = [
    [result.canceledSessions, 'buổi tập'], [result.removedCareTasks, 'việc chăm sóc'],
    [result.canceledRaceEntries, 'lượt đăng ký đua'], [result.canceledPreventiveCare, 'lịch phòng ngừa'],
    [result.closedPlans, 'giáo án'], [result.closedDietPlans, 'khẩu phần'],
  ].filter(([count]) => count > 0).map(([count, label]) => count + ' ' + label)
  return [
    result.horseName + ' đã rời trung tâm ngày ' + dateLabel(result.departedAt) + '.',
    result.freedStall && 'Đã giải phóng ô ' + result.freedStall + '.',
    changes.length > 0 && 'Đã hủy hoặc đóng ' + changes.join(', ') + '.',
  ].filter(Boolean).join(' ')
}

export default function HorseDeparture({ horse, token, onSaved }) {
  const query = useWithdrawal(token, horse.id, 0, horse.lifeStatus === 'ACTIVE')
  const pending = query.data?.items[0]
  if (horse.lifeStatus !== 'ACTIVE') return null
  return <div className="ops op-inline">
    {pending && <p>Ngày rút dự kiến {pending.withdrawalDate} · {pending.readyForHandover ? 'Có thể bàn giao' : 'Chưa đến hạn'}</p>}
    {query.error && <button type="button" onClick={query.reload}>Tải lại yêu cầu rút ngựa</button>}
    <Action label="Ghi nhận rời trung tâm" title={'Rời trung tâm · ' + horse.name + ' · ' + horse.code}
      danger confirm="Xác nhận rời trung tâm" onSaved={result => onSaved(summary(result))}
      submit={fields => saveOperation(token, 'horses/' + horse.id + '/departure', 'POST', departureRequest(horse, fields, getOwnerToday()))}>
      <Select name="type" label="Lý do rời trung tâm" options={departureTypes.filter(([type]) => type !== 'WITHDRAWN' || pending?.readyForHandover)} />
      <Field type="date" name="departureDate" label="Ngày rời" min={horse.admittedAt} max={getOwnerToday()} defaultValue={getOwnerToday()} />
      <Text label="Ghi chú (không bắt buộc)" />
      <p className="op-warning">Hệ thống sẽ giải phóng ô chuồng{horse.stallCode && ' ' + horse.stallCode}, hủy các buổi tập và việc chưa làm từ ngày rời, hủy đăng ký đua sắp tới, đóng giáo án, khẩu phần và lịch phòng ngừa.</p>
      <label className="op-check op-wide"><input type="checkbox" name="confirmed" required />
        Tôi xác nhận {horse.name} rời trung tâm. Hồ sơ này không thể kích hoạt lại.
      </label>
    </Action>
  </div>
}
