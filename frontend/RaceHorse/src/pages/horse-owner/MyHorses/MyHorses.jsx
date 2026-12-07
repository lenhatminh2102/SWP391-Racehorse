import { useEffect, useRef, useState } from 'react'
import { getOwnerHorseAdmission, isEditableAdmission, saveAdmission } from '../../../../api/admissionService.js'
import { apiAssetUrl } from '../../../../api/apiClient.js'
import {
  deleteHorse, deleteHorsePhoto, getHorse, getUploadLimits, horseBreeds, horseHealthStatuses, horseRegistrationStatuses, horseSexes,
} from '../../../../api/horseService.js'
import { horseToForm, toDossierRequest, toSaveHorseRequest } from '../../../../api/horseForm.js'
import { createOwnerHorse, updateOwnerHorse, uploadOwnerHorsePhoto } from '../../../../api/ownerService.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import { calculateHorseAge, getOwnerToday } from '../horseDates.js'
import OwnerLayout, { HealthBadge } from '../OwnerLayout.jsx'
import { HorseRegistration, OwnerProfile } from './HorseRegistration.jsx'
import HorseDetails from './HorseDetails.jsx'
import { PreviousRacesFields } from './PreviousRaces.jsx'
import './MyHorses.css'

const birthDateFormatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })
const photoDefaults = { maxFileBytes: 5 * 1024 * 1024, photoTypes: ['image/jpeg', 'image/png', 'image/webp'] }
const healthTone = { ELIGIBLE: 'ready', MONITORING: 'watch', INJURED: 'danger', QUARANTINE: 'danger' }

function HorseIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></svg>
}

function HorseCardImage({ photo, name }) {
  const [missing, setMissing] = useState(false)
  if (!photo || missing) return <HorseIcon />
  return <img src={photo} alt={`Ảnh đại diện của ${name}`} loading="lazy" onError={() => setMissing(true)} />
}

function linkedHorseId() {
  const value = new URLSearchParams(window.location.search).get('horseId')
  const id = Number(value)
  return /^[1-9]\d*$/.test(value ?? '') && Number.isSafeInteger(id) ? id : null
}

export default function MyHorses({ user, session, initialHorseId, initialAdmissionId }) {
  const token = session.token
  const { horses, loading, error: listError, refresh } = useOwnerHorses()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [healthFilter, setHealthFilter] = useState('all')
  const [page, setPage] = useState(0)
  const [limits, setLimits] = useState(photoDefaults)
  const [showProfile, setShowProfile] = useState(false)
  const [openRegistration, setOpenRegistration] = useState(null)
  const [detailId, setDetailId] = useState(() => initialHorseId ?? linkedHorseId())
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [originalHorse, setOriginalHorse] = useState(null)
  const [actionError, setActionError] = useState('')
  const [pendingEdit, setPendingEdit] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [form, setForm] = useState(null)
  const [creatingAdmission, setCreatingAdmission] = useState(true)
  const [formError, setFormError] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [isReadingPhoto, setIsReadingPhoto] = useState(false)
  const [notice, setNotice] = useState('')
  const dialogRef = useRef(null)
  const detailsTrigger = useRef(null)
  const photoRequest = useRef(0)
  const saveTarget = useRef(null)
  const age = calculateHorseAge(form?.dateOfBirth)
  const term = search.trim().toLocaleLowerCase('vi')
  const visibleHorses = horses.filter((horse) =>
    (filter === 'all' || horse.registrationStatus === filter)
    && (healthFilter === 'all' || (healthFilter === 'UNASSESSED' ? !horse.healthStatus : horse.healthStatus === healthFilter))
    && `${horse.name} ${horse.id}`.toLocaleLowerCase('vi').includes(term))
  const total = visibleHorses.length
  const totalPages = Math.ceil(total / 20)
  const currentPage = Math.min(page, Math.max(0, totalPages - 1))

  useEffect(() => {
    const controller = new AbortController()
    getUploadLimits({ token, signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setLimits({ ...photoDefaults, ...result })
    }).catch(() => {})
    return () => controller.abort()
  }, [token])

  useEffect(() => {
    if (!originalHorse) return undefined

    const dialog = dialogRef.current
    dialog.showModal()
    dialog.querySelector('input[name="name"], input[name="photo"]').focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      photoRequest.current += 1
      dialog.close()
      document.body.style.overflow = previousOverflow
    }
  }, [originalHorse])

  function openHorseForm(horse = {}) {
    saveTarget.current = { horseId: horse.id, admissionId: horse.admissionId }
    setCreatingAdmission(horse.id == null)
    setOriginalHorse(horse)
    setForm({
      ...horseToForm(horse),
      photo: apiAssetUrl(horse.photoUrl),
    })
    setFormError('')
    setPhotoError('')
    setIsReadingPhoto(false)
    setNotice('')
  }

  async function openEditHorse(id) {
    setPendingEdit(id)
    setActionError('')
    try {
      const [horse, admission] = await Promise.all([getHorse({ id, token }), getOwnerHorseAdmission({ id, token })])
      if (!['DRAFT', 'REJECTED'].includes(horse.registrationStatus)) {
        throw new Error('Hồ sơ đã đổi trạng thái. Chỉ sửa được hồ sơ nháp hoặc bị từ chối. Vui lòng tải lại danh sách.')
      }
      openHorseForm({
        ...horse,
        admissionId: isEditableAdmission(admission) ? admission.id : undefined,
        previousRaces: admission?.previousRaces,
      })
    } catch (error) {
      setActionError(error.message)
    } finally {
      setPendingEdit(null)
    }
  }

  function updatePreviousRaces(update) {
    setForm((current) => ({
      ...current,
      previousRaces: update(current.previousRaces ?? originalHorse.previousRaces ?? []),
    }))
  }

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const request = ++photoRequest.current
    setPhotoError('')
    if (!limits.photoTypes.includes(file.type)) {
      setPhotoError('Chọn ảnh đúng định dạng hỗ trợ.')
      return
    }
    if (limits.maxFileBytes > 0 && file.size > limits.maxFileBytes) {
      setPhotoError(`Chọn ảnh dung lượng tối đa ${limits.maxFileBytes / 1024 / 1024} MB.`)
      return
    }

    setIsReadingPhoto(true)
    try {
      const image = await createImageBitmap(file)
      const scale = Math.min(1, 960 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const context = canvas.getContext('2d')
      if (!context) {
        image.close()
        throw new Error('Không thể xử lý ảnh.')
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      image.close()
      const photo = canvas.toDataURL('image/webp', 0.82)
      if (request === photoRequest.current) setForm((current) => ({ ...current, photo, file }))
    } catch {
      if (request === photoRequest.current) setPhotoError('Không đọc được ảnh. Vui lòng chọn một ảnh khác.')
    } finally {
      if (request === photoRequest.current) setIsReadingPhoto(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setNotice('')

    if (!originalHorse || isReadingPhoto || isSaving || photoError) return
    const name = form.name.trim()
    if (!name || (form.dateOfBirth && age === null)) {
      setFormError(!name ? 'Vui lòng nhập tên ngựa.' : 'Vui lòng chọn ngày sinh hợp lệ, không sau hôm nay.')
      return
    }
    setIsSaving(true)
    let fieldsSaved = false
    try {
      const target = saveTarget.current
      const values = { ...form, id: target.horseId }
      const body = toSaveHorseRequest(values)
      if (target.admissionId != null || (target.horseId == null && creatingAdmission)) {
        const saved = await saveAdmission({ id: target.admissionId, body: toDossierRequest(body, form.previousRaces), token })
        target.admissionId = saved.id
        target.horseId = saved.horse.id
        fieldsSaved = true
        if (body.weightKg !== (saved.horse.weightKg == null ? null : Number(saved.horse.weightKg))) {
          await updateOwnerHorse(target.horseId, { ...values, id: target.horseId })
        }
      } else {
        const saved = target.horseId == null ? await createOwnerHorse(values) : await updateOwnerHorse(target.horseId, values)
        target.horseId = saved.id
        fieldsSaved = true
      }
      if (form.file) await uploadOwnerHorsePhoto(target.horseId, form.file)
      else if (!form.photo && originalHorse.photoUrl) await deleteHorsePhoto({ id: target.horseId, token })
      refresh().catch(() => {})
      setOriginalHorse(null)
      setDetailId(null)
      if (target.admissionId != null) setOpenRegistration(target.horseId)
      setNotice(originalHorse.id == null && target.admissionId != null ? 'Đã tạo hồ sơ nhập chuồng nháp. Bổ sung giấy tờ trước khi nộp.'
        : originalHorse.id == null ? 'Đã tạo hồ sơ ngựa.' : 'Đã cập nhật hồ sơ ngựa.')
    } catch (error) {
      if (fieldsSaved) {
        const horseId = saveTarget.current.horseId
        setForm((current) => ({ ...current, id: horseId }))
        refresh().catch(() => {})
      }
      setFormError(fieldsSaved
        ? `Thông tin cơ bản đã được lưu. Bấm Lưu hồ sơ để thử lưu phần còn lại. ${error.message}`
        : error.message)
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDelete(horse) {
    if (deleting) return
    setDeleting(true)
    setActionError('')
    try {
      await deleteHorse({ id: horse.apiId, token })
      setDeleteTarget(null)
      if (detailId === horse.apiId) setDetailId(null)
      if (openRegistration === horse.apiId) setOpenRegistration(null)
      setNotice(`Đã xóa hồ sơ ${horse.name}.`)
      refresh().catch(() => {})
    } catch (error) {
      setActionError(error.message)
    } finally {
      setDeleting(false)
    }
  }

  function selectHorseDetails(id) {
    if (initialAdmissionId == null) {
      const url = new URL(window.location.href)
      if (id == null) url.searchParams.delete('horseId')
      else url.searchParams.set('horseId', id)
      window.history.replaceState(window.history.state, '', url)
    }
    setDetailId(id)
  }

  function closeHorseDetails() {
    if (initialAdmissionId != null) {
      window.location.replace('/owner/horses')
      return
    }
    selectHorseDetails(null)
    const target = detailsTrigger.current?.isConnected ? detailsTrigger.current : document.getElementById('owner-horses-heading')
    target?.focus()
  }

  return (
    <OwnerLayout user={user} page="horses" horseCount={loading || listError ? undefined : horses.length}>
      <section className="owner-page-heading owner-horses-heading">
        <div>
          <h1>Ngựa của tôi</h1>
          <p className="owner-page-subtitle">Xem hồ sơ, giấy tờ và tiến độ nhập chuồng của từng ngựa.</p>
        </div>
        <div className="owner-horse-controls">
          <button className="owner-secondary-button" type="button" aria-expanded={showProfile} onClick={() => setShowProfile(!showProfile)}>Hồ sơ chủ ngựa</button>
          <button className="owner-primary-button" type="button" disabled={pendingEdit !== null} onClick={() => openHorseForm()}>Thêm ngựa</button>
        </div>
      </section>

      {notice && <p className="owner-inline-notice" role="status">{notice}</p>}
      {actionError && <p className="owner-form-error" role="alert">{actionError}</p>}
      {showProfile && <OwnerProfile />}
      {detailId != null && <HorseDetails key={detailId} id={detailId} admissionId={detailId === initialHorseId ? initialAdmissionId : undefined} token={token} user={user} horses={horses}
        onClose={closeHorseDetails} onUpdated={() => refresh().catch(() => {})} />}

      <section className="owner-section owner-horses-page" aria-labelledby="owner-horses-heading">
        <div className="owner-section-heading owner-horses-toolbar">
          <div><h2 id="owner-horses-heading" tabIndex={-1}>{loading || listError ? 'Danh sách ngựa' : `${total} hồ sơ`}</h2></div>
          <div className="owner-horse-controls">
            <label className="owner-search"><span className="owner-sr-only">Tìm ngựa</span><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} placeholder="Tìm theo tên hoặc mã ngựa" /></label>
            <label className="owner-filter"><span className="owner-sr-only">Lọc trạng thái hồ sơ</span><select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(0) }}>
              <option value="all">Tất cả trạng thái</option>
              {Object.entries(horseRegistrationStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select></label>
            <label className="owner-filter"><span className="owner-sr-only">Lọc sức khỏe</span><select aria-label="Lọc sức khỏe" value={healthFilter} onChange={(event) => { setHealthFilter(event.target.value); setPage(0) }}>
              <option value="all">Tất cả sức khỏe</option>
              <option value="UNASSESSED">Chưa đánh giá</option>
              {Object.entries(horseHealthStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select></label>
          </div>
        </div>

        {loading ? (
          <div className="owner-empty-state" role="status"><p>Đang tải danh sách ngựa…</p></div>
        ) : listError ? (
          <div className="owner-empty-state"><p role="alert">{listError}</p><button className="owner-secondary-button" type="button" onClick={() => refresh().catch(() => {})}>Tải lại danh sách</button></div>
        ) : total > 0 ? (
          <div className="owner-horses-grid">
            {visibleHorses.slice(currentPage * 20, (currentPage + 1) * 20).map((horse, index) => {
              const editable = ['DRAFT', 'REJECTED'].includes(horse.registrationStatus)
              const photo = apiAssetUrl(horse.photo)
              return (
                <article className={`owner-horse-page-card${detailId === horse.apiId ? ' owner-horse-page-card-selected' : ''}`} key={horse.apiId}>
                  <div className={`owner-horse-page-art owner-horse-avatar-${(index % 3) + 1}${photo ? ' owner-horse-page-art-photo' : ''}`}>
                    <HorseCardImage key={photo} photo={photo} name={horse.name} />
                    <span>{horse.id}</span>
                  </div>
                  <div className="owner-horse-page-body">
                    <div className="owner-horse-page-title"><div><h3>{horse.name}</h3><p>{[horse.breed, horse.age, horse.gender].filter(Boolean).join(' · ')}</p></div><HealthBadge tone={healthTone[horse.healthStatus] || 'pending'}>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</HealthBadge></div>
                    <dl className="owner-horse-basic-info">
                      <div><dt>Ngày sinh</dt><dd>{calculateHorseAge(horse.dateOfBirth) === null ? 'Chưa cập nhật' : birthDateFormatter.format(new Date(`${horse.dateOfBirth}T00:00:00Z`))}</dd></div>
                      <div><dt>Màu lông</dt><dd>{horse.color || 'Chưa cập nhật'}</dd></div>
                      <div><dt>Ô chuồng</dt><dd>{horse.stallCode ?? (horse.stallId == null ? 'Chưa xếp' : `#${horse.stallId}`)}</dd></div>
                      {horse.trainingLocked && <div><dt>Khóa huấn luyện</dt><dd>Đang khóa</dd></div>}
                    </dl>
                    <div className="owner-horse-page-stats"><div><span>Cân nặng gần nhất</span><strong>{horse.weight ?? 'Chưa cập nhật'} {horse.weight != null && <small>kg</small>}</strong></div><div><span>Trạng thái hồ sơ</span><strong>{horseRegistrationStatuses[horse.registrationStatus] || 'Chưa cập nhật'}</strong></div></div>
                    {horse.reviewReason && <p className="owner-horse-page-note">{horse.reviewReason}</p>}
                    <div className="owner-registration-details">
                      <div className="owner-horse-controls">
                        <button className="owner-secondary-button" type="button" aria-expanded={detailId === horse.apiId}
                          aria-controls={detailId === horse.apiId ? 'owner-horse-details' : undefined}
                          onClick={(event) => {
                            detailsTrigger.current = event.currentTarget
                            if (detailId === horse.apiId) closeHorseDetails()
                            else selectHorseDetails(horse.apiId)
                          }}>Xem chi tiết</button>
                        {editable && <button className="owner-secondary-button" type="button" disabled={pendingEdit !== null} onClick={() => openEditHorse(horse.apiId)}>Sửa hồ sơ</button>}
                        {editable && horse.lifeStatus !== 'ACTIVE' && horse.stallId == null && <button className="owner-secondary-button owner-delete-button" type="button" disabled={deleting} onClick={() => { setActionError(''); setDeleteTarget(horse.apiId) }}>Xóa hồ sơ</button>}
                        <button className="owner-secondary-button" type="button" aria-expanded={openRegistration === horse.apiId} onClick={() => setOpenRegistration(openRegistration === horse.apiId ? null : horse.apiId)}>{editable ? 'Giấy tờ và nộp hồ sơ' : 'Xem giấy tờ'}</button>
                      </div>
                      {deleteTarget === horse.apiId && <div className="owner-delete-confirm" role="group" aria-label={`Xác nhận xóa ${horse.name}`}>
                        <p>Xóa hồ sơ <strong>{horse.name}</strong> ({horse.id}) khỏi danh sách?</p>
                        <div className="owner-horse-controls">
                          <button className="owner-secondary-button" type="button" disabled={deleting} onClick={() => setDeleteTarget(null)}>Giữ hồ sơ</button>
                          <button className="owner-primary-button owner-delete-button" type="button" disabled={deleting} onClick={() => handleDelete(horse)}>{deleting ? 'Đang xóa…' : 'Xác nhận xóa'}</button>
                        </div>
                      </div>}
                      {openRegistration === horse.apiId && (
                        <HorseRegistration horse={horse} token={token} maxFileBytes={limits.maxFileBytes} editable={editable} onSubmitted={() => {
                          setOpenRegistration(null)
                          setNotice('Đã nộp hồ sơ ngựa.')
                          refresh().catch(() => {})
                        }} />
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="owner-empty-state"><span aria-hidden="true"><HorseIcon /></span><h3>{filter !== 'all' || healthFilter !== 'all' || search.trim() ? 'Không tìm thấy hồ sơ phù hợp' : 'Chưa có hồ sơ ngựa'}</h3><p>{filter !== 'all' || healthFilter !== 'all' || search.trim() ? 'Thử từ khóa khác hoặc đổi bộ lọc.' : 'Các hồ sơ ngựa của bạn sẽ xuất hiện tại đây.'}</p></div>
        )}
        {!loading && !listError && totalPages > 1 && (
          <nav className="owner-pagination" aria-label="Phân trang hồ sơ ngựa">
            <button className="owner-secondary-button" type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Trang trước</button>
            <span>Trang {currentPage + 1} / {totalPages}</span>
            <button className="owner-secondary-button" type="button" disabled={currentPage >= totalPages - 1} onClick={() => setPage(currentPage + 1)}>Trang sau</button>
          </nav>
        )}
      </section>

      {originalHorse && (
          <dialog ref={dialogRef} className="owner-modal owner-add-horse-modal" aria-labelledby="owner-add-horse-title" aria-describedby="owner-add-horse-intro" onCancel={(event) => { if (isSaving) event.preventDefault(); else setOriginalHorse(null) }}>
            <div className="owner-modal-heading"><h2 id="owner-add-horse-title">{originalHorse.id == null ? 'Thêm hồ sơ ngựa' : 'Sửa hồ sơ ngựa'}</h2><button type="button" className="owner-modal-close" onClick={() => setOriginalHorse(null)} aria-label="Đóng" disabled={isSaving}>×</button></div>
            <p className="owner-modal-intro" id="owner-add-horse-intro">
              Nhập thông tin cơ bản, định danh và phả hệ. Tuổi được tính tự động từ ngày sinh.
            </p>
            <form className="owner-horse-form" onSubmit={handleSubmit}>
              {originalHorse.id == null && <label className="owner-form-field owner-form-field-wide"><span>Loại hồ sơ</span><select value={creatingAdmission ? 'admission' : 'profile'} disabled={isSaving || form.id != null} onChange={(event) => setCreatingAdmission(event.target.value === 'admission')}><option value="admission">Đăng ký nhập chuồng</option><option value="profile">Chỉ lưu lý lịch ngựa</option></select></label>}
              <div className="owner-photo-upload owner-form-field-wide">
                <div className="owner-photo-preview">{form.photo ? <img src={form.photo} alt="Ảnh ngựa đã chọn" /> : <HorseIcon />}</div>
                <div>
                  <label className="owner-form-field"><span>Ảnh đại diện</span><input type="file" name="photo" accept={limits.photoTypes.join(',')} onChange={handlePhotoChange} disabled={isReadingPhoto || isSaving} aria-describedby="owner-photo-help owner-photo-error" aria-invalid={Boolean(photoError)} /></label>
                  <p id="owner-photo-help" className="owner-photo-help">{limits.photoTypes.map((type) => type.replace('image/', '').toUpperCase()).join(', ')}{limits.maxFileBytes > 0 && `, tối đa ${limits.maxFileBytes / 1024 / 1024} MB`}.</p>
                  {isReadingPhoto && <p className="owner-photo-help" role="status">Đang xử lý ảnh…</p>}
                  {(form.photo || photoError) && <button className="owner-photo-remove" type="button" disabled={isSaving} onClick={() => { photoRequest.current += 1; setForm((current) => ({ ...current, photo: '', file: null })); setPhotoError(''); setIsReadingPhoto(false) }}>Bỏ ảnh</button>}
                  <p id="owner-photo-error" className="owner-form-error" role={photoError ? 'alert' : undefined}>{photoError}</p>
                </div>
              </div>
              <label className="owner-form-field owner-form-field-wide"><span>Tên ngựa</span><input autoFocus name="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Nhập tên ngựa" required maxLength={100} /></label>
              <label className="owner-form-field"><span>Giống</span><select value={form.breed} onChange={(event) => setForm({ ...form, breed: event.target.value })}><option value="">Chưa cập nhật</option>{Object.entries(horseBreeds).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
              <label className="owner-form-field"><span>Giới tính</span><select value={form.gender} required onChange={(event) => setForm({ ...form, gender: event.target.value })}><option value="" disabled>Chọn giới tính</option>{Object.entries(horseSexes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
              <label className="owner-form-field"><span>Ngày sinh</span><input type="date" name="dateOfBirth" max={getOwnerToday()} required={creatingAdmission || originalHorse.admissionId != null} value={form.dateOfBirth} onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })} /></label>
              <label className="owner-form-field"><span>Tuổi (tự tính)</span><input value={age === null ? '' : `${age} tuổi`} placeholder="Chọn ngày sinh để tính tuổi" readOnly /></label>
              <label className="owner-form-field"><span>Màu lông</span><input name="color" value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} placeholder="Ví dụ: Nâu hạt dẻ" maxLength={50} /></label>
              <label className="owner-form-field"><span>Cân nặng (kg)</span><input type="number" name="weight" min="0.1" max="9999.9" step="0.1" value={form.weight} onChange={(event) => setForm({ ...form, weight: event.target.value })} placeholder="Ví dụ: 500" /></label>
              <label className="owner-form-field"><span>Mã microchip</span><input name="microchipId" inputMode="numeric" pattern="[0-9]{15}" maxLength={15} title="Gồm đúng 15 chữ số, hoặc để trống" value={form.microchipId} onChange={(event) => setForm({ ...form, microchipId: event.target.value })} placeholder="15 chữ số, có thể để trống" /></label>
              <label className="owner-form-field"><span>Số đăng ký</span><input name="registrationNo" maxLength={30} value={form.registrationNo} onChange={(event) => setForm({ ...form, registrationNo: event.target.value })} placeholder="Số trên giấy đăng ký" /></label>
              <label className="owner-form-field"><span>Ngựa bố</span><input name="sireId" type="number" min="1" step="1" list="owner-sire-options" value={form.sireId} onChange={(event) => setForm({ ...form, sireId: event.target.value })} placeholder="ID ngựa bố đã có" aria-describedby="owner-parent-help" /></label>
              <label className="owner-form-field"><span>Ngựa mẹ</span><input name="damId" type="number" min="1" step="1" list="owner-dam-options" value={form.damId} onChange={(event) => setForm({ ...form, damId: event.target.value })} placeholder="ID ngựa mẹ đã có" aria-describedby="owner-parent-help" /></label>
              <datalist id="owner-sire-options">{horses.filter((horse) => horse.sexCode === 'MALE' && horse.apiId !== originalHorse.id).map((horse) => <option key={horse.apiId} value={horse.apiId} label={`${horse.name} · ${horse.id}`} />)}</datalist>
              <datalist id="owner-dam-options">{horses.filter((horse) => horse.sexCode === 'FEMALE' && horse.apiId !== originalHorse.id).map((horse) => <option key={horse.apiId} value={horse.apiId} label={`${horse.name} · ${horse.id}`} />)}</datalist>
              <p id="owner-parent-help" className="owner-photo-help owner-form-field-wide">Chọn ngựa gợi ý hoặc nhập ID ngựa bố/mẹ đã có trong hệ thống. Để trống nếu chưa có thông tin.</p>
              <label className="owner-form-field owner-form-field-wide"><span>Tiền sử sức khỏe</span><textarea value={form.medicalHistory} maxLength={1000} onChange={(event) => setForm({ ...form, medicalHistory: event.target.value })} /></label>
              {(creatingAdmission || originalHorse.admissionId != null) && <PreviousRacesFields
                races={form.previousRaces ?? originalHorse.previousRaces ?? []}
                onChange={updatePreviousRaces}
                disabled={isSaving}
              />}
              {formError && <p className="owner-form-error" role="alert">{formError}</p>}
              <div className="owner-modal-actions"><button className="owner-secondary-button" type="button" onClick={() => setOriginalHorse(null)} disabled={isSaving}>Hủy</button><button className="owner-primary-button" type="submit" disabled={isReadingPhoto || isSaving || Boolean(photoError)}>{isSaving ? 'Đang lưu…' : isReadingPhoto ? 'Đang xử lý ảnh…' : 'Lưu hồ sơ'}</button></div>
            </form>
          </dialog>
      )}
    </OwnerLayout>
  )
}
