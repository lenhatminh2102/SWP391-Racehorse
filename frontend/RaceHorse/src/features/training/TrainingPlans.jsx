import { useTrainingRefresh } from './useTrainingRefresh.js'
import DeleteTrainerRecord from './DeleteTrainerRecord.jsx'
import { getTrainingLockHistory } from '../../../client-api/trainingLockService.js'
import useServicePackageCatalog from '../../hooks/useServicePackageCatalog.js'
import { packageLabel } from '../../../client-api/packageFields.js'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import { clinicalDateTime } from '../medical/medicalRules.js'
import { useCallback, useRef, useState } from 'react'
import {
  closeTrainingPlan,
  createTrainingPlan,
  deleteTrainingPlan,
  restoreTrainingPlan,
  getHorseFitness,
  getTrainingPlan,
  listTrainingPlans,
  listTrainingTemplates,
} from '../../../client-api/trainingService.js'
import { canCloseTrainingPlan, canManageTrainingPlan, canRestoreTrainingPlan, trainingPlanDateError, canScheduleTrainingSession, exerciseLabels, sessionTimeRange, getEarliestTrainingPlanEndDate, MIN_TRAINING_PLAN_DAYS, readSessionVolume, sameTrainingId, trainingRestriction } from './trainingRules.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import TrainingTemplates, { PlanEditor } from './TrainingTemplates.jsx'
import { PlanControl, PlanForm, PlanError, TargetFields, TargetSummary } from './PlanFields.jsx'
import { useTrainingRules } from './trainingConfig.js'
import { canApplyTemplate, canCreatePlanForHorse, checkHeavyPlanAge, compareTemplates, horsePackageLabel, readTargets, trainingLimits } from './planTargets.js'
import './TrainingPlans.css'

const planStatuses = { ACTIVE: 'Đang áp dụng', CLOSED: 'Đã đóng' }
const sessionStatuses = { PLANNED: 'Đã lên lịch', BLOCKED: 'Tạm chặn', IN_PROGRESS: 'Đang thực hiện', DONE: 'Hoàn thành', CANCELED: 'Đã hủy', MISSED: 'Vắng tập' }

function dateLabel(value) {
  return value ? value.slice(0, 10).split('-').reverse().join('/') : '—'
}

function QueryMessage({ query, loading }) {
  if (query.loading) return <p className="training-plans-empty" role="status">{loading}</p>
  if (!query.error) return null
  return (
    <div className="training-error" role="alert">
      <p>{query.error.message}</p>
      <button type="button" className="training-button" onClick={query.reload}>Thử lại</button>
    </div>
  )
}

function PlanStatus({ plan, locked }) {
  if (locked && plan.status === 'ACTIVE') return <span className="training-plans-status">Tạm dừng · Khóa huấn luyện</span>
  const today = getOwnerToday()
  const active = plan.status === 'ACTIVE'
  const label = active && plan.startDate > today ? 'Sắp tới' : active && plan.endDate < today ? 'Đã kết thúc' : plan.statusName || planStatuses[plan.status] || plan.status
  return <span className="training-plans-status" data-active={active && plan.startDate <= today && plan.endDate >= today}>{label}</span>
}

async function requiresRecovery({ id, token, signal }) {
  const history = await getTrainingLockHistory({ id, token, signal })
  const latestLift = Math.max(...history.filter((lock) => lock.liftedAt).map((lock) => clinicalDateTime(lock.liftedAt)))
  if (!Number.isFinite(latestLift)) return false
  let page = 0
  while (true) {
    const plans = await listTrainingPlans({ horseId: id, token, signal, page, size: 100 })
    if (plans.items.some((plan) => clinicalDateTime(plan.createdAt) >= latestLift && clinicalDateTime(plan.closedAt) !== latestLift)) return false
    if (++page >= plans.totalPages) return true
  }
}

function CreatePlan({ token, assignedHorses, reloadHorses, initialHorseId, initialTemplateId = '', onCancel, onSaved, onEditTemplate }) {
  const rules = useTrainingRules()
  const templates = useApiQuery(listTrainingTemplates, token)
  const horses = assignedHorses?.filter(canCreatePlanForHorse)
  const [horseChoice, setHorseChoice] = useState(initialHorseId == null ? '' : String(initialHorseId))
  const [templateId, setTemplateId] = useState(initialTemplateId)
  const [selectionNote, setSelectionNote] = useState('')
  const [custom, setCustom] = useState(false)
  const [startDate, setStartDate] = useState(getOwnerToday)
  const [endDate, setEndDate] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const posting = useRef(false)
  const template = templates.data?.find((item) => String(item.id) === templateId)
  const selectedHorse = horses?.find((horse) => sameTrainingId(horse.id, horseChoice))
  const recovery = useApiQuery(requiresRecovery, token, { id: selectedHorse?.id, enabled: !!selectedHorse })
  const horsePackage = selectedHorse?.servicePackage
  const catalog = useServicePackageCatalog(token, horsePackage === 'BASIC')
  const limits = trainingLimits(horsePackage, catalog.data)
  const eligibleTemplates = selectedHorse && templates.data?.filter(item => canApplyTemplate(item, horsePackage, recovery.data)).sort(compareTemplates)
  const validTemplate = canApplyTemplate(template, horsePackage, recovery.data)
  const incompatibleTargets = validTemplate && !custom && limits.basic
    && (template.heavyPct > 0 || template.sessionsPerWeek > limits.maxSessions)
  const checking = Boolean(recovery.loading || recovery.error || catalog.loading || catalog.error)
  const earliestEndDate = getEarliestTrainingPlanEndDate(startDate)
  const durationHint = `Giáo án cần ít nhất ${MIN_TRAINING_PLAN_DAYS} ngày, tính cả ngày bắt đầu và ngày kết thúc.`

  function chooseHorse(id) {
    const next = horses?.find(horse => sameTrainingId(horse.id, id))
    setHorseChoice(id)
    setCustom(false)
    setSelectionNote('')
    if (template && (!validTemplate || !canApplyTemplate(template, next?.servicePackage))) {
      setTemplateId('')
      if (validTemplate && next?.servicePackage === 'BASIC') setSelectionNote('Đã bỏ mẫu Nâng cao. Ngựa gói Cơ bản chỉ dùng được mẫu Cơ bản.')
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (posting.current || checking || incompatibleTargets) return
    const fields = new FormData(event.currentTarget)
    if (!selectedHorse || !validTemplate || !earliestEndDate || !endDate) {
      setError('Chọn ngựa, mẫu giáo án, ngày bắt đầu và ngày kết thúc.')
      return
    }
    const dateError = trainingPlanDateError(startDate, endDate, getOwnerToday())
    if (dateError) {
      setError(dateError)
      return
    }
    posting.current = true
    setPending(true)
    setError('')
    try {
      const overrides = custom ? readTargets(fields, { ...limits, distanceM: rules.distanceM }) : {}
      checkHeavyPlanAge(selectedHorse.birthDate, startDate, overrides.heavyPct ?? template.heavyPct, rules.minAgeHeavyYears)
      const fitness = await getHorseFitness({ token, id: selectedHorse.id })
      const restriction = trainingRestriction(fitness)
      if (restriction) throw new Error(restriction)
      const result = await createTrainingPlan({
        token,
        body: { ...overrides, horseId: selectedHorse.id, templateId: template.id, startDate, endDate, goal: fields.get('goal').trim() },
      })
      onSaved(result)
    } catch (requestError) {
      if (requestError.status === 409) {
        if (requestError.code === 'INITIAL_PACKAGE_PAYMENT_REQUIRED') chooseHorse('')
        reloadHorses()
      }
      setError(requestError)
    } finally {
      posting.current = false
      setPending(false)
    }
  }

  return (
    <section className="training-panel training-plans-surface" aria-labelledby="create-plan-title">
      <header className="training-plans-heading">
        <div><h2 id="create-plan-title">Tạo giáo án</h2><p>Chọn ngựa phụ trách và mẫu phù hợp với gói của ngựa.</p></div>
        <button type="button" className="training-button" onClick={onCancel} disabled={pending}>Quay lại danh sách</button>
      </header>
      <QueryMessage query={templates} loading="Đang tải giáo án mẫu…" />
      {horses?.length === 0 && <p className="training-plans-empty">Chưa có ngựa phụ trách đã thanh toán gói và đủ điều kiện lập giáo án.</p>}
      <PlanForm error={error} onSubmit={submit} onDraft={() => { if (error) setError('') }}>
        <fieldset disabled={pending}>
          <label className="training-field">
            Ngựa phụ trách
            <PlanControl as="select" name="horseId" required disabled={!horses?.length} value={selectedHorse?.id ?? ''} onChange={event => chooseHorse(event.target.value)}>
              <option value="">Chọn ngựa</option>
              {horses?.map(horse => <option key={horse.id} value={horse.id}
                disabled={!selectedHorse && validTemplate && !canApplyTemplate(template, horse.servicePackage)}>
                {horse.name} ({horse.code}) · {horsePackageLabel(horse.servicePackage)}
              </option>)}
            </PlanControl>
            {!selectedHorse && template?.servicePackage === 'ADVANCED' && <small>Ngựa gói Cơ bản không thể áp dụng mẫu Nâng cao.</small>}
          </label>
          <label className="training-field">
            Mẫu giáo án
            <PlanControl as="select" name="templateId" required value={selectedHorse && validTemplate ? templateId : ''} onChange={(event) => {
              setTemplateId(event.target.value)
              setSelectionNote('')
              setCustom(false)
            }} disabled={!eligibleTemplates?.length || recovery.loading}>
              <option value="">{selectedHorse ? 'Chọn mẫu' : 'Chọn ngựa để xem mẫu phù hợp'}</option>
              {eligibleTemplates?.map(item => <option key={item.id} value={item.id}>
                {item.name} · {item.servicePackageName || packageLabel(item.servicePackage)}{item.recovery && ' · Hồi phục'}
              </option>)}
            </PlanControl>
            {selectionNote && <small role="status">{selectionNote}</small>}
          </label>
          <label className="training-field">
            Ngày bắt đầu
            <PlanControl name="startDate" type="date" required min={getOwnerToday()} value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </label>
          <label className="training-field">
            Ngày kết thúc
            <PlanControl name="endDate" type="date" required value={endDate} onChange={event => setEndDate(event.target.value)} min={earliestEndDate || undefined} aria-describedby="training-plan-duration-hint" />
            <small id="training-plan-duration-hint">{durationHint}</small>
          </label>
          {startDate && endDate && <output className="training-plans-wide">Thời gian đã chọn · {dateLabel(startDate)} – {dateLabel(endDate)}</output>}
          <label className="training-field training-plans-wide">Mục tiêu <PlanControl as="textarea" name="goal" rows="3" maxLength="500" /></label>
        </fieldset>
        <QueryMessage query={recovery} loading="Đang kiểm tra lần gỡ khóa…" />
        <QueryMessage query={catalog} loading="Đang tải giới hạn của gói…" />
        {recovery.data && <p role="status">Giáo án đầu tiên sau khi gỡ khóa phải chọn mẫu hồi phục.</p>}
        {eligibleTemplates?.length === 0 && <p className="training-plans-empty">Không có mẫu giáo án phù hợp.</p>}
        {selectedHorse && validTemplate && (
          <aside className="training-plans-template" aria-label="Thông tin mẫu">
            <h3>Mẫu gốc · {template.name}</h3>
            <TargetSummary data={template} />
            {incompatibleTargets && <p className="training-error" role="alert">Hãy tùy chỉnh mẫu để tập Nhẹ hoặc Vừa và không quá {limits.maxSessions} buổi mỗi tuần.</p>}
            <div><button type="button" className="training-button" disabled={pending || !selectedHorse || checking} onClick={() => { setCustom(!custom); setError('') }}>{custom ? 'Khôi phục mẫu' : 'Tùy chỉnh riêng'}</button></div>
            {custom && <fieldset disabled={pending} key={template.id}>
              <legend>Tùy chỉnh cho {selectedHorse?.name || 'ngựa được chọn'}</legend>
              <TargetFields initial={template} limits={limits} />
            </fieldset>}
          </aside>
        )}
        <PlanError error={error} onEditTemplate={() => onEditTemplate(template.id)} />
        <div className="training-plans-actions">
          <button className="training-button training-button-primary" type="submit" disabled={pending || checking || !selectedHorse || !validTemplate || incompatibleTargets}>{pending ? 'Đang tạo…' : 'Lưu giáo án'}</button>
        </div>
      </PlanForm>
    </section>
  )
}

function PlanSessions({ title, sessions, empty, onSession }) {
  const rules = useTrainingRules()
  return (
    <section className="training-plans-sessions">
      <h3>{title}</h3>
      {sessions.length === 0 ? <p className="training-plans-empty">{empty}</p> : (
        <ul className="training-plans-rows">
          {sessions.map((session) => {
            const { exercise } = readSessionVolume(session)
            const time = sessionTimeRange(session, rules)
            return (
              <li key={session.id}>
                <div>
                  <strong>{dateLabel(session.sessionDate)}{time && <time> · {time}</time>}</strong>
                  <small>{[exerciseLabels[exercise], session.distanceM != null && `${session.distanceM} m`, session.surfaceName, session.intensityName].filter(Boolean).join(' · ')}</small>
                </div>
                <span className="training-plans-status" data-active={session.status === 'DONE'}>{session.statusName || sessionStatuses[session.status] || session.status}</span>
                {onSession && <button type="button" className="training-button" onClick={() => onSession(session.id)} aria-label={`Xem buổi tập ngày ${dateLabel(session.sessionDate)}`}>Xem buổi tập</button>}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function RestorePlan({ token, plan, onCancel, onRestored }) {
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  const posting = useRef(false)
  const earliest = getEarliestTrainingPlanEndDate(startDate)
  const today = getOwnerToday()
  const dateError = trainingPlanDateError(startDate, endDate, today, plan)

  async function submit(event) {
    event.preventDefault()
    if (posting.current || dateError) return
    posting.current = true
    setPending(true)
    setError(null)
    try {
      await restoreTrainingPlan({ id: plan.id, token, body: { startDate, endDate, version: plan.version } })
      onRestored()
    } catch (reason) {
      setError(reason)
    } finally {
      posting.current = false
      setPending(false)
    }
  }

  return <section className="training-panel training-plans-surface" aria-labelledby="restore-plan-title">
    <h2 id="restore-plan-title">Khôi phục giáo án · {plan.horseName}</h2>
    <p>{plan.name || plan.templateName} · {dateLabel(plan.startDate)} – {dateLabel(plan.endDate)}</p>
    <p>Chọn thời gian mới từ hôm nay, tối thiểu {MIN_TRAINING_PLAN_DAYS} ngày tính cả hai ngày đầu và cuối.
      Lịch sử được giữ lại. Các buổi cũ chưa tập sẽ bị hủy và bạn cần xếp lịch mới.</p>
    <PlanForm error={error} onSubmit={submit} onDraft={() => setError(null)}>
      <fieldset disabled={pending}>
        <label className="training-field">Ngày bắt đầu mới
          <PlanControl autoFocus type="date" name="startDate" required min={today} value={startDate}
            onChange={event => setStartDate(event.target.value)} />
        </label>
        <label className="training-field">Ngày kết thúc mới
          <PlanControl type="date" name="endDate" required min={earliest || today} value={endDate}
            onChange={event => setEndDate(event.target.value)} />
          {earliest && <small>Sớm nhất ngày {dateLabel(earliest)}</small>}
        </label>
      </fieldset>
      {startDate && (startDate < today || endDate) && dateError && <p role="alert" className="training-error">{dateError}</p>}
      <PlanError error={error} onReload={onCancel} />
      <div className="training-plans-actions">
        <button className="training-button training-button-primary" type="submit" disabled={pending || Boolean(dateError)}>
          {pending ? 'Đang khôi phục…' : 'Xác nhận khôi phục'}
        </button>
        <button className="training-button" type="button" disabled={pending} onClick={onCancel}>Quay lại</button>
      </div>
    </PlanForm>
  </section>
}

function PlanDetail({ id, token, role, userId, assignedHorses, onBack, onSession, onAddSession, onClosed, onRestored, onDeleted, onUpdated, onHorse }) {
  const rules = useTrainingRules()
  const [editing, setEditing] = useState(false)
  const [restoring, setRestoring] = useState(null)
  const [confirmClose, setConfirmClose] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const posting = useRef(false)
  const detail = useApiQuery(getTrainingPlan, token, { id, keepPreviousData: true })
  const plan = detail.data
  const planName = plan?.name || plan?.templateName
  const templates = useApiQuery(listTrainingTemplates, token, {
    enabled: Boolean(plan?.customized && plan.templateId && ['HEAD_TRAINER', 'VETERINARIAN', 'CLUB_MANAGER'].includes(role)),
  })
  const source = templates.data?.find(item => sameTrainingId(item.id, plan.templateId))
  const canManage = canManageTrainingPlan(plan, role, userId)
  const canClose = canCloseTrainingPlan(plan, role, userId)
  const canRestore = canRestoreTrainingPlan(plan, role, userId, assignedHorses)
  const inProgress = plan?.sessions?.some(session => session.status === 'IN_PROGRESS')
  const today = getOwnerToday()
  const showScheduleAction = Boolean(onAddSession) && canScheduleTrainingSession(plan, role, userId, today, undefined, rules)
  const checkHealth = showScheduleAction || canManage || canRestore
  const fitness = useApiQuery(getHorseFitness, token, { id: plan?.horseId, enabled: checkHealth, keepPreviousData: true })
  useTrainingRefresh(() => {
    if (!checkHealth) return
    if (!detail.loading) detail.reload()
    if (!fitness.loading) fitness.reload()
  }, checkHealth)
  const mayEdit = canManage && fitness.data && !fitness.data.trainingLocked
  const restriction = fitness.data ? trainingRestriction(fitness.data, 'LIGHT', 'chooseDate') : ''

  async function close() {
    if (!canClose || posting.current) return
    posting.current = true
    setPending(true)
    setError('')
    try {
      await closeTrainingPlan({ token, id })
      setConfirmClose(false)
      detail.reload()
      onClosed()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      posting.current = false
      setPending(false)
    }
  }

  if (restoring) {
    const reload = () => { setRestoring(null); detail.reload() }
    return <RestorePlan token={token} plan={restoring} onCancel={reload} onRestored={() => { reload(); onRestored() }} />
  }

  if (editing && mayEdit) {
    const reload = () => { setEditing(false); detail.reload() }
    return <section className="training-panel training-plans-surface">
      <PlanEditor token={token} editingPlan initial={plan} onCancel={() => setEditing(false)}
        onSaved={() => { reload(); onUpdated() }} onReload={reload} />
    </section>
  }

  const isUpcoming = (session) => session.status === 'IN_PROGRESS'
    || (['PLANNED', 'BLOCKED'].includes(session.status) && session.sessionDate >= today)
  const upcoming = plan?.sessions?.filter(isUpcoming) ?? []
  const history = plan?.sessions?.filter((session) => !isUpcoming(session)) ?? []
  const current = plan?.sessions?.filter(s => s.status !== 'CANCELED' && s.sessionDate >= plan.startDate && s.sessionDate <= plan.endDate) ?? []
  const completedCount = current.filter(s => s.status === 'DONE').length
  const plannedCount = current.length

  return (
    <section className="training-panel training-plans-surface" aria-labelledby="plan-detail-title">
      <header className="training-plans-heading">
        <div>
          <h2 id="plan-detail-title">{plan?.horseName || 'Chi tiết giáo án'}</h2>
          {plan && <ServicePackageBadge full={role !== 'HEAD_TRAINER'} code={plan.horseServicePackage} label={plan.horseServicePackageLabel} fallback="Chưa rõ gói" />}
          {planName && <p>{planName}</p>}
        </div>
        <button type="button" className="training-button" onClick={onBack} disabled={pending}>Quay lại danh sách</button>
      </header>
      <QueryMessage query={detail} loading="Đang tải chi tiết giáo án…" />
      {plan && (
        <>
          <div className="training-plans-summary">
            <dl>
              <div><dt>Thời gian</dt><dd>{dateLabel(plan.startDate)} – {dateLabel(plan.endDate)}</dd></div>
              <div><dt>HLV phụ trách</dt><dd>{plan.trainerName || '—'}</dd></div>
              <div><dt>Trạng thái</dt><dd><PlanStatus plan={plan} locked={fitness.data?.trainingLocked} /></dd></div>
              <div><dt>Tiến độ</dt><dd>{plannedCount ? `${completedCount} / ${plannedCount} buổi hoàn thành` : 'Chưa xếp buổi tập'}</dd></div>
              {plan.goal && <div className="training-plans-wide"><dt>Mục tiêu</dt><dd>{plan.goal}</dd></div>}
            </dl>
            {plan.customized && <h3>Tùy chỉnh cho {plan.horseName}</h3>}
            <TargetSummary data={plan} />
            {plan.customized && plan.templateName && (source ? (
              <details className="training-source-template">
                <summary>Mẫu gốc · {plan.templateName}</summary>
                <p>Thông số hiện tại của mẫu</p>
                <TargetSummary data={source} />
              </details>
            ) : <p>Mẫu gốc · {plan.templateName}</p>)}
            <QueryMessage query={templates} loading="Đang tải mẫu gốc…" />
            <div className="training-plans-actions">
              {mayEdit && plan.endDate >= today && plan.version != null && !confirmClose &&
                <button type="button" className="training-button" onClick={() => setEditing(true)}>Sửa giáo án</button>}
              {showScheduleAction && <button type="button" className="training-button training-button-primary" onClick={() => onAddSession(plan)} disabled={pending || !fitness.data || Boolean(restriction)}>Thêm buổi tập</button>}
              {onHorse && <button type="button" className="training-button" onClick={() => onHorse(plan.horseId)} disabled={pending}>Xem thể trạng</button>}
              {canRestore && <button type="button" className="training-button training-button-primary"
                disabled={pending || inProgress || !fitness.data || Boolean(restriction) || plan.version == null}
                onClick={() => { setError(''); setRestoring(plan) }}>Khôi phục giáo án</button>}
              {!confirmClose && (canRestore || (canManage && plan.sessions?.length === 0)) &&
                <DeleteTrainerRecord label="Xóa giáo án" subject={planName + ' · ' + plan.horseName} token={token} id={id}
                  explanation={plan.sessions?.length ? 'Giữ lại lịch sử tập và sinh hiệu. Các buổi cũ chưa tập sẽ bị hủy.' : undefined}
                  remove={deleteTrainingPlan} onDeleted={onDeleted} disabled={pending || inProgress} />}
              {canClose && !confirmClose && <button type="button" className="training-button" onClick={() => setConfirmClose(true)}>Đóng giáo án</button>}
            </div>
          </div>
          {canManage && plan.sessions?.length > 0 && !confirmClose && <p>Đóng giáo án trước khi xóa. Lịch sử các buổi tập sẽ được giữ lại.</p>}
          {canRestore && inProgress && <p role="alert" className="training-error">Cần kết thúc hoặc hủy buổi đang tập trước khi xóa hoặc khôi phục giáo án.</p>}
          {checkHealth && <QueryMessage query={fitness} loading="Đang kiểm tra điều kiện tập…" />}
          {restriction && <p className="training-error" role="alert">{restriction}</p>}
          {canClose && confirmClose && (
            <div className="training-plans-confirm" role="group" aria-label="Xác nhận đóng giáo án">
              <p>Các buổi chưa tập từ ngày mai sẽ bị hủy.</p>
              <div className="training-plans-actions">
                <button type="button" className="training-button training-button-primary" onClick={close} disabled={pending}>{pending ? 'Đang đóng…' : 'Xác nhận đóng'}</button>
                <button type="button" className="training-button" onClick={() => { setConfirmClose(false); setError('') }} disabled={pending}>Giữ giáo án</button>
              </div>
            </div>
          )}
          {error && <p className="training-error" role="alert">{error}</p>}
          <PlanSessions title="Lịch sắp tới" sessions={upcoming} empty="Chưa có buổi tập sắp tới." onSession={onSession} />
          <PlanSessions title="Lịch sử buổi tập" sessions={history} empty="Chưa có buổi tập trong lịch sử." onSession={onSession} />
        </>
      )}
    </section>
  )
}

export default function TrainingPlans({ token, role, userId, filterTrainerId, assignedHorses, reloadHorses, availableHorses, initialCreateHorseId, ownerHorse, selectedPlanId, onPlanChange, onSession, onAddSession, onHorse, refreshKey = 0 }) {
  const owner = role === 'HORSE_OWNER'
  const trainer = role === 'HEAD_TRAINER'
  const [status, setStatus] = useState('')
  const [editTemplateId, setEditTemplateId] = useState(null)
  const [filterHorseId, setFilterHorseId] = useState('')
  const [page, setPage] = useState(0)
  const [localPlanId, setLocalPlanId] = useState(null)
  const [showTemplates, setShowTemplates] = useState(false)
  const [creating, setCreating] = useState(trainer && initialCreateHorseId != null ? { horseId: initialCreateHorseId } : null)
  const [notice, setNotice] = useState('')
  const [notes, setNotes] = useState([])
  const planId = selectedPlanId === undefined ? localPlanId : selectedPlanId
  const setPlanId = onPlanChange || setLocalPlanId
  const horseId = ownerHorse?.apiId ?? filterHorseId
  const request = useCallback(
    (options) => listTrainingPlans({ ...options, horseId, trainerId: filterTrainerId, status }),
    [horseId, filterTrainerId, status],
  )
  const plans = useApiQuery(request, token, { enabled: Boolean(!showTemplates && !creating && !planId && (!owner || horseId)), page, size: 12, keepPreviousData: true })
  const showingList = trainer && !showTemplates && !creating && !planId
  useTrainingRefresh(() => {
    if (showingList && !plans.loading) {
      plans.reload()
      reloadHorses?.()
    }
  }, showingList)

  function openCreate(templateId) {
    reloadHorses()
    setEditTemplateId(null)
    setCreating({ templateId })
  }

  function back() {
    setPlanId(null)
    setCreating(null)
    setNotice('')
    setNotes([])
  }

  function created(plan) {
    setCreating(null)
    setShowTemplates(false)
    setPlanId(plan.id)
    setNotice('Đã tạo giáo án.')
    setNotes(plan.notes || [])
    plans.reload()
  }

  return (
    <div className="training-plans">
      {!creating && planId == null && (trainer || role === 'CLUB_MANAGER' || role === 'VETERINARIAN') && (
        <nav className="training-plans-actions" aria-label="Loại giáo án">
          <button className={`training-button ${!showTemplates ? 'training-button-primary' : ''}`} aria-pressed={!showTemplates} onClick={() => setShowTemplates(false)}>Giáo án của ngựa</button>
          <button className={`training-button ${showTemplates ? 'training-button-primary' : ''}`} aria-pressed={showTemplates} onClick={() => { setEditTemplateId(null); setShowTemplates(true) }}>Mẫu giáo án</button>
        </nav>
      )}
      {notice && <div className="training-notice" role="status"><p>{notice}</p>{notes.map((note) => <p key={note}>{note}</p>)}</div>}
      {creating ? <CreatePlan initialTemplateId={creating.templateId} token={token} assignedHorses={assignedHorses} reloadHorses={reloadHorses} initialHorseId={creating.horseId}
        onEditTemplate={id => { setEditTemplateId(id); setCreating(null); setShowTemplates(true) }} onCancel={back} onSaved={created} /> : planId != null ? (
        <PlanDetail
          key={`${planId}:${refreshKey}`}
          id={planId}
          assignedHorses={assignedHorses}
          token={token}
          role={role}
          userId={userId}
          onBack={back}
          onSession={onSession}
          onAddSession={onAddSession}
          onHorse={onHorse}
          onUpdated={() => { setNotice('Đã cập nhật giáo án.'); setNotes([]); plans.reload() }}
          onClosed={() => { setNotice('Đã đóng giáo án.'); setNotes([]); plans.reload() }}
          onRestored={() => { setStatus(''); setPage(0); setNotice('Đã khôi phục giáo án. Bạn có thể xếp lịch tập mới.'); setNotes([]); plans.reload() }}
          onDeleted={() => { back(); setPage(0); setNotice('Đã xóa giáo án.'); plans.reload() }}
        />
      ) : showTemplates ? (
        <TrainingTemplates userId={userId} token={token} trainer={trainer} editId={editTemplateId}
          onApply={id => openCreate(String(id))} />
      ) : (
        <section className="training-panel training-plans-surface" aria-labelledby="training-plans-title">
          <header className="training-plans-heading">
            <div><h2 id="training-plans-title">{owner ? 'Giáo án của ' + ownerHorse.name : 'Danh sách giáo án'}</h2>
              {owner ? <ServicePackageBadge full code={ownerHorse.servicePackage} fallback="Chưa rõ gói" /> : <p>Lịch tập và tiến độ của từng ngựa.</p>}
            </div>
            {trainer && <button type="button" className="training-button training-button-primary" onClick={() => openCreate()}>Tạo giáo án</button>}
          </header>
          <div className="training-plans-filters">
            {trainer && availableHorses?.length > 0 && <label className="training-field">Ngựa
              <select value={filterHorseId} onChange={(event) => { setFilterHorseId(event.target.value); setPage(0) }}>
                <option value="">{filterTrainerId != null ? 'Tất cả ngựa tôi phụ trách' : 'Tất cả ngựa trong CLB'}</option>
                {availableHorses.map((horse) => <option key={horse.id} value={horse.id}>{horse.name} · {horse.code} · {horsePackageLabel(horse.servicePackage)}</option>)}
              </select>
            </label>}
            {(!owner || horseId) && (
              <>
                <label className="training-field">
                  Trạng thái giáo án
                  <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0) }}>
                    <option value="">Tất cả trạng thái</option>
                    {Object.entries(planStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              </>
            )}
          </div>
          <QueryMessage query={plans} loading="Đang tải giáo án…" />
          {plans.data?.items?.length === 0 && <div className="training-plans-empty">
            <p>{!status && owner ? 'Ngựa chưa có giáo án huấn luyện.' : 'Không có giáo án phù hợp.'}</p>
            {(status || filterHorseId) && <button type="button" className="training-button" onClick={() => { setStatus(''); setFilterHorseId(''); setPage(0) }}>Xóa bộ lọc</button>}
          </div>}
          {plans.data?.items?.length > 0 && (
            <ul className="training-plans-rows">
              {plans.data.items.map((plan) => (
                <li key={plan.id}>
                  <div><strong>{owner ? plan.name || plan.templateName || plan.horseName : plan.horseName}</strong>
                    {!owner && <>
                      <small>{[plan.horseCode, plan.name || plan.templateName].filter(Boolean).join(' · ')}</small>
                      <ServicePackageBadge full={!trainer} code={plan.horseServicePackage} label={plan.horseServicePackageLabel} fallback="Chưa rõ gói" />
                    </>}
                  </div>
                  <span>{dateLabel(plan.startDate)} – {dateLabel(plan.endDate)}</span>
                  <PlanStatus plan={plan} locked={availableHorses?.find(h => sameTrainingId(h.id, plan.horseId))?.trainingLocked} />
                  <button type="button" className="training-button" onClick={() => setPlanId(plan.id)} aria-label={`Xem giáo án ${plan.horseName}`}>Xem giáo án</button>
                </li>
              ))}
            </ul>
          )}
          {plans.data?.totalPages > 1 && (
            <nav className="training-plans-pagination" aria-label="Phân trang giáo án">
              <button type="button" className="training-button" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</button>
              <span>Trang {page + 1} / {plans.data.totalPages}</span>
              <button type="button" className="training-button" disabled={page + 1 >= plans.data.totalPages} onClick={() => setPage(page + 1)}>Trang sau</button>
            </nav>
          )}
        </section>
      )}
    </div>
  )
}
