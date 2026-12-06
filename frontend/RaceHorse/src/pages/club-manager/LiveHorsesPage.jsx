import { useState } from 'react'
import { checkAdmissionPapers, downloadAdmissionDocument } from '../../../api/admissionService.js'
import { apiAssetUrl } from '../../../api/apiClient.js'
import {
  getHorse, getHorseReview, horseBreeds, horseDocumentTypes, horseHealthStatuses, horseLifeStatuses,
  horseRegistrationStatuses, horseSexes, listHorseDocuments,
} from '../../../api/horseService.js'
import { listOwnerHorses } from '../../../api/ownerService.js'
import { listHorseStalls, reviewHorse } from '../../../api/managerService.js'
import { ListSearch, PageControls, PageHeading, Panel, QueryFeedback, Status } from './ManagerPanels.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'

const reviewActions = {
  'refer-to-vet': ['Chuyển thú y', 'Đã đối chiếu giấy tờ và chuyển hồ sơ cho thú y.'],
  'papers-check': ['Xác nhận giấy tờ', 'Đã xác nhận giấy tờ gốc.'],
  approve: ['Duyệt hồ sơ', 'Đã duyệt hồ sơ và xếp ô chuồng.'],
  reject: ['Từ chối hồ sơ', 'Đã từ chối hồ sơ.'],
}

function dateLabel(date) {
  return date ? date.split('-').reverse().join('/') : '—'
}

function HorseReview({ token, horse, onSaved }) {
  const [action, setAction] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const review = useApiQuery(getHorseReview, token, { id: horse.id })
  const stalls = useApiQuery(listHorseStalls, token, { enabled: action === 'approve' })
  const documents = useApiQuery(listHorseDocuments, token, { id: horse.id })
  const dossier = review.data
  const canProcess = dossier && !horse.external && horse.stallId == null && horse.lifeStatus !== 'ACTIVE'
  const canApprove = canProcess && dossier.papersChecked && dossier.exam?.approvedForAdmission === true
  const actions = [
    !review.loading && !review.error && !dossier && !horse.external && horse.stallId == null && horse.lifeStatus !== 'ACTIVE' && 'refer-to-vet',
    canProcess && !dossier.papersChecked && 'papers-check',
    canApprove && 'approve',
    'reject',
  ].filter(Boolean)

  async function submit(event) {
    event.preventDefault()
    if (pending || !actions.includes(action)) return
    const fields = new FormData(event.currentTarget)
    let body
    if (action === 'papers-check' || action === 'refer-to-vet') {
      body = { papersMatch: true, scannedMicrochipId: fields.get('scannedMicrochipId') || null }
    } else if (action === 'approve') {
      body = { stallId: Number(fields.get('stallId')) }
    } else {
      const reason = fields.get('reason').trim()
      if (!reason) {
        setError('Nhập lý do từ chối hồ sơ.')
        return
      }
      body = { reason }
    }
    setPending(true)
    setError('')
    try {
      if (action === 'papers-check') await checkAdmissionPapers({ token, id: dossier.id, body })
      else await reviewHorse({ token, id: horse.id, action, body })
      onSaved(reviewActions[action][1])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  async function download(file) {
    setError('')
    try {
      const blob = await downloadAdmissionDocument(dossier.id, file.id, token)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = file.originalName || 'giay-to'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <Panel title="Xét duyệt hồ sơ">
      <QueryFeedback query={review} loadingLabel="Đang tải thông tin xét duyệt…" />
      <div className="mgr-live-content">
        {dossier && (
          <dl className="mgr-details">
            <div><dt>Chủ ngựa</dt><dd>{dossier.owner?.fullName || '—'}</dd></div>
            <div><dt>Ngày hẹn</dt><dd>{dateLabel(dossier.arrivalDate)}</dd></div>
            <div><dt>Giấy tờ gốc</dt><dd>{dossier.papersChecked ? 'Đã đối chiếu' : 'Chưa đối chiếu'}</dd></div>
            <div><dt>Kết quả khám</dt><dd>{dossier.exam?.approvedForAdmission == null ? 'Chưa có quyết định' : dossier.exam.approvedForAdmission ? 'Đủ điều kiện tiếp nhận' : 'Không đủ điều kiện tiếp nhận'}</dd></div>
          </dl>
        )}
        <h3>Giấy tờ đính kèm</h3>
        <QueryFeedback query={documents} loadingLabel="Đang tải giấy tờ…" />
        {documents.data?.length === 0 && !dossier?.documents?.length && <p>Chưa có giấy tờ đính kèm.</p>}
        {documents.data?.map((file) => {
          const url = apiAssetUrl(file.fileUrl)
          const label = file.fileName || horseDocumentTypes[file.docType] || file.docType
          return url
            ? <a key={file.id} className="mgr-link" href={url} target="_blank" rel="noreferrer">{label}</a>
            : <span key={file.id}>{label}</span>
        })}
        {dossier?.documents?.map((file) => (
          <button type="button" className="mgr-small-button" key={file.id} onClick={() => download(file)}>
            Tải {file.originalName || horseDocumentTypes[file.docType] || 'giấy tờ'}
          </button>
        ))}
        {!action && (
          <div className="mgr-list-tools">
            {actions.map((value) => (
              <button className="mgr-secondary-button" type="button" key={value} onClick={() => { setError(''); setAction(value) }}>{reviewActions[value][0]}</button>
            ))}
            {dossier && <button className="mgr-secondary-button" type="button" onClick={review.reload}>Làm mới kết quả</button>}
          </div>
        )}
        {!action && error && <p className="mgr-form-error" role="alert">{error}</p>}
        {action && (
          <form key={action} className="mgr-fields" onSubmit={submit}>
            {(action === 'papers-check' || action === 'refer-to-vet') && (
              <>
                <label className="mgr-check-field"><input type="checkbox" required />Giấy tờ gốc khớp với hồ sơ</label>
                <label>Mã microchip đã quét<input name="scannedMicrochipId" inputMode="numeric" pattern="[0-9]{15}" title="Gồm 15 chữ số" disabled={!horse.microchipId} /></label>
              </>
            )}
            {action === 'approve' && (
              <>
                <QueryFeedback query={stalls} loadingLabel="Đang tải danh sách ô chuồng trống…" />
                {stalls.data?.length === 0 && <p>Hiện chưa có ô chuồng trống.</p>}
                <label>Ô chuồng
                  <select name="stallId" defaultValue="" required disabled={!stalls.data?.length}>
                    <option value="">Chọn ô chuồng</option>
                    {stalls.data?.map((stall) => <option key={stall.id} value={stall.id}>{stall.code}{stall.areaName ? ` · ${stall.areaName}` : ''}</option>)}
                  </select>
                </label>
              </>
            )}
            {action === 'reject' && <label>Lý do từ chối<textarea name="reason" maxLength={500} required /></label>}
            {error && <p className="mgr-form-error" role="alert">{error}</p>}
            <div className="mgr-list-tools mgr-field-actions">
              <button className="mgr-primary-button" type="submit" disabled={pending || (action === 'approve' && !stalls.data?.length)}>{pending ? 'Đang lưu…' : reviewActions[action][0]}</button>
              <button className="mgr-secondary-button" type="button" disabled={pending} onClick={() => { setAction(''); setError('') }}>Hủy</button>
            </div>
          </form>
        )}
      </div>
    </Panel>
  )
}

function HorseDetails({ token, id, onSaved, onClose }) {
  const detail = useApiQuery(getHorse, token, { id })
  const horse = detail.data
  const fields = horse && [
    ['Mã ngựa', horse.code], ['Giống', horseBreeds[horse.breed]], ['Giới tính', horseSexes[horse.sex]],
    ['Ngày sinh', dateLabel(horse.birthDate)], ['Màu lông', horse.color],
    ['Cân nặng', horse.weightKg != null && `${horse.weightKg} kg`], ['Mã microchip', horse.microchipId],
    ['Số đăng ký', horse.registrationNo], ['ID chủ ngựa', horse.ownerId],
    ['Ngựa bố', horse.sireId == null ? null : `Ngựa #${horse.sireId}`],
    ['Ngựa mẹ', horse.damId == null ? null : `Ngựa #${horse.damId}`],
    ['Ô chuồng', horse.stallId != null && `#${horse.stallId}`],
    ['Sức khỏe', horseHealthStatuses[horse.healthStatus]], ['Tình trạng', horseLifeStatuses[horse.lifeStatus]],
    ['Đăng ký', horseRegistrationStatuses[horse.registrationStatus]],
    ['Tiền sử sức khỏe', horse.declaredMedicalHistory],
  ]
  return (
    <>
      <Panel title={horse?.name || 'Chi tiết hồ sơ'} action={
        <button className="mgr-secondary-button" type="button" onClick={onClose}>Danh sách ngựa</button>
      }>
        <QueryFeedback query={detail} loadingLabel="Đang tải hồ sơ ngựa…" />
        {horse?.photoUrl && <img className="mgr-horse-detail-photo" src={apiAssetUrl(horse.photoUrl)} alt={`Ảnh của ${horse.name}`} />}
        {fields && (
          <dl className="mgr-live-content mgr-details">
            {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value === false || value == null || value === '' ? '—' : value}</dd></div>)}
            {horse.reviewReason && <div><dt>Lý do xét duyệt</dt><dd>{horse.reviewReason}</dd></div>}
          </dl>
        )}
      </Panel>
      {horse?.registrationStatus === 'SUBMITTED' && <HorseReview token={token} horse={horse} onSaved={(message) => { detail.reload(); onSaved(message) }} />}
      {horse && horse.registrationStatus !== 'SUBMITTED' && <HorseDocuments token={token} id={horse.id} />}
    </>
  )
}

function HorseDocuments({ token, id }) {
  const documents = useApiQuery(listHorseDocuments, token, { id })
  return <Panel title="Giấy tờ hồ sơ ngựa">
    <QueryFeedback query={documents} loadingLabel="Đang tải giấy tờ…" />
    <div className="mgr-live-content">
      {documents.data?.length === 0 && <p>Chưa có giấy tờ đính kèm.</p>}
      {documents.data?.map((file) => {
        const url = apiAssetUrl(file.fileUrl)
        const label = file.fileName || horseDocumentTypes[file.docType] || file.docType
        return url ? <a key={file.id} className="mgr-link" href={url} target="_blank" rel="noreferrer">{label}</a> : <span key={file.id}>{label}</span>
      })}
    </div>
  </Panel>
}

export default function LiveHorsesPage({ token }) {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [healthFilter, setHealthFilter] = useState('all')
  const [registrationFilter, setRegistrationFilter] = useState('all')
  const [selectedId, setSelectedId] = useState(null)
  const [message, setMessage] = useState('')
  const horses = useApiQuery(listOwnerHorses, token)
  const term = search.trim().toLocaleLowerCase('vi')
  const filtered = horses.data?.filter((horse) => `${horse.name} ${horse.id}`.toLocaleLowerCase('vi').includes(term)
    && (registrationFilter === 'all' || horse.registrationStatus === registrationFilter)
    && (healthFilter === 'all' || (healthFilter === 'UNASSESSED' ? !horse.healthStatus : horse.healthStatus === healthFilter)))
  const totalPages = Math.ceil((filtered?.length ?? 0) / 20)
  const currentPage = Math.min(page, Math.max(0, totalPages - 1))
  const visible = filtered?.slice(currentPage * 20, (currentPage + 1) * 20)

  function handleSaved(text) {
    setMessage(text)
    horses.reload()
  }

  return (
    <>
      <PageHeading page="horses" />
      {message && <p className="mgr-live-message" role="status">{message}</p>}
      {selectedId ? (
        <HorseDetails token={token} id={selectedId} onSaved={handleSaved} onClose={() => { setMessage(''); setSelectedId(null) }} />
      ) : (
        <Panel title="Danh sách hồ sơ" subtitle={filtered ? `${filtered.length} hồ sơ` : undefined} action={<ListSearch label="Tìm tên hoặc mã ngựa" value={search} onSearch={(term) => { setSearch(term); setPage(0) }} />}>
          <QueryFeedback query={horses} loadingLabel="Đang tải danh sách ngựa…" />
          <div className="mgr-live-content mgr-list-tools mgr-horse-filters">
            <label>Sức khỏe<select aria-label="Lọc sức khỏe" value={healthFilter} onChange={(event) => { setHealthFilter(event.target.value); setPage(0) }}>
              <option value="all">Tất cả sức khỏe</option><option value="UNASSESSED">Chưa đánh giá</option>
              {Object.entries(horseHealthStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label>Hồ sơ<select aria-label="Lọc trạng thái hồ sơ" value={registrationFilter} onChange={(event) => { setRegistrationFilter(event.target.value); setPage(0) }}>
              <option value="all">Tất cả hồ sơ</option>
              {Object.entries(horseRegistrationStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
          </div>
          {visible?.length === 0 && <p className="mgr-empty">Không tìm thấy hồ sơ phù hợp.</p>}
          {visible?.length > 0 && (
            <div className="mgr-table-wrap">
              <table className="mgr-table">
                <thead><tr><th>MÃ NGỰA</th><th>NGỰA</th><th>CHỦ / CHUỒNG</th><th>SỨC KHỎE</th><th>ĐĂNG KÝ</th><th>THAO TÁC</th></tr></thead>
                <tbody>{visible.map((horse) => (
                  <tr key={horse.apiId}>
                    <td><b>{horse.id}</b></td>
                    <td><div className="mgr-horse-summary">{horse.photo && <img className="mgr-horse-thumb" src={apiAssetUrl(horse.photo)} alt={`Ảnh của ${horse.name}`} loading="lazy" />}<div><b>{horse.name}</b><small>{horse.breed} · {horse.age} · {horse.gender}</small></div></div></td>
                    <td><span>{horse.ownerId == null ? 'Chưa có chủ' : `Chủ #${horse.ownerId}`}</span><small>{horse.stallId == null ? 'Chưa xếp chuồng' : `Ô #${horse.stallId}`}</small></td>
                    <td><Status tone={horse.healthStatus === 'ELIGIBLE' ? 'green' : 'amber'}>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</Status></td>
                    <td>{horseRegistrationStatuses[horse.registrationStatus] || '—'}</td>
                    <td><button className="mgr-small-button" type="button" aria-label={`Xem hồ sơ ${horse.name}`} onClick={() => setSelectedId(horse.apiId)}>Xem hồ sơ</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {filtered && <PageControls data={{ totalPages }} page={currentPage} onPage={setPage} />}
        </Panel>
      )}
    </>
  )
}
