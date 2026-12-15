import { useRef, useState } from 'react'
import { apiAssetUrl } from '../../../api/apiClient.js'
import { getIncident, listIncidents, listReportableHorses, reportIncident, updateIncident } from '../../../api/incidentService.js'
import { VetDialog, VetPagination } from '../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import { medicalPaths, readMedicalId } from '../../routes/workspaceRoutes.js'
import ClinicalExamForm from './ClinicalExamForm.jsx'
import MedicalNotices, { OpenedNotice } from './MedicalNotices.jsx'
import { LockImpact, MedicalError, QueryNotice } from './MedicalFeedback.jsx'
import '../../pages/veterinarian/MedicalRecords/MedicalWorkspace.css'

const types = {
  OFF_FEED: 'Bỏ ăn', COLIC_SIGNS: 'Dấu hiệu đau bụng', FEVER: 'Sốt',
  HOOF_SCRATCH: 'Trầy móng', LAMENESS: 'Què chân', OTHER: 'Khác',
}

function ReportForm({ token, onClose, onSaved, onRefresh }) {
  const horses = useApiQuery(listReportableHorses, token)
  const [type, setType] = useState('')
  const [hasPhotos, setHasPhotos] = useState(false)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const sending = useRef(false)

  async function submit(event) {
    event.preventDefault()
    if (sending.current || uncertain) return
    const fields = new FormData(event.currentTarget)
    const photos = fields.getAll('photos').filter((file) => file.name)
    const description = fields.get('description').trim()
    if ((!photos.length || !type || type === 'OTHER') && !description) return setError(new Error('Nhập mô tả tình trạng của ngựa.'))
    if (photos.length > 5 || photos.some((file) => !['image/jpeg', 'image/png'].includes(file.type)
        || file.size < 1 || file.size > 5 * 1024 * 1024)) {
      return setError(new Error('Chọn 1–5 ảnh JPG hoặc PNG, mỗi ảnh tối đa 5 MB.'))
    }
    let body = { horseId: Number(fields.get('horseId')), description, ...(type && { incidentType: type }) }
    if (photos.length) {
      body = new FormData()
      body.set('horseId', fields.get('horseId'))
      body.set('incidentType', type || 'OTHER')
      body.set('description', description)
      photos.forEach((photo) => body.append('photos', photo))
    }
    sending.current = true
    setPending(true)
    setError(null)
    try {
      onSaved(await reportIncident({ token, body }))
    } catch (requestError) {
      setError(requestError)
      if (!requestError.status || requestError.status >= 500) {
        setUncertain(true)
        onRefresh()
      }
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  function close() {
    if (!sending.current) onClose()
  }

  return <VetDialog title="Báo sự cố chuồng trại" onClose={close}>
    <form onSubmit={submit}>
      <QueryNotice query={horses} empty={!horses.data?.length && 'Chưa có ngựa được giao.'} />
      <fieldset className="vet-medical-form" disabled={pending || uncertain || !horses.data?.length}>
        <label className="vet-field">Ngựa<select name="horseId" defaultValue="" required>
          <option value="">Chọn ngựa</option>{horses.data?.map((horse) => <option key={horse.id} value={horse.id}>
            {horse.name} · {horse.code} · Ô {horse.stallCode}
          </option>)}
        </select></label>
        <label className="vet-field">Loại sự cố<select value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">Chưa xác định</option>{Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="vet-field">Mô tả<textarea name="description" rows={3} required={!hasPhotos || !type || type === 'OTHER'} maxLength={1000} /></label>
        <label className="vet-field">Ảnh nếu có (tối đa 5 ảnh JPG/PNG, 5 MB mỗi ảnh)<input name="photos" type="file" accept="image/jpeg,image/png" multiple onChange={(event) => setHasPhotos(event.target.files.length > 0)} /></label>
      </fieldset>
      <MedicalError error={error} />
      {uncertain && <p role="alert">Kiểm tra danh sách sự cố trước khi gửi lại.</p>}
      <div className="vet-actions">
        <button type="button" className="vet-button" disabled={pending} onClick={close}>Quay lại</button>
        <button type="submit" className="vet-button vet-primary" disabled={pending || uncertain || !horses.data?.length}>{pending ? 'Đang gửi…' : 'Gửi báo cáo'}</button>
      </div>
    </form>
  </VetDialog>
}

function IncidentDetail({ user, token, id, detail, onRefresh }) {
  const incident = detail.data
  const [action, setAction] = useState('')
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState(null)
  const sending = useRef(false)
  const vet = user.role === 'VETERINARIAN'
  const assigned = vet && incident?.status === 'IN_PROGRESS' && incident.handledById != null
    && String(incident.handledById) === String(user.id)
  const ready = !detail.loading && !detail.error && !pending
  const historyPath = vet ? medicalPaths.health : user.role === 'HEAD_TRAINER' ? '/training/health' : '/manager/health'

  function refresh() {
    detail.reload()
    onRefresh()
  }

  async function process(action, body) {
    if (sending.current || !ready) return
    sending.current = true
    setPending(true)
    setError(null)
    try {
      await updateIncident({ id, token, action, body })
      setAction(action === 'acknowledge' ? 'exam' : '')
    } catch (requestError) {
      setError(requestError)
    } finally {
      refresh()
      sending.current = false
      setPending(false)
    }
  }

  return <section className="vet-panel">
    <header className="vet-panel-header"><h2>{incident ? incident.typeLabel + ' · ' + incident.horseName : 'Chi tiết sự cố'}</h2></header>
    <div className="vet-medical-stack">
      <QueryNotice query={detail} />
      {incident && <>
        {(vet || user.role === 'GROOM') && String(incident.id) === new URLSearchParams(window.location.search).get('incidentId') && <OpenedNotice token={token} />}
        <p>{[incident.horseCode, incident.stallCode, incident.statusLabel].filter(Boolean).join(' · ')} {incident.urgent && <strong>· Khẩn</strong>}</p>
        <p>{incident.description}</p>
        <p>Người báo: {incident.reportedByName} · {incident.reportedAt?.replace('T', ' ').slice(0, 16)}</p>
        {incident.handledByName && <p>Tiếp nhận: {incident.handledByName} · {incident.handledAt?.replace('T', ' ').slice(0, 16)}</p>}
        {vet && incident.status === 'IN_PROGRESS' && !assigned && <p className="vet-medical-muted">Ca do {incident.handledByName || 'bác sĩ khác'} phụ trách. Bạn chỉ có quyền xem.</p>}
        {incident.handlingNote && <p className="vet-message">{incident.handlingNote}</p>}
        <div className="vet-incident-photos">
          {incident.photos?.map((photo, index) => {
            const url = apiAssetUrl(photo)
            return url && <a key={index} href={url} target="_blank" rel="noreferrer"><img src={url} loading="lazy" alt={`Ảnh sự cố ${index + 1}`} /></a>
          })}
        </div>
        <MedicalError error={error} />
        {result?.exam && <p role="status">Đã lưu bệnh án #{result.exam.id} và đóng sự cố.</p>}
        <LockImpact result={result?.lock} />
        <div className="vet-actions">
          {vet && incident.status === 'OPEN' && <button className="vet-button vet-primary" type="button" disabled={!ready} onClick={() => process('acknowledge')}>Tiếp nhận</button>}
          {assigned && <>
            <button className="vet-button vet-primary" type="button" disabled={!ready} onClick={() => setAction('exam')}>Lập bệnh án</button>
            <button className="vet-button" type="button" disabled={!ready} onClick={() => setAction('close')}>Đóng kèm ghi chú</button>
          </>}
          {incident.status === 'CLOSED' && user.role !== 'GROOM' && <a className="vet-button" href={`${historyPath}?horseId=${incident.horseId}&incidentId=${incident.id}`}>Xem bệnh án liên quan</a>}
        </div>
        {assigned && action === 'exam' && <ClinicalExamForm token={token} incident={incident} onClose={() => setAction('')}
          onRefresh={refresh} onSaved={(saved) => { setResult(saved); setAction(''); refresh() }} />}
        {assigned && action === 'close' && <VetDialog title="Đóng sự cố" onClose={() => { if (!sending.current) setAction('') }}>
          <form onSubmit={(event) => {
            event.preventDefault()
            const note = new FormData(event.currentTarget).get('note').trim()
            if (!note) return setError(new Error('Nhập ghi chú xử lý.'))
            process('close', { note })
          }}>
            <label className="vet-field">Ghi chú xử lý<textarea name="note" maxLength={1000} rows={3} required disabled={pending} /></label>
            <MedicalError error={error} />
            <button className="vet-button vet-primary" disabled={!ready} type="submit">{pending ? 'Đang lưu…' : 'Xác nhận đóng'}</button>
          </form>
        </VetDialog>}
      </>}
    </div>
  </section>
}

export default function IncidentWorkspace({ user, token }) {
  const [selected, setSelected] = useState(() => readMedicalId(new URLSearchParams(window.location.search).get('incidentId')))
  const [creating, setCreating] = useState(false)
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const list = useApiQuery(listIncidents, token, { page, search: status })
  const detail = useApiQuery(getIncident, token, { id: selected, enabled: !!selected, keepPreviousData: true })
  return <div className="vet-medical-workspace">
    <DashboardHeading title={user.role === 'VETERINARIAN' ? 'Hộp thư sự cố' : 'Sự cố chuồng trại'} controls={user.role === 'GROOM' &&
      <button className="vet-button vet-primary" type="button" onClick={() => setCreating(true)}>Báo sự cố</button>} />
    {['VETERINARIAN', 'GROOM'].includes(user.role) && <MedicalNotices token={token} role={user.role} />}
    <div className="vet-medical-columns" data-detail={!!selected}>
      <section className="vet-panel">
        <header className="vet-panel-header">
          <h2>Danh sách sự cố</h2>
          <button className="vet-button" type="button" disabled={list.loading || detail.loading}
            onClick={() => { list.reload(); detail.reload() }}>Làm mới</button>
        </header>
        <div className="vet-medical-stack">
          <label className="vet-field">Trạng thái<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0) }}>
            <option value="">Tất cả</option><option value="OPEN">Mới báo</option><option value="IN_PROGRESS">Đang xử lý</option><option value="CLOSED">Đã đóng</option>
          </select></label>
          <QueryNotice query={list} empty={!list.data?.items.length && 'Chưa có sự cố phù hợp.'} />
          <ul className="vet-medical-list">{list.data?.items.map((incident) => <li key={incident.id}>
            <button className="vet-medical-row" type="button" aria-pressed={selected === String(incident.id)} onClick={() => setSelected(String(incident.id))}>
              <span><strong>{incident.horseName} · {incident.typeLabel}</strong><small>{incident.horseCode} · {incident.statusLabel}</small>
                <small>{[incident.reportedByName, incident.reportedAt?.replace('T', ' ').slice(0, 16), incident.handledByName].filter(Boolean).join(' · ')}</small></span>
              {incident.urgent && <span className="vet-badge" data-tone="injured">Khẩn</span>}
            </button>
          </li>)}</ul>
          {list.data?.totalPages > 1 && <VetPagination page={page + 1} totalPages={list.data.totalPages} onPage={(next) => setPage(next - 1)} />}
        </div>
      </section>
      {selected && <IncidentDetail key={selected} id={selected} user={user} token={token} detail={detail} onRefresh={list.reload} />}
    </div>
    {creating && <ReportForm token={token} onClose={() => setCreating(false)} onRefresh={list.reload} onSaved={(saved) => {
      setCreating(false); setStatus(''); setPage(0); setSelected(String(saved.id)); list.reload()
    }} />}
  </div>
}
