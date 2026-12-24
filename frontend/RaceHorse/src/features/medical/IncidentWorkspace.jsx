import { useId, useRef, useState } from 'react'
import HorseServicePackage from '../../components/ui/HorseServicePackage.jsx'
import { apiAssetUrl } from '../../../client-api/apiClient.js'
import { getIncident, listIncidents, listReportableHorses, reportHorseCondition, reportIncident, updateIncident } from '../../../client-api/incidentService.js'
import { VetDialog, VetIcon, VetPagination } from '../../components/ui/VetControls.jsx'
import FilePreview from '../../components/ui/FilePreview.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { DashboardHeading } from '../../layouts/DashboardShell.jsx'
import { medicalPaths, readMedicalId } from '../../routes/workspaceRoutes.js'
import ClinicalExamForm from './ClinicalExamForm.jsx'
import MedicalNotices, { OpenedNotice } from './MedicalNotices.jsx'
import { DetailBack, LockImpact, MedicalError, QueryNotice } from './MedicalFeedback.jsx'
import { medicalDate, validIncidentPhotos } from './medicalRules.js'
import { loadNewestIncidents } from './incidentList.js'
import { paginateVet } from '../../utils/vetPagination.js'
import '../../pages/veterinarian/MedicalRecords/MedicalWorkspace.css'

const types = {
  OFF_FEED: 'Bỏ ăn', COLIC_SIGNS: 'Dấu hiệu đau bụng', FEVER: 'Sốt',
  HOOF_SCRATCH: 'Trầy móng', LAMENESS: 'Què chân', OTHER: 'Khác',
}

const statuses = { OPEN: 'Mới báo', IN_PROGRESS: 'Đang xử lý', CLOSED: 'Đã đóng' }

function IncidentStatus({ incident }) {
  return <span className="vet-status-group">
    {incident.urgent && <span className="vet-badge" data-tone="injured">Khẩn</span>}
    <span className="vet-badge" data-tone={incident.status === 'CLOSED' ? 'ready' : incident.status === 'OPEN' ? 'watch' : 'neutral'}>
      {incident.statusLabel || statuses[incident.status]}
    </span>
  </span>
}

const photoHelp = 'Chọn 1–5 ảnh JPG hoặc PNG, mỗi ảnh tối đa 5 MB.'

function ReportForm({ token, onClose, onSaved, onRefresh, horseId: initialHorse }) {
  const horses = useApiQuery(listReportableHorses, token)
  const selected = horses.data?.find((horse) => String(horse.id) === initialHorse)
  const [chosenHorseId, setChosenHorseId] = useState(null)
  const [type, setType] = useState('')
  const [photos, setPhotos] = useState([])
  const [photoError, setPhotoError] = useState('')
  const helpId = useId()
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const sending = useRef(false)

  function addPhotos(event) {
    const files = Array.from(event.currentTarget.files)
    // The selected files live in state so another selection can add to them.
    event.currentTarget.value = ''
    if (!files.length) return
    const next = [...photos, ...files]
    if (!validIncidentPhotos(next)) {
      setPhotoError(next.length > 5 ? 'Chỉ được gửi tối đa 5 ảnh. Hãy bỏ bớt ảnh rồi chọn lại.' : photoHelp)
      return
    }
    setPhotoError('')
    setPhotos(next)
  }

  async function submit(event) {
    event.preventDefault()
    if (sending.current || uncertain) return
    const fields = new FormData(event.currentTarget)
    const description = fields.get('description').trim()
    const hasPhotos = photos.length > 0
    if ((!hasPhotos || type === 'OTHER') && !description) return setError(new Error('Vui lòng nhập mô tả sự cố.'))
    if (hasPhotos && !validIncidentPhotos(photos)) return setPhotoError(photoHelp)
    const horseId = Number(fields.get('horseId'))
    sending.current = true
    setPending(true)
    setError(null)
    try {
      if (hasPhotos) {
        const body = new FormData()
        body.set('horseId', String(horseId))
        body.set('incidentType', type)
        body.set('description', description)
        photos.forEach((photo) => body.append('photos', photo))
        onSaved(await reportIncident({ token, body }))
      } else {
        const body = { horseId, description, ...(type && { incidentType: type }) }
        onSaved(await reportHorseCondition({ token, body }))
      }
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
    <form onSubmit={submit} onReset={() => { setPhotos([]); setPhotoError(''); setType(''); setError(null) }}>
      <QueryNotice query={horses} empty={!horses.data?.length && 'Chưa có ngựa được giao.'} />
      {initialHorse && horses.data && !selected &&
        <p className="vet-message" role="status">Bạn chỉ có thể báo trực tiếp cho ngựa mình đang chăm, kể cả khi trực thay.</p>}
      <fieldset className="vet-medical-form" disabled={pending || uncertain || !horses.data?.length}>
        <label className="vet-field">Ngựa<select name="horseId" value={chosenHorseId ?? selected?.id ?? ''} onChange={(event) => setChosenHorseId(event.target.value)} required>
          <option value="">Chọn ngựa</option>{horses.data?.map((horse) => <option key={horse.id} value={horse.id}>
            {horse.name} · {horse.code} · Ô {horse.stallCode}
          </option>)}
        </select></label>
        <HorseServicePackage token={token} horseId={chosenHorseId ?? selected?.id} />
        <label className="vet-field">Loại sự cố<select value={type} required={photos.length > 0} onChange={(event) => setType(event.target.value)}>
          <option value="">Chọn loại</option>{Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="vet-field">Mô tả
          <textarea name="description" rows={3} required={!photos.length || type === 'OTHER'} maxLength={1000} placeholder="Bạn quan sát thấy gì tại chuồng?" />
        </label>
        <div className="vet-photo-picker">
          <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
            <strong>Ảnh sự cố</strong><span className="vet-medical-muted" aria-live="polite">{photos.length}/5 ảnh</span>
          </div>
          <small className="vet-medical-muted" id={helpId}>Ảnh không bắt buộc. {photoHelp}</small>
          <div className="vet-photo-strip">
            {photos.map((file, index) => <div className="vet-photo-preview" key={`${file.name}-${file.lastModified}-${index}`}>
              <FilePreview file={file} />
              <button type="button" className="vet-remove-photo" aria-label={`Bỏ ảnh ${index + 1}, ${file.name}`}
                onClick={() => { setPhotos(photos.filter((_, i) => i !== index)); setPhotoError('') }}>
                <VetIcon name="close" />
              </button>
            </div>)}
            {photos.length < 5 && <label className="vet-photo-add">
              <VetIcon name="plus" />{photos.length ? 'Thêm ảnh' : 'Chọn ảnh'}
              <input name="photos" type="file" accept="image/jpeg,image/png" multiple onChange={addPhotos}
                aria-describedby={helpId} aria-invalid={!!photoError} />
            </label>}
          </div>
          {photoError && <p className="vet-message vet-error" role="alert">{photoError}</p>}
        </div>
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

function IncidentDetail({ user, token, id, onRefresh, onBack }) {
  const detail = useApiQuery(getIncident, token, { id, keepPreviousData: true })
  const incident = detail.data
  const groomExam = user.role === 'GROOM' ? incident?.groomExam : null
  const [action, setAction] = useState('')
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState(null)
  const sending = useRef(false)
  const vet = user.role === 'VETERINARIAN'
  const canAcknowledge = vet && incident?.status === 'OPEN' && incident.canAcknowledge === true && !detail.loading
  const assigned = vet && incident?.status === 'IN_PROGRESS' && incident.handledById != null
    && String(incident.handledById) === String(user.id)
  const ready = !detail.loading && !detail.error && !pending
  const historyPath = vet ? medicalPaths.health : user.role === 'HEAD_TRAINER' ? '/training/health' : '/manager/health'

  function refresh() {
    detail.reload()
    onRefresh()
  }

  async function process(action, body) {
    if (sending.current || !ready || !(action === 'acknowledge' ? canAcknowledge : assigned)) return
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

  return <section className="vet-panel vet-incident-detail">
    <header className="vet-panel-header">
      <DetailBack label="Về danh sách sự cố" onClick={onBack} />
      <h2 className="tw:flex-1">{incident ? incident.typeLabel + ' · ' + incident.horseName : 'Chi tiết sự cố'}</h2>
      {incident && <IncidentStatus incident={incident} />}
    </header>
    <div className="vet-medical-stack">
      <QueryNotice query={detail} />
      {action !== 'close' && <MedicalError error={error} />}
      {error?.status === 403 && action !== 'close' &&
        <p role="status">Không thể tiếp nhận. Ca trực có thể đã thay đổi hoặc đã hết giờ. Vui lòng kiểm tra lại thông tin trực.</p>}
      {incident && <>
        {(vet || ['GROOM', 'CLUB_MANAGER'].includes(user.role)) && String(incident.id) === new URLSearchParams(window.location.search).get('incidentId') && <OpenedNotice token={token} />}
        <dl className="vet-medical-entry-facts">
          <div><dt>Mã ngựa</dt><dd>{incident.horseCode || 'Chưa cấp mã'}</dd></div>
          <div><dt>Gói dịch vụ</dt><dd><HorseServicePackage token={token} horseId={incident.horseId} /></dd></div>
          {incident.stallCode && <div><dt>Ô chuồng</dt><dd>{incident.stallCode}</dd></div>}
          <div><dt>Người báo</dt><dd>{incident.reportedByName}<small>{medicalDate(incident.reportedAt)}</small></dd></div>
          {incident.handledByName && <div><dt>Tiếp nhận</dt><dd>{incident.handledByName}<small>{medicalDate(incident.handledAt)}</small></dd></div>}
          {incident.description && <div className="tw:col-span-full"><dt>Mô tả</dt><dd>{incident.description}</dd></div>}
          {!groomExam && incident.handlingNote && <div className="tw:col-span-full"><dt>Ghi chú xử lý</dt><dd>{incident.handlingNote}</dd></div>}
        </dl>
        {groomExam && <section className="vet-medical-stack" aria-labelledby="groom-exam-heading">
          <h3 id="groom-exam-heading">Kết quả khám của bác sĩ</h3>
          <dl className="vet-medical-entry-facts">
            <div className="tw:col-span-full"><dt>Chẩn đoán</dt><dd className="tw:whitespace-pre-wrap">{groomExam.diagnosis}</dd></div>
            <div className="tw:col-span-full"><dt>Vị trí chấn thương</dt><dd>{groomExam.injuryLocations?.join(', ') || 'Không ghi nhận'}</dd></div>
            <div className="tw:col-span-full"><dt>Lưu ý cho Groom</dt>
              <dd className="tw:whitespace-pre-wrap">{groomExam.careWarning || 'Không có lưu ý bổ sung.'}</dd>
            </div>
          </dl>
        </section>}
        <div className="vet-incident-photos">
          {incident.photos?.map((photo, index) => {
            const url = apiAssetUrl(photo)
            return url && <a key={index} href={url} target="_blank" rel="noreferrer"><img src={url} loading="lazy" alt={`Ảnh sự cố ${index + 1}`} /></a>
          })}
        </div>
        {result?.exam && <p role="status">Đã lưu bệnh án #{result.exam.id} và đóng sự cố.</p>}
        <LockImpact result={result?.lock} />
        {user.role === 'CLUB_MANAGER' && incident.status === 'OPEN' && incident.dutyVetId == null &&
          <p role="alert" className="vet-message vet-warning">Trống ca trực. Sự cố này chưa có bác sĩ trực tiếp nhận.</p>}
        {vet && incident.status === 'OPEN' && !detail.loading && !canAcknowledge && <p>Chỉ bác sĩ được phân công trực mới có thể tiếp nhận sự cố này.</p>}
        <div className="vet-actions">
          {canAcknowledge && <button className="vet-button vet-primary" type="button" disabled={!ready} onClick={() => process('acknowledge')}>Tiếp nhận</button>}
          {assigned && <>
            <button className="vet-button vet-primary" type="button" disabled={!ready} onClick={() => setAction('exam')}>Lập bệnh án</button>
            <button className="vet-button" type="button" disabled={!ready} onClick={() => setAction('close')}>Đóng kèm ghi chú</button>
          </>}
          {incident.status === 'CLOSED' && user.role !== 'GROOM' && <a className="vet-button" href={`${historyPath}?horseId=${incident.horseId}&incidentId=${incident.id}`}>Xem bệnh án liên quan</a>}
        </div>
        {assigned && action === 'exam' && <ClinicalExamForm vetId={user.id} token={token} incident={incident} onClose={() => setAction('')}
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
  const [reportHorse, setReportHorse] = useState(() => user.role === 'GROOM'
    ? readMedicalId(new URLSearchParams(window.location.search).get('reportHorse')) : null)
  const [creating, setCreating] = useState(() => Boolean(reportHorse) || (user.role === 'GROOM' && new URLSearchParams(window.location.search).get('report') === 'new'))
  function closeReport() {
    setCreating(false)
    if (reportHorse || new URLSearchParams(window.location.search).get('report') === 'new') {
      setReportHorse(null)
      window.history.replaceState(null, '', '/groom/incidents')
    }
  }
  const [savedId, setSavedId] = useState(null)
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const list = useApiQuery(loadIncidentList, token, { search: status })
  const visible = paginateVet(list.data ?? [], page, 10)
  return <div className="vet-medical-workspace">
    <DashboardHeading title="Sự cố chuồng trại" description={user.role === 'GROOM'
      ? 'Báo sự cố kèm ảnh và theo dõi phản hồi của bác sĩ thú y.'
      : 'Theo dõi báo cáo từ chuồng trại và tình trạng xử lý của từng ca.'}
      controls={user.role === 'GROOM' &&
      <button className="vet-button vet-primary" type="button" onClick={() => { setSavedId(null); setCreating(true) }}><VetIcon name="plus" />Báo sự cố</button>}>
      {user.role === 'GROOM' && <a className="vet-button" href="/groom/schedule"><VetIcon name="calendar" />Xem thời khóa biểu</a>}
    </DashboardHeading>
    {savedId && selected === savedId && <p className="vet-message" role="status">Đã gửi báo cáo sự cố #{savedId}.</p>}
    {['VETERINARIAN', 'GROOM'].includes(user.role) && <MedicalNotices token={token} role={user.role} vetId={user.id} />}
    <div className="vet-medical-columns" data-detail={!!selected}>
      <section className="vet-panel">
        <header className="vet-panel-header"><h2>Danh sách sự cố</h2>
          {list.data && <span className="vet-badge">{list.data.length} báo cáo</span>}
        </header>
        <div className="vet-medical-stack">
          <div className="vet-segmented" role="group" aria-label="Trạng thái sự cố">
            {[['', 'Tất cả'], ...Object.entries(statuses)].map(([value, label]) =>
              <button key={value} type="button" aria-pressed={status === value} onClick={() => { setStatus(value); setPage(1); setSelected(null); setSavedId(null) }}>{label}</button>)}
          </div>
          <QueryNotice query={list} empty={!list.data?.length && 'Chưa có sự cố phù hợp.'} />
          <ul className="vet-medical-list">{visible.items.map((incident) => <li key={incident.id}>
            <button className="vet-medical-row" type="button" aria-pressed={selected === String(incident.id)} onClick={() => { setSavedId(null); setSelected(String(incident.id)) }}>
              <span className="vet-row-symbol" data-urgent={incident.urgent}><VetIcon name="bell" /></span>
              <span className="vet-row-main"><strong>{incident.horseName} · {incident.typeLabel}</strong>
                <small>{[incident.horseCode, incident.stallCode, medicalDate(incident.reportedAt)].filter(Boolean).join(' · ')}</small>
              </span>
              <IncidentStatus incident={incident} />
              <VetIcon name="chevronRight" />
            </button>
          </li>)}</ul>
          {visible.totalPages > 1 && <VetPagination page={visible.page} totalPages={visible.totalPages} onPage={setPage} />}
        </div>
      </section>
      {selected && <IncidentDetail key={selected} id={selected} user={user} token={token} onRefresh={list.reload} onBack={() => setSelected(null)} />}
    </div>
    {creating && <ReportForm token={token} horseId={reportHorse} onClose={closeReport} onRefresh={list.reload} onSaved={(saved) => {
      closeReport(); setStatus(''); setPage(1); setSelected(String(saved.id)); setSavedId(String(saved.id)); list.reload()
    }} />}
  </div>
}

function loadIncidentList(options) {
  return loadNewestIncidents(listIncidents, options)
}
