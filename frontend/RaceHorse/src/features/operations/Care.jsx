import DeleteTrainerRecord from '../training/DeleteTrainerRecord.jsx'
import { deleteDietPlan } from '../../../client-api/trainingService.js'
import { useState } from 'react'
import HorseServicePackage from '../../components/ui/HorseServicePackage.jsx'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import { getHorse } from '../../../client-api/horseService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { careConfirmation, dietRequest } from '../../../client-api/operationFields.js'
import { saveOperation } from '../../../client-api/operationsService.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { groomIncidentReportPath } from '../../routes/workspaceRoutes.js'
import { Action, DateRange, Field, HorseSelect, Notice, Records, Select, Tabs, Text } from './Controls.jsx'
import OwnerDiet from './OwnerDiet.jsx'
import { linkedId, dateLabel, useApprovedHorses, useHorses, useResource } from './resources.js'
import { horseCostPath, orderByMeal, careSummary, filterTasks, careLogPath, dietChoices } from './workflowRules.js'

const meals = [['MORNING', 'Bữa sáng'], ['NOON', 'Bữa trưa'], ['EVENING', 'Bữa tối']]

async function loadTaskHorsePackages({ token, id, signal }) {
  const ids = id.split(',')
  const packages = new Map()
  // A horse can have several tasks in a day. Fetch its profile once per list.
  for (let offset = 0; offset < ids.length && !signal.aborted; offset += 6) {
    const batch = ids.slice(offset, offset + 6)
    const results = await Promise.allSettled(batch.map(horseId => getHorse({ token, id: horseId, signal })))
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') packages.set(batch[index], result.value?.servicePackage)
    })
  }
  return packages
}

function ConfirmTask({ task, token }) {
  const [abnormal, setAbnormal] = useState(false)
  return <>
    <p className="op-wide">{task.stallCode} · {task.mealName || task.taskTypeName} · {task.dueTime?.slice(0, 5)}</p>
    <div className="op-wide"><HorseServicePackage token={token} horseId={task.horseId} /></div>
    {task.taskType === 'MEDICATION' && <p className="op-wide op-muted">Chỉ ghi lượng thực tế của liều này. Kho thuốc đã được trừ khi bác sĩ kê đơn.</p>}
    {task.items.map(item => <Field key={item.supplyId} name={'quantity-' + item.supplyId}
      label={item.supplyName + ' thực tế (' + item.unit + ') · Dự kiến ' + item.plannedQuantity} type="number" step={task.taskType === 'MEDICATION' ? '0.01' : 'any'} min="0" defaultValue={item.plannedQuantity} />)}
    {task.items.length > 0 && <Text name="varianceReason" label="Lý do nếu lượng thực tế chênh lệch" maxLength={200} />}
    <label className="op-check op-wide"><input type="checkbox" name="abnormal" checked={abnormal}
      onChange={e => setAbnormal(e.target.checked)} />Có dấu hiệu bất thường, gửi sự cố cho bác sĩ</label>
    <Text required={abnormal} label={abnormal ? 'Mô tả dấu hiệu bất thường' : 'Ghi chú'} defaultValue={task.groomNote ?? ''} />
  </>
}

function TaskProgress({ tasks, value, onFilter }) {
  const { total, pending, overdue, done, missed } = careSummary(tasks)
  return <div className="op-progress" aria-label="Tiến độ công việc">
    <div><strong>{done}/{total} việc hoàn thành</strong>
      <progress max={total || 1} value={done} aria-label="Số việc đã làm" />
    </div>
    <div className="op-tools">
      {[['', 'Tất cả', total], ['PENDING', 'Chưa làm', pending], ['OVERDUE', 'Quá giờ', overdue],
        ['DONE', 'Đã làm', done], ['MISSED', 'Bỏ lỡ', missed]].map(([status, label, count]) =>
          <button type="button" key={status} aria-pressed={value === status} onClick={() => onFilter(status)}>
            {label} · {count}
          </button>)}
    </div>
  </div>
}

function Tasks({ user, token, notify, onHistory, onDiet }) {
  const today = getOwnerToday()
  const [day, setDay] = useState(today)
  const groom = user.role === 'GROOM'
  const create = ['VETERINARIAN', 'HEAD_TRAINER'].includes(user.role)
  const [filter, setFilter] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('overdue') === 'true') return 'OVERDUE'
    return params.get('status') === 'MISSED' ? 'MISSED' : ''
  })
  const [horse, setHorse] = useState('')
  const [employee, setEmployee] = useState('')
  const tasks = useResource(token, groom ? 'care-tasks/today' : 'care-tasks?date=' + day)
  const reportable = useResource(token, groom && 'incidents/reportable-horses')
  const horseChoices = new Map((tasks.data ?? []).map(t => [t.horseId, t.horseName + ' · ' + t.horseCode]))
  const people = new Map((tasks.data ?? []).filter(t => t.groomId).map(t => [t.groomId, t.groomName]))
  const assigned = filterTasks(tasks.data ?? [], '', horse, employee)
  const requestedTask = groom && new URLSearchParams(window.location.search).get('taskId')
  const visible = filterTasks(assigned, filter, '', '')
  if (requestedTask) visible.sort((a, b) => Number(String(b.id) === requestedTask) - Number(String(a.id) === requestedTask))
  const horseIds = [...new Set((tasks.data ?? []).map(task => String(task.horseId)).filter(id => /^[1-9]\d*$/.test(id)))].sort().join(',')
  const packages = useApiQuery(loadTaskHorsePackages, token, { id: horseIds, enabled: Boolean(horseIds) })
  function clearFilters() {
    setFilter('')
    setHorse('')
    setEmployee('')
  }
  const horses = useHorses(token, create)
  function saved(result) {
    tasks.reload()
    notify(result?.message || 'Đã cập nhật công việc chăm sóc.')
  }
  return <>
    <div className="op-tools">
      {groom ? <strong>Hôm nay · {dateLabel(today)}</strong> : <Field type="date" label="Ngày thực hiện" value={day}
        onChange={e => { if (e.target.value) { setDay(e.target.value); clearFilters() } }} />}
      <Select label="Ngựa" required={false} placeholder="Tất cả ngựa" options={[...horseChoices]} value={horse} onChange={e => setHorse(e.target.value)} />
      {horse && <HorseServicePackage token={token} horseId={horse} />}
      {!groom && <Select label="Nhân viên" required={false} placeholder="Tất cả nhân viên"
        options={[['unassigned', 'Chưa giao'], ...people]} value={employee} onChange={e => setEmployee(e.target.value)} />}
      {create && <Action primary label="Thêm công việc" onSaved={result => { setDay(result.taskDate); clearFilters(); saved(result) }}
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
      <button type="button" onClick={() => { tasks.reload(); packages.reload() }}>Làm mới</button>
      {groom && <a className="op-link" href="/groom/inventory?tab=requests">Yêu cầu vật tư</a>}
    </div>
    {tasks.data && <TaskProgress tasks={assigned} value={filter} onFilter={setFilter} />}
    <Records query={tasks} rows={tasks.data && visible} empty={tasks.data?.length ? 'Không có việc phù hợp với bộ lọc.' : 'Chưa có việc chăm sóc trong ngày này.'}>
      {task => <article key={task.id} data-overdue={task.overdue}>
        {requestedTask === String(task.id) && <strong>Đã chọn từ thời khóa biểu</strong>}
        <div><h3>{task.dueTime?.slice(0, 5) || 'Trong ngày'} · {task.taskTypeName} {task.mealName} · {task.horseName}</h3>
          <ServicePackageBadge code={packages.data?.get(String(task.horseId))} fallback={<small>
            {packages.loading ? 'Đang tải gói dịch vụ…' : 'Chưa có thông tin gói'}
          </small>} />
          <small>{[task.stallCode, task.groomName || 'Chưa giao'].filter(Boolean).join(' · ')} <CareTaskStatus task={task} /></small>
          {task.taskType === 'MEDICATION' && task.status === 'PENDING' && <strong className="op-dose">Liều theo đơn</strong>}
          <Quantities items={task.items} />
          {task.groomNote && <p>{task.groomNote}</p>}
          {task.varianceReason && <p>Lý do chênh lệch · {task.varianceReason}</p>}
          {task.doneAt && <small>Đã xác nhận lúc {dateLabel(task.doneAt)}</small>}
        </div>
        <div className="op-tools">
          {(!groom || reportable.data?.some(h => h.id === task.horseId)) && <>
            <button type="button" className={groom ? 'op-link op-task-reference' : undefined} onClick={() => onHistory(String(task.horseId))}>Nhật ký ngựa</button>
            {groom && task.meal && <button type="button" className="op-link op-task-reference" onClick={() => onDiet(String(task.horseId))}>Xem khẩu phần</button>}
            {groom && <a className="op-link" href={groomIncidentReportPath(task.horseId)}>Báo sự cố</a>}
          </>}
          {task.status === 'PENDING' && groom && <Action primary label={task.taskType === 'MEDICATION' ? 'Xác nhận cho thuốc' : 'Xác nhận đã làm'} title={task.horseName + ' · ' + task.taskTypeName}
            onSaved={saved} submit={fields => saveOperation(token, 'care-tasks/' + task.id + '/confirm', 'POST', careConfirmation(task, fields))}>
            <ConfirmTask task={task} token={token} />
          </Action>}
        </div>
      </article>}
    </Records>
  </>
}

function Quantities({ items }) {
  return orderByMeal(items).map(item => <p key={item.meal + '-' + item.supplyId}>
    {item.mealName} {item.supplyName} · {item.actualQuantity != null
      ? <>Thực tế <strong>{item.actualQuantity} {item.unit}</strong> / dự kiến {item.plannedQuantity} {item.unit}</>
      : <>{item.plannedQuantity ?? item.quantity} {item.unit}</>}
  </p>)
}

function DietFields({ plan, token }) {
  const horses = useHorses(token, !plan)
  const feed = useResource(token, 'supplies')
  const [lines, setLines] = useState(() => (plan?.items ?? meals.map(([meal]) => ({ meal }))).map(item => ({ ...item, key: crypto.randomUUID() })))
  const foods = dietChoices(feed.data ?? [])
  return <>
    {plan ? <><strong>{plan.horseName}</strong><input type="hidden" name="horseId" value={plan.horseId} /></> : <HorseSelect query={horses} />}
    <Notice query={feed} empty={feed.data && !foods.length && 'Kho chưa có thức ăn.'} />
    {meals.map(([meal, name]) => <section className="op-meal op-wide" aria-label={name} key={meal}>
      <h3>{name}</h3>
      {lines.filter(line => line.meal === meal).map(line => <div className="op-line" key={line.key}>
        <input type="hidden" name="meal" value={meal} />
        <Select label="Món ăn" name="supplyId" options={foods} defaultValue={line.supplyId} key={feed.data?.length} />
        <Field label="Số lượng" name="quantity" type="number" min="0.001" step="any" defaultValue={line.quantity} />
        <button type="button" aria-label={'Bỏ món ' + name.toLowerCase()} disabled={lines.length === 1} onClick={() => setLines(lines.filter(l => l !== line))}>Bỏ</button>
      </div>)}
      <button type="button" onClick={() => setLines([...lines, { meal, key: crypto.randomUUID() }])}>Thêm món</button>
    </section>)}
  </>
}

export function Diets({ user, token, notify }) {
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
          {single && <HorseServicePackage token={token} horseId={plan.horseId} />}
          {single && <Quantities items={plan.items} />}
          {single && plan.approvedByName && <p>Người duyệt · {plan.approvedByName}</p>}
          {plan.vetNote && <p>{plan.vetNote}</p>}
        </div>
        {!single && <button onClick={() => setSingle(String(plan.id))}>Xem khẩu phần</button>}
        {single && trainer && plan.proposedById != null && String(plan.proposedById) === String(user.id) && ['PROPOSED','RETURNED'].includes(plan.status) &&
          <DeleteTrainerRecord label="Xóa khẩu phần" subject={'Khẩu phần của ' + plan.horseName} id={plan.id} token={token}
            remove={deleteDietPlan} onDeleted={() => { setSingle(null); setPage(0); plans.reload(); notify('Đã xóa khẩu phần.') }} />}
        {single && trainer && String(plan.proposedById) === String(user.id) && ['PROPOSED','RETURNED'].includes(plan.status) && <Action label="Sửa khẩu phần" onSaved={saved}
          submit={f => saveOperation(token, path, 'PUT', dietRequest(f))}><DietFields plan={plan} token={token} /></Action>}
        {single && vet && plan.status === 'PROPOSED' && <div className="op-tools">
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

function ActiveDiet({ token, horse, setHorse }) {
  const horses = useResource(token, 'incidents/reportable-horses')
  const allowed = horse && horses.data?.some(h => String(h.id) === horse)
  const diet = useResource(token, allowed && 'horses/' + horse + '/diet')
  return <>
    <div className="op-tools">
      <HorseSelect query={horses} value={horse} onChange={e => setHorse(e.target.value)} />
      {allowed && <HorseServicePackage token={token} horseId={horse} />}
      {allowed && <button onClick={diet.reload}>Làm mới</button>}
    </div>
    {!horse && <p className="op-muted">Chọn ngựa để xem khẩu phần đang áp dụng.</p>}
    {horse && horses.data && !allowed && <p role="alert">Hôm nay bạn không phụ trách ngựa này.</p>}
    {allowed && (diet.error?.status === 404
      ? <p className="op-muted">Ngựa này chưa có khẩu phần đang áp dụng.</p>
      : <Notice query={diet} />)}
    {diet.data && <div className="op-list"><article><div>
      <h3>{diet.data.horseName} · Áp dụng từ {dateLabel(diet.data.validFrom)}</h3>
      <Quantities items={diet.data.items} />
      {diet.data.vetNote && <p>Ghi chú của bác sĩ · {diet.data.vetNote}</p>}
    </div></article></div>}
  </>
}

function History({ token, user, horse, setHorse }) {
  const [page, setPage] = useState(0)
  const [[from, to], setRange] = useState(['', ''])
  const groom = user.role === 'GROOM'
  const owner = user.role === 'HORSE_OWNER'
  const trainer = user.role === 'HEAD_TRAINER'
  const roster = useApprovedHorses(token, !groom && !trainer)
  const club = useHorses(token, trainer)
  const reportable = useResource(token, groom && 'incidents/reportable-horses')
  const horses = groom ? reportable : trainer ? club : roster
  const allowed = horse && horses.data?.some(h => String(h.id) === horse)
  // Owners follow what they owe under Thanh toán; food is part of the package.
  const costs = !owner && horseCostPath(user.role, horse, to || from)
  const tasks = useResource(token, !owner && allowed && careLogPath(horse, page, from, to))
  const diets = useResource(token, !groom && allowed && 'horses/' + horse + '/diet-plans')
  return <>
    <div className="op-tools">
      <HorseSelect query={horses} value={horse} onChange={e => { setHorse(e.target.value); setPage(0) }} />
      {allowed && <HorseServicePackage token={token} horseId={horse} />}
      {allowed && costs && <a className="op-link" href={costs}>Xem chi phí theo tháng</a>}
    </div>
    {owner && !horse && <p className="op-muted">Chọn ngựa để xem khẩu phần và bữa ăn theo ngày, tuần, tháng.</p>}
    {horse && horses.data && !allowed && <p role="alert">Ngựa này không thuộc danh sách bạn được xem.</p>}
    {allowed && <>
      {!groom && <>
        <h2>{owner ? 'Khẩu phần đang áp dụng' : 'Khẩu phần'}</h2>
        <Records query={diets} rows={owner ? diets.data?.filter(d => d.status === 'ACTIVE') : undefined}
          empty={owner ? 'Ngựa này chưa có khẩu phần đang áp dụng.' : undefined}>{d => <article key={d.id}><div><h3>{d.statusName} · {dateLabel(d.validFrom || d.createdAt)}</h3><Quantities items={d.items} /></div></article>}</Records>
      </>}
      {owner ? <OwnerDiet key={horse} token={token} horse={horse} /> : <>
      <h2>Nhật ký</h2>
      <div className="op-tools">
        <DateRange from={from} to={to} onChange={(a, b) => { setRange([a, b]); setPage(0) }} />
        {!from && !to && <small>30 ngày gần nhất</small>}
      </div>
      <Records query={tasks} page={page} onPage={setPage}>{t => <article key={t.id}>
        <div><h3>{dateLabel(t.taskDate)} · {t.taskTypeName} {t.mealName}</h3><small>{t.groomName || 'Chưa giao'} <CareTaskStatus task={t} /></small>
          <Quantities items={t.items} />{t.groomNote && <p>{t.groomNote}</p>}
          {t.varianceReason && <p>Lý do chênh lệch · {t.varianceReason}</p>}
          {t.doneAt && <small>Đã xác nhận lúc {dateLabel(t.doneAt)}</small>}
        </div>
      </article>}</Records>
      </>}
    </>}
  </>
}

function CareTaskStatus({ task }) {
  const tone = task.status === 'PENDING' && task.overdue ? 'OVERDUE' : task.status
  const feedingLabels = { DONE: 'Đã cho ăn', PENDING: 'Chưa cho ăn', MISSED: 'Bỏ lỡ bữa ăn', OVERDUE: 'Quá giờ cho ăn' }
  const label = (task.taskType === 'FEEDING' && feedingLabels[tone]) || (tone === 'OVERDUE' ? 'Quá giờ' : task.statusName)
  return <span className="op-care-status" data-tone={tone}>{label}</span>
}

export default function Care(props) {
  const groom = props.user.role === 'GROOM'
  const owner = props.user.role === 'HORSE_OWNER'
  const trainer = props.user.role === 'HEAD_TRAINER'
  const [tab, setTab] = useState(() => {
    if (owner) return 'history'
    if (!trainer && (groom ? linkedId('dietHorse') : linkedId('diet'))) return 'diets'
    return linkedId('horse') ? 'history' : 'tasks'
  })
  const [horse, setHorse] = useState(() => (groom && linkedId('dietHorse')) || linkedId('horse') || '')
  // Trainers manage diets on their own page.
  const items = { tasks: 'Công việc', ...(!trainer && { diets: 'Khẩu phần' }), history: 'Nhật ký' }
  function openHorse(id, next) {
    setHorse(id)
    setTab(next)
  }
  return <>
    {props.user.role === 'CLUB_MANAGER' && <p className="op-muted">Theo dõi công việc, khẩu phần và nhật ký chăm sóc.</p>}
    {!owner && <Tabs items={items} value={tab} onChange={setTab} />}
    {tab === 'tasks' && <Tasks {...props} onHistory={id => openHorse(id, 'history')} onDiet={id => openHorse(id, 'diets')} />}
    {tab === 'diets' && (groom
      ? <ActiveDiet token={props.token} horse={horse} setHorse={setHorse} />
      : <Diets {...props} />)}
    {tab === 'history' && <History {...props} horse={horse} setHorse={setHorse} />}
  </>
}
