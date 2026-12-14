import { useState } from 'react'
import { careConfirmation, dietRequest } from '../../../api/operationFields.js'
import { saveOperation } from '../../../api/operationsService.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { Action, Field, HorseSelect, Notice, Records, Select, Tabs, Text } from './Controls.jsx'
import { linkedId, dateLabel, useHorses, useResource } from './resources.js'

const meals = [['MORNING', 'Bữa sáng'], ['NOON', 'Bữa trưa'], ['EVENING', 'Bữa tối']]

function ConfirmTask({ task }) {
  const [abnormal, setAbnormal] = useState(false)
  return <>
    {task.items.map(item => <Field key={item.supplyId} name={'quantity-' + item.supplyId}
      label={item.supplyName + ' thực tế (' + item.unit + ')'} type="number" step="any" min="0" defaultValue={item.plannedQuantity} />)}
    {task.items.length > 0 && <Text name="varianceReason" label="Lý do nếu lượng thực tế chênh lệch" maxLength={200} />}
    <label className="op-check op-wide"><input type="checkbox" name="abnormal" checked={abnormal}
      onChange={e => setAbnormal(e.target.checked)} />Có dấu hiệu bất thường, gửi sự cố cho bác sĩ</label>
    <Text required={abnormal} label={abnormal ? 'Mô tả dấu hiệu bất thường' : 'Ghi chú'} defaultValue={task.groomNote ?? ''} />
  </>
}

function Tasks({ user, token, notify }) {
  const today = getOwnerToday()
  const [day, setDay] = useState(today)
  const manager = user.role === 'CLUB_MANAGER'
  const groom = user.role === 'GROOM'
  const create = !manager && !groom
  const [filter, setFilter] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('overdue') === 'true') return '&overdue=true'
    return params.get('status') === 'MISSED' ? '&status=MISSED' : ''
  })
  const tasks = useResource(token, groom ? 'care-tasks/today' : 'care-tasks?date=' + day + filter)
  const staff = useResource(token, manager && 'staff-accounts/workload')
  const horses = useHorses(token, create)
  function saved(result) {
    tasks.reload()
    notify(result?.message || 'Đã cập nhật công việc chăm sóc.')
  }
  return <>
    <div className="op-tools">
      {groom ? <strong>Hôm nay · {dateLabel(today)}</strong> : <Field type="date" label="Ngày thực hiện" value={day} onChange={e => e.target.value && setDay(e.target.value)} />}
      {!groom && <Select label="Lọc công việc" required={false} placeholder="Tất cả" options={[
        ['&status=PENDING', 'Chưa làm'], ['&status=DONE', 'Đã làm'], ['&overdue=true', 'Quá giờ'], ['&status=MISSED', 'Bỏ lỡ'],
      ]} value={filter} onChange={e => setFilter(e.target.value)} />}
      {manager && day === today && <Action primary label="Tạo việc hôm nay" onSaved={saved}
        submit={() => saveOperation(token, 'care-tasks/generate', 'POST')}>
        <p>Tạo các công việc theo lịch chăm sóc cho ngày {dateLabel(today)}.</p>
      </Action>}
      {create && <Action primary label="Thêm công việc" onSaved={result => { setDay(result.taskDate); saved(result) }}
        submit={fields => saveOperation(token, 'care-tasks', 'POST', {
          horseId: Number(fields.get('horseId')), taskType: fields.get('taskType'), taskDate: fields.get('taskDate'),
          dueTime: fields.get('dueTime') || null, note: fields.get('note').trim() || null,
        })}>
        <HorseSelect query={horses} />
        <Select name="taskType" label="Công việc" options={[['BATHING', 'Tắm ngựa'], ['ICE_SOAK', 'Ngâm đá']]} />
        <Field label="Ngày làm" name="taskDate" type="date" min={today} defaultValue={day < today ? today : day} />
        <Field label="Giờ làm" name="dueTime" type="time" required={false} />
        <Text />
      </Action>}
      <button onClick={tasks.reload}>Làm mới</button>
    </div>
    <Records query={tasks} empty="Chưa có việc chăm sóc trong ngày này.">{task =>
      <article key={task.id}>
        <div><h3>{task.dueTime?.slice(0, 5)} · {task.taskTypeName} {task.mealName} · {task.horseName}</h3>
          <small>{[task.stallCode, task.groomName || 'Chưa giao', task.statusName, task.overdue && 'Quá giờ'].filter(Boolean).join(' · ')}</small>
          <Quantities items={task.items} />
          {task.groomNote && <p>{task.groomNote}</p>}
          {task.varianceReason && <p>{task.varianceReason}</p>}
        </div>
        {task.status === 'PENDING' && groom && <Action label="Xác nhận đã làm" title={task.horseName + ' · ' + task.taskTypeName}
          onSaved={saved} submit={fields => saveOperation(token, 'care-tasks/' + task.id + '/confirm', 'POST', careConfirmation(task, fields))}>
          <ConfirmTask task={task} />
        </Action>}
        {manager && task.status === 'PENDING' && day >= today && <Action label="Giao lại" title={'Giao lại · ' + task.horseName}
          onSaved={saved} submit={fields => saveOperation(token, 'care-tasks/' + task.id + '/reassign', 'PUT', { groomId: Number(fields.get('groomId')) })}>
          <Notice query={staff} />
          <Select label="Nhân viên" name="groomId" options={(staff.data?.grooms ?? []).filter(g => g.id !== task.groomId).map(g => [g.id, g.fullName + ' · #' + g.id])} />
        </Action>}
      </article>}
    </Records>
  </>
}

function Quantities({ items }) {
  return items.map(item => <p key={item.meal + '-' + item.supplyId}>{item.mealName} {item.supplyName} · {item.actualQuantity ?? item.plannedQuantity ?? item.quantity} {item.unit}</p>)
}

function DietFields({ plan, token }) {
  const horses = useHorses(token, !plan)
  const feed = useResource(token, 'supplies?category=FEED')
  const [lines, setLines] = useState(plan?.items ?? [{}])
  return <>
    {plan ? <><strong>{plan.horseName}</strong><input type="hidden" name="horseId" value={plan.horseId} /></> : <HorseSelect query={horses} />}
    <Notice query={feed} empty={feed.data?.length === 0 && 'Kho chưa có thức ăn.'} />
    {lines.map(line => <div className="op-line op-wide" key={line.id ?? 'first'}>
      <Select label="Bữa ăn" name="meal" options={meals} defaultValue={line.meal} />
      <Select label="Thức ăn" name="supplyId" options={(feed.data ?? []).map(f => [f.id, f.name + ' (' + f.unit + ')'])} defaultValue={line.supplyId} key={feed.data?.length} />
      <Field label="Số lượng" name="quantity" type="number" min="0.001" step="any" defaultValue={line.quantity} />
      <button type="button" disabled={lines.length === 1} onClick={() => setLines(lines.filter(l => l !== line))}>Bỏ</button>
    </div>)}
    <button type="button" onClick={() => setLines([...lines, { id: crypto.randomUUID() }])}>Thêm món</button>
  </>
}

function Diets({ user, token, notify }) {
  const trainer = user.role === 'HEAD_TRAINER'
  const vet = user.role === 'VETERINARIAN'
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState('')
  const [single, setSingle] = useState(() => linkedId('diet'))
  const plans = useResource(token, single ? 'diet-plans/' + single : 'diet-plans?page=' + page + (status ? '&status=' + status : ''))
  function saved() {
    setSingle(null)
    setStatus('')
    setPage(0)
    plans.reload()
    notify('Đã cập nhật khẩu phần.')
  }
  return <>
    <div className="op-tools">
      {single && <button onClick={() => setSingle(null)}>Xem tất cả</button>}
      <Select label="Trạng thái" placeholder="Tất cả" required={false} value={status} onChange={e => { setSingle(null); setStatus(e.target.value); setPage(0) }}
        options={[['PROPOSED','Chờ duyệt'],['RETURNED','Trả lại'],['APPROVED','Đã duyệt'],['ACTIVE','Đang áp dụng'],['CLOSED','Đã đóng']]} />
      {trainer && <Action label="Đề xuất khẩu phần" primary onSaved={saved} submit={f => saveOperation(token, 'diet-plans', 'POST', dietRequest(f))}>
        <DietFields token={token} />
      </Action>}
    </div>
    <Records query={plans} rows={single && plans.data ? [plans.data] : undefined} page={page} onPage={setPage}>{plan => {
      const path = 'diet-plans/' + plan.id
      return <article key={plan.id}>
        <div><h3>{plan.horseName} · {plan.statusName}</h3><small>{plan.proposedByName} · {dateLabel(plan.createdAt)} {plan.validFrom && ' · Áp dụng từ ' + dateLabel(plan.validFrom)}</small>
          <Quantities items={plan.items} />
          {plan.vetNote && <p>{plan.vetNote}</p>}
        </div>
        {trainer && ['PROPOSED','RETURNED'].includes(plan.status) && <Action label="Sửa khẩu phần" onSaved={saved}
          submit={f => saveOperation(token, path, 'PUT', dietRequest(f))}><DietFields plan={plan} token={token} /></Action>}
        {vet && plan.status === 'PROPOSED' && <div className="op-tools">
          <Action label="Duyệt" title={'Duyệt khẩu phần · ' + plan.horseName} primary onSaved={saved}
            submit={f => saveOperation(token, path + '/approve', 'POST', { validFrom: f.get('validFrom'), note: f.get('note').trim() || null })}>
            <Field type="date" name="validFrom" label="Áp dụng từ" min={getOwnerToday()} defaultValue={getOwnerToday()} /><Text />
          </Action>
          <Action label="Trả lại" title={'Trả lại khẩu phần · ' + plan.horseName} onSaved={saved}
            submit={f => saveOperation(token, path + '/return', 'POST', { reason: f.get('reason').trim() })}>
            <Text name="reason" label="Lý do" required />
          </Action>
        </div>}
      </article>
    }}</Records>
  </>
}

function History({ token }) {
  const [horse, setHorse] = useState(() => linkedId('horse') ?? '')
  const [page, setPage] = useState(0)
  const horses = useHorses(token)
  const tasks = useResource(token, horse && 'horses/' + horse + '/care-log?page=' + page)
  const diets = useResource(token, horse && 'horses/' + horse + '/diet-plans')
  return <>
    <div className="op-tools"><HorseSelect query={horses} value={horse} onChange={e => { setHorse(e.target.value); setPage(0) }} /></div>
    {horse && <>
      <h2>Khẩu phần</h2>
      <Records query={diets}>{d => <article key={d.id}><div><h3>{d.statusName} · {dateLabel(d.validFrom || d.createdAt)}</h3><Quantities items={d.items} /></div></article>}</Records>
      <h2>Nhật ký</h2>
      <Records query={tasks} page={page} onPage={setPage}>{t => <article key={t.id}>
        <div><h3>{dateLabel(t.taskDate)} · {t.taskTypeName} {t.mealName}</h3><small>{t.groomName} · {t.statusName}</small>
          <Quantities items={t.items} />{t.groomNote && <p>{t.groomNote}</p>}</div>
      </article>}</Records>
    </>}
  </>
}

export default function Care(props) {
  const [tab, setTab] = useState(() => linkedId('horse') ? 'history'
    : props.user.role !== 'GROOM' && linkedId('diet') ? 'diets' : 'tasks')
  if (props.user.role === 'HORSE_OWNER') return <History {...props} />
  const items = { tasks: 'Công việc', ...(props.user.role === 'GROOM' ? {} : { diets: 'Khẩu phần' }), history: 'Nhật ký' }
  return <>
    <Tabs items={items} value={tab} onChange={setTab} />
    {tab === 'tasks' ? <Tasks {...props} /> : tab === 'diets' ? <Diets {...props} /> : <History {...props} />}
  </>
}
