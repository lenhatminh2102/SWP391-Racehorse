import { useState } from 'react'
import { createTrainingTemplate, listTrainingTemplates, updateTrainingPlan, updateTrainingTemplate } from '../../../api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { compareTemplates, phases, readTargets } from './planTargets.js'
import { PlanControl, PlanForm, PlanError, TargetFields, TargetSummary } from './PlanFields.jsx'
import { formatDate } from './sessionFormat.js'
import { getEarliestTrainingPlanEndDate } from './trainingRules.js'

export function PlanEditor({ token, initial, editingPlan = false, onCancel, onSaved, onReload, onDraft }) {
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const editing = initial.id != null
  const [endDate, setEndDate] = useState(initial.endDate)
  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    try {
      const body = readTargets(form, !editingPlan)
      if (editing) body.version = initial.version
      if (editingPlan) {
        body.endDate = form.get('endDate')
        body.goal = form.get('goal').trim()
      } else body.phase = form.get('phase')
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
        {editingPlan && <p>{phases[initial.phase]} · {formatDate(initial.startDate)} – {formatDate(endDate)} · Các buổi đã xếp được giữ nguyên.</p>}
        {!editingPlan && editing && <p>Thay đổi mẫu chỉ áp dụng cho giáo án tạo sau khi lưu.</p>}
      </div>
    </header>
    <fieldset disabled={pending}>
      <TargetFields initial={initial} template={!editingPlan} editingPlan={editingPlan} />
      {editingPlan && <>
        <label className="training-field">Ngày kết thúc
          <PlanControl type="date" name="endDate" min={getEarliestTrainingPlanEndDate(initial.startDate)} value={endDate} onChange={event => setEndDate(event.target.value)} required />
        </label>
        <label className="training-field training-plans-wide">Mục tiêu
          <PlanControl as="textarea" name="goal" rows="3" maxLength={500} defaultValue={initial.goal || ''} />
        </label>
      </>}
    </fieldset>
    <PlanError error={error} onReload={onReload} />
    <div className="training-plans-actions">
      <button type="button" className="training-button" disabled={pending} onClick={onCancel}>Hủy</button>
      <button className="training-button training-button-primary" disabled={pending}>{pending ? 'Đang lưu…' : editingPlan ? 'Lưu giáo án' : 'Lưu mẫu'}</button>
    </div>
  </PlanForm>
}

export default function TrainingTemplates({ token, trainer, userId, onApply }) {
  const templates = useApiQuery(listTrainingTemplates, token)
  const draftKey = 'training.template.' + userId
  const [draft, setDraft] = useState(() => {
    if (!trainer || userId == null) return null
    try { return JSON.parse(sessionStorage.getItem(draftKey)) } catch { return null }
  })
  function remember(next) {
    setDraft(next)
    if (userId == null) return
    try {
      if (next) sessionStorage.setItem(draftKey, JSON.stringify(next))
      else sessionStorage.removeItem(draftKey)
    } catch { /* Storage disabled. The open editor still keeps its values. */ }
  }
  const [search, setSearch] = useState('')
  const [phase, setPhase] = useState('')
  const [notice, setNotice] = useState('')
  const rows = templates.data?.filter((item) => (!phase || item.phase === phase)
    && item.name.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi'))).sort(compareTemplates)
  function refresh(saved) {
    remember(null)
    setNotice(saved ? `Đã lưu mẫu “${saved.name}”.` : '')
    templates.reload()
  }

  if (draft) return <section className="training-panel training-plans-surface">
    <PlanEditor token={token} initial={draft} onDraft={form => remember({ id: draft.id, version: draft.version, ...Object.fromEntries(new FormData(form)) })}
      onCancel={() => remember(null)} onSaved={refresh} onReload={() => refresh()} />
  </section>

  return <section className="training-panel training-plans-surface">
    <header className="training-plans-heading">
      <div><h2>Mẫu giáo án</h2><p>Chọn một mẫu để xem thông số hoặc áp dụng cho từng ngựa.</p></div>
      {trainer && <button className="training-button training-button-primary" onClick={() => remember({})}>Tạo mẫu</button>}
    </header>
    {notice && <p className="training-notice" role="status">{notice}</p>}
    <div className="training-plans-filters">
      <label className="training-field">Tên mẫu<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label className="training-field">Giai đoạn<select value={phase} onChange={e => setPhase(e.target.value)}>
        <option value="">Tất cả giai đoạn</option>
        {Object.entries(phases).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
    </div>
    {templates.error && <div className="training-error" role="alert">{templates.error.message} <button className="training-button" onClick={templates.reload}>Thử lại</button></div>}
    {templates.loading && <p role="status">Đang tải mẫu…</p>}
    {rows?.length === 0 && <p>{templates.data.length ? 'Không có mẫu phù hợp.' : 'Chưa có mẫu giáo án.'}</p>}
    <div className="training-template-grid">
      {rows?.map(item => <article className="training-plans-template" key={item.id}>
        <div><small>{phases[item.phase]} · {item.createdByName || 'Hệ thống'}</small><h3>{item.name}</h3></div>
        <TargetSummary data={item} />
        {trainer && <div className="training-plans-actions">
          <button className="training-button training-button-primary" onClick={() => onApply(item.id)}>Áp dụng cho ngựa</button>
          <button className="training-button" onClick={() => remember({ ...item, id: undefined, name: '' })}>Sao chép mẫu</button>
          {item.editable && <button className="training-button" onClick={() => remember(item)}>Sửa mẫu</button>}
        </div>}
      </article>)}
    </div>
  </section>
}
