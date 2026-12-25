import DeleteTrainerRecord from './DeleteTrainerRecord.jsx'
import { deleteTrainingTemplate } from '../../../client-api/trainingService.js'
import { useCallback, useState } from 'react'
import { createTrainingTemplate, listTrainingTemplates, updateTrainingPlan, updateTrainingTemplate } from '../../../client-api/trainingService.js'
import { getHorse } from '../../../client-api/horseService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import useServicePackageCatalog from '../../hooks/useServicePackageCatalog.js'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import { checkHeavyPlanAge, compareTemplates, horsePackageLabel, packageCodes, readTargets, readTemplate, trainingLimits } from './planTargets.js'
import { PackageOptions, PlanControl, PlanForm, PlanError, TargetFields, TargetSummary } from './PlanFields.jsx'
import { formatDate } from './sessionFormat.js'
import { getEarliestTrainingPlanEndDate } from './trainingRules.js'
import { useTrainingRules } from './trainingConfig.js'

export function PlanEditor({ token, initial, editingPlan = false, onCancel, onSaved, onReload, onDraft }) {
  const { distanceM, minAgeHeavyYears } = useTrainingRules()
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const editing = initial.id != null
  const [endDate, setEndDate] = useState(initial.endDate)
  const [servicePackage, setServicePackage] = useState(editingPlan ? initial.horseServicePackage : initial.servicePackage)
  const catalog = useServicePackageCatalog(token, servicePackage === 'BASIC')
  const limits = trainingLimits(servicePackage, catalog.data)
  async function submit(event) {
    event.preventDefault()
    if (pending || catalog.loading || catalog.error) return
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    try {
      const body = editingPlan ? readTargets(form, { ...limits, distanceM, includeAge: false }) : readTemplate(form, catalog.data, distanceM)
      if (editing) body.version = initial.version
      if (editingPlan) {
        if (body.heavyPct > 0) {
          const horse = await getHorse({ token, id: initial.horseId })
          checkHeavyPlanAge(horse.birthDate, initial.startDate, body.heavyPct, minAgeHeavyYears)
        }
        body.endDate = form.get('endDate')
        body.goal = form.get('goal').trim()
      }
      const save = editingPlan ? updateTrainingPlan : editing ? updateTrainingTemplate : createTrainingTemplate
      onSaved(await save({ token, id: initial.id, body }))
    } catch (failure) {
      setError(failure)
    } finally {
      setPending(false)
    }
  }

  return <PlanForm error={error} onSubmit={submit} onDraft={form => {
    if (error && !error.code?.endsWith('VERSION_CONFLICT')) setError(null)
    onDraft?.(form)
  }}>
    <header className="training-plans-heading">
      <div>
        <h2>{editingPlan ? 'Sửa giáo án của ' + initial.horseName : editing ? 'Sửa mẫu giáo án' : 'Tạo mẫu giáo án'}</h2>
        {editingPlan && <p>{horsePackageLabel(servicePackage)} · {formatDate(initial.startDate)} – {formatDate(endDate)} · Các buổi đã xếp được giữ nguyên.</p>}
        {!editingPlan && editing && <p>Thay đổi mẫu chỉ áp dụng cho giáo án tạo sau khi lưu.</p>}
      </div>
    </header>
    <fieldset disabled={pending}>
      <TargetFields initial={initial} limits={limits} awaitingLimits={catalog.loading || Boolean(catalog.error)}
        onPackageChange={editingPlan ? undefined : setServicePackage} editingPlan={editingPlan} />
      {editingPlan && <>
        <label className="training-field">Ngày kết thúc
          <PlanControl type="date" name="endDate" min={getEarliestTrainingPlanEndDate(initial.startDate)} value={endDate} onChange={event => setEndDate(event.target.value)} required />
        </label>
        <label className="training-field training-plans-wide">Mục tiêu
          <PlanControl as="textarea" name="goal" rows="3" maxLength={500} defaultValue={initial.goal || ''} />
        </label>
      </>}
    </fieldset>
    {catalog.error && <div className="training-error" role="alert">Chưa tải được giới hạn số buổi của gói. <button type="button" className="training-button" onClick={catalog.reload}>Thử lại</button></div>}
    <PlanError error={error} onReload={onReload} />
    <div className="training-plans-actions">
      <button type="button" className="training-button" disabled={pending} onClick={onCancel}>Hủy</button>
      <button className="training-button training-button-primary" disabled={pending || catalog.loading || Boolean(catalog.error)}>{pending ? 'Đang lưu…' : editingPlan ? 'Lưu giáo án' : 'Lưu mẫu'}</button>
    </div>
  </PlanForm>
}

export default function TrainingTemplates({ token, trainer, userId, onApply, editId }) {
  const [filter, setFilter] = useState('')
  const servicePackage = packageCodes.includes(filter) ? filter : ''
  const request = useCallback(options => listTrainingTemplates({ ...options, servicePackage }), [servicePackage])
  const templates = useApiQuery(request, token)
  const [requestedId, setRequestedId] = useState(editId)
  const draftKey = 'training.template.' + userId
  const [localDraft, setDraft] = useState(() => {
    if (!trainer || userId == null || editId) return null
    try { return JSON.parse(sessionStorage.getItem(draftKey)) } catch { return null }
  })
  const draft = localDraft || templates.data?.find(item => item.editable && item.id === requestedId)
  function remember(next) {
    setRequestedId(null)
    setDraft(next)
    if (userId == null) return
    try {
      if (next) sessionStorage.setItem(draftKey, JSON.stringify(next))
      else sessionStorage.removeItem(draftKey)
    } catch { /* Storage disabled. The open editor still keeps its values. */ }
  }
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const rows = templates.data?.filter((item) => (filter !== 'unassigned' || !item.servicePackage)
    && item.name.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi'))).sort(compareTemplates)
  function refresh(saved) {
    remember(null)
    if (saved && filter && saved.servicePackage !== filter) setFilter(saved.servicePackage)
    setNotice(saved ? `Đã lưu mẫu “${saved.name}”.` : '')
    templates.reload()
  }

  if (draft) return <section className="training-panel training-plans-surface">
    <PlanEditor token={token} initial={draft} onDraft={form => {
      const fields = new FormData(form)
      remember({ id: draft.id, version: draft.version, ...Object.fromEntries(fields), recovery: fields.has('recovery') })
    }}
      onCancel={() => remember(null)} onSaved={refresh} onReload={() => refresh()} />
  </section>

  return <section className="training-panel training-plans-surface">
    <header className="training-plans-heading">
      <div><h2>Mẫu giáo án</h2><p>Chọn một mẫu để xem thông số hoặc áp dụng cho từng ngựa.</p></div>
      {trainer && <button className="training-button training-button-primary" onClick={() => remember({ servicePackage })}>Tạo mẫu</button>}
    </header>
    {notice && <p className="training-notice" role="status">{notice}</p>}
    <div className="training-plans-filters">
      <label className="training-field">Tên mẫu<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label className="training-field">Gói dịch vụ<select value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">Tất cả gói</option>
        <PackageOptions />
        <option value="unassigned">Chưa chọn gói</option>
      </select></label>
    </div>
    {templates.error && <div className="training-error" role="alert">{templates.error.message} <button className="training-button" onClick={templates.reload}>Thử lại</button></div>}
    {templates.loading && <p role="status">Đang tải mẫu…</p>}
    {trainer && rows?.some(item => !item.servicePackage) && <p className="training-plans-empty">
      Mẫu chưa chọn gói cần được cập nhật trong thư viện trước khi áp dụng.
    </p>}
    {rows?.length === 0 && <p>{filter || search ? 'Không có mẫu phù hợp.' : 'Chưa có mẫu giáo án.'}</p>}
    <div className="training-template-grid">
      {rows?.map(item => <article className="training-plans-template" key={item.id}>
        <div>
          <ServicePackageBadge full code={item.servicePackage} label={item.servicePackageName} fallback={<strong>Chưa chọn gói</strong>} />
          {item.recovery && <span className="training-plans-status">Mẫu hồi phục</span>}
          <h3>{item.name}</h3><small>{item.createdByName || 'Hệ thống'}</small>
        </div>
        <TargetSummary data={item} />
        {trainer && <div className="training-plans-actions">
          {item.servicePackage
            ? <button className="training-button training-button-primary" onClick={() => onApply(item.id)}>Áp dụng cho ngựa</button>
            : item.editable && <button className="training-button training-button-primary" onClick={() => remember(item)}>Chọn gói cho mẫu</button>}
          <button className="training-button" onClick={() => remember({ ...item, id: undefined, name: '' })}>Sao chép mẫu</button>
          {!item.systemDefault && item.createdById != null && String(item.createdById) === String(userId) &&
            <DeleteTrainerRecord label="Xóa mẫu" subject={item.name} id={item.id} token={token}
              remove={deleteTrainingTemplate} onDeleted={() => { templates.reload(); setNotice('Đã xóa mẫu giáo án.') }} />}
          {item.editable && item.servicePackage && <button className="training-button" onClick={() => remember(item)}>Sửa mẫu</button>}
        </div>}
      </article>)}
    </div>
  </section>
}
