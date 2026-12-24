import { useMemo, useState } from 'react'
import { getMonthlyCosts, saveOperation } from '../../../client-api/operationsService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { Action, Field, HorseSelect, Notice, Records, Select } from './Controls.jsx'
import { linkedId, dateLabel, money, useApprovedHorses, useResource } from './resources.js'

const days = ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY']
const shifts = { MORNING: 'Ca sáng', AFTERNOON: 'Ca chiều' }

export function Routine({ token, notify }) {
  const path = 'routine-exams/plans'
  const schedule = useResource(token, path)
  const areas = useResource(token, 'stable-areas')
  function saved() {
    schedule.reload()
    notify('Đã cập nhật kế hoạch khám định kỳ.')
  }
  return <>
    <Notice query={schedule} />
    {schedule.data && <>
      <h2>Chu kỳ theo khu</h2>
      <Records query={areas} rows={areas.data?.filter(area => !area.medicineStore)}>{area => {
        const plan = schedule.data.plans.find(p => p.areaId === area.id)
        const target = path + '/' + area.id
        function save(fields) {
          const selected = Object.fromEntries(days.filter(key => fields.get(key)).map(key => [key, fields.get(key)]))
          if (!Object.keys(selected).length) throw new Error('Chọn ít nhất một ca khám trong tuần.')
          return saveOperation(token, target, 'PUT', {
            startDate: fields.get('startDate'), intervalWeeks: Number(fields.get('intervalWeeks')), shifts: selected,
          })
        }
        return <article key={area.id}>
          <div><h3>{area.name}</h3>
            {plan ? <><small>Từ {dateLabel(plan.startDate)} · Mỗi {plan.intervalWeeks} tuần</small>
              <p>{days.map((key, i) => plan.shifts[key] && 'Thứ ' + (i + 2) + ' · ' + shifts[plan.shifts[key]]).filter(Boolean).join(' / ')}</p>
            </> : <small>Chưa lên lịch</small>}
          </div>
          <div className="op-tools">
            <Action label={plan ? 'Điều chỉnh' : 'Lên lịch'} title={'Kế hoạch khám · ' + area.name} submit={save} onSaved={saved}>
              <Field name="startDate" label="Bắt đầu từ" type="date" defaultValue={plan?.startDate ?? schedule.data.today} />
              <Field name="intervalWeeks" label="Chu kỳ (tuần)" type="number" min="1" defaultValue={plan?.intervalWeeks ?? 1} />
              {days.map((key, i) => <Select key={key} label={'Thứ ' + (i + 2)} options={Object.entries(shifts)} placeholder="Không khám"
                required={false} name={key} defaultValue={plan?.shifts[key] ?? ''} />)}
            </Action>
            {plan && <Action label="Xóa lịch" danger onSaved={saved} submit={() => saveOperation(token, target, 'DELETE')}>
              <p>Xóa lịch khám định kỳ của {area.name}?</p>
            </Action>}
          </div>
        </article>
      }}</Records>
      <h2>Các đợt khám</h2>
      <Records query={schedule} rows={schedule.data.rounds}>{round => <article key={round.id}>
        <div><h3>{round.areaName}</h3><small>{dateLabel(round.scheduledFor)} · {shifts[round.shiftType]}</small></div>
        <strong>{round.onDuty.map(v => v.name).join(', ') || 'Chưa có bác sĩ trực'}</strong>
      </article>}</Records>
    </>}
  </>
}

export function Costs({ token, user }) {
  const owner = user.role === 'HORSE_OWNER'
  const [horse, setHorse] = useState(() => linkedId('horse') ?? '')
  const [month, setMonth] = useState(() => {
    const value = new URLSearchParams(window.location.search).get('month')
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : getOwnerToday().slice(0, 7)
  })
  const horses = useApprovedHorses(token)
  const horseIds = useMemo(() => (horses.data ?? [])
    .filter(h => !horse || String(h.id) === horse).map(h => h.id), [horses.data, horse])
  const costs = useApiQuery(getMonthlyCosts, token, {
    id: horseIds, search: month, enabled: horseIds.length > 0 && Boolean(month),
  })
  return <>
    {owner && <p className="op-muted">Gồm phí gói và phí đăng ký đua. Thức ăn, thuốc, khám và vật tư đã nằm trong gói.</p>}
    <div className="op-tools">
      <HorseSelect query={horses} placeholder="Tất cả" required={false} value={horse} onChange={e => setHorse(e.target.value)} />
      <Field label="Tháng" type="month" value={month} onChange={e => setMonth(e.target.value)} />
    </div>
    {horse && horses.data && !horseIds.length && <p role="alert">Ngựa này không thuộc danh sách bạn được xem.</p>}
    <Notice query={costs} />
    {costs.data && <>
      <div className="op-balance"><span>{horse ? costs.data.horseName : 'Tất cả ngựa'} · {owner ? 'Tổng phải trả tháng' : 'Tổng chi phí tháng'} {month}</span><strong>{money.format(costs.data.total)}</strong></div>
      <Records query={costs} rows={costs.data.entries} empty={owner ? 'Tháng này không có khoản phải trả.' : 'Tháng này chưa phát sinh chi phí.'}>{entry => <article key={entry.id}>
        <div><h3>{entry.category === 'TRAINING' ? 'Phí vào CLB' : entry.categoryName}</h3>
          <small>{!horse && entry.horseName + ' · '}{dateLabel(entry.costDate)} · {entry.billed ? 'Đã lập hóa đơn' : 'Chưa lập hóa đơn'}</small>
          <p>{entry.description}</p>
        </div>
        <strong>{money.format(entry.amount)}</strong>
      </article>}</Records>
    </>}
  </>
}
