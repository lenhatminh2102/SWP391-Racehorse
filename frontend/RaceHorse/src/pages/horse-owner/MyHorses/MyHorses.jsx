import { useEffect, useRef, useState } from 'react'
import { listOwnerAdmissions, saveAdmission, uploadAdmissionDocument } from '../../../../api/admissionService.js'
import { apiAssetUrl } from '../../../../api/apiClient.js'
import {
  deleteHorsePhoto, getUploadLimits, horseBreeds, horseDocumentTypes, horseHealthStatuses, horseRegistrationStatuses, horseSexes,
} from '../../../../api/horseService.js'
import { canDeleteOwnerHorse, canAmendOwnerHorse, getOwnerRegistrationStatus, horseToForm, isAdmittedOwnerHorse, latestOwnerAdmissions, toDossierRequest, toSaveHorseRequest } from '../../../../api/horseForm.js'
import { getEditableOwnerHorse, submitOwnerHorse, updateOwnerHorse, uploadOwnerHorsePhoto } from '../../../../api/ownerService.js'
import { registrationDocumentType } from '../../../../api/ownerRegistrationDocuments.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import { calculateHorseAge, getOwnerToday } from '../horseDates.js'
import OwnerLayout, { RegistrationBadge } from '../OwnerLayout.jsx'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import DraftDelete from './DraftDelete.jsx'
import HorseDetails from './HorseDetails.jsx'
import { HorseDocumentCards } from './HorseDocumentCards.jsx'
import { PreviousRacesFields } from './PreviousRaces.jsx'
import './MyHorses.css'

const photoDefaults = { maxFileBytes: 5 * 1024 * 1024, photoTypes: ['image/jpeg', 'image/png', 'image/webp'] }

function HorseIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></svg>
}

function HorseCardImage({ photo, name }) {
  const [missing, setMissing] = useState(false)
  if (!photo || missing) {
    const initials = (name || '').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('')
    return <span aria-hidden="true" className="owner-horse-initials">{initials || '—'}</span>
  }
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
  const admissions = useApiQuery(listOwnerAdmissions, token)
  const latestAdmissions = latestOwnerAdmissions(admissions.data ?? [])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [healthFilter, setHealthFilter] = useState('all')
  const [page, setPage] = useState(0)
  const [limits, setLimits] = useState(photoDefaults)
  const [startNew] = useState(() => new URLSearchParams(window.location.search).get('new') === '1' && initialHorseId == null)
  const [openRegistration, setOpenRegistration] = useState(null)
  const [detailId, setDetailId] = useState(() => initialHorseId ?? linkedHorseId())
  const [detailRevision, setDetailRevision] = useState(0)
  const [originalHorse, setOriginalHorse] = useState(() => startNew ? {} : null)
  const [actionError, setActionError] = useState('')
  const [pendingEdit, setPendingEdit] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [form, setForm] = useState(() => startNew ? { ...horseToForm(), photo: '' } : null)
  const [saveIntent, setSaveIntent] = useState('')
  const [documentFiles, setDocumentFiles] = useState({})
  const [uploadedDocuments, setUploadedDocuments] = useState({})
  const [formError, setFormError] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [isReadingPhoto, setIsReadingPhoto] = useState(false)
  const [notice, setNotice] = useState('')
  const dialogRef = useRef(null)
  const photoInput = useRef(null)
  const detailsTrigger = useRef(null)
  const [focusSubmission, setFocusSubmission] = useState(false)
  const photoRequest = useRef(0)
  const saveTarget = useRef({})
  const age = calculateHorseAge(form?.dateOfBirth)
  const isNewHorse = originalHorse?.id == null
  const isAdmissionForm = isNewHorse || originalHorse?.admissionId != null
  const hasRegistration = Boolean(uploadedDocuments[registrationDocumentType] || documentFiles[registrationDocumentType]?.size)
  const term = search.trim().toLocaleLowerCase('vi')
  const visibleHorses = horses.filter((horse) =>
    (filter === 'all' || getOwnerRegistrationStatus(horse.registrationStatus, latestAdmissions.get(horse.apiId)) === filter)
    && (healthFilter === 'all' || (healthFilter === 'UNASSESSED' ? !horse.healthStatus : horse.healthStatus === healthFilter))
    && `${horse.name} ${horse.id}`.toLocaleLowerCase('vi').includes(term))
  const hasFilters = Boolean(term || filter !== 'all' || healthFilter !== 'all')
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
    dialog.querySelector('[name="name"]').focus({ preventScroll: true })
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      photoRequest.current += 1
      dialog.close()
      document.body.style.overflow = previousOverflow
    }
  }, [originalHorse])

  useEffect(() => {
    if (startNew) {
      const url = new URL(window.location.href)
      url.searchParams.delete('new')
      window.history.replaceState(window.history.state, '', url)
    }
    function syncDetail() { setDetailId(initialHorseId ?? linkedHorseId()) }
    window.addEventListener('popstate', syncDetail)
    return () => window.removeEventListener('popstate', syncDetail)
  }, [startNew, initialHorseId])

  function openHorseForm(horse = {}) {
    saveTarget.current = { horseId: horse.id, admissionId: horse.admissionId }
    setDocumentFiles({})
    setUploadedDocuments({})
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
    if (pendingEdit !== null) return
    setPendingEdit(id)
    setActionError('')
    try {
      const { horse, admission } = await getEditableOwnerHorse(id, token, user)
      openHorseForm({
        ...horse,
        admissionId: admission?.status === 'REJECTED' ? undefined : admission?.id,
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

    const shouldSubmit = event.nativeEvent.submitter?.value === 'submit'
    if (!originalHorse || isReadingPhoto || isSaving || (photoError && (shouldSubmit || !isNewHorse))) return
    const target = saveTarget.current
    const documentsToUpload = isNewHorse
      ? Object.entries(documentFiles).filter(([type, file]) => file && file !== uploadedDocuments[type])
      : []

    if (isNewHorse) {
      const invalidDocument = documentsToUpload.find(([, file]) => !file.size || !/\.(pdf|jpe?g|png)$/i.test(file.name)
        || (limits.maxFileBytes > 0 && file.size > limits.maxFileBytes))
      if (invalidDocument) {
        setFormError(`${horseDocumentTypes[invalidDocument[0]]} cần tệp PDF, JPG hoặc PNG có dữ liệu và đúng giới hạn dung lượng.`)
        return
      }
      if (shouldSubmit && (!form.photo || !hasRegistration)) {
        setFormError('Thêm ảnh đại diện và giấy đăng ký ngựa trước khi nộp hồ sơ.')
        return
      }
    }
    setIsSaving(true)
    setSaveIntent(shouldSubmit ? 'submit' : 'draft')
    let fieldsSaved = false
    try {
      const values = { ...form, id: target.horseId }
      const body = toSaveHorseRequest(values)
      const dossier = isAdmissionForm ? toDossierRequest(body, form.previousRaces) : null
      if (target.horseId != null) await getEditableOwnerHorse(target.horseId, token, user)
      if (dossier) {
        const saved = await saveAdmission({ id: target.admissionId, body: dossier, token })
        target.admissionId = saved.id
        target.horseId = saved.horse.id
        fieldsSaved = true
        if (body.weightKg !== (saved.horse.weightKg == null ? null : Number(saved.horse.weightKg))) {
          await updateOwnerHorse(target.horseId, { ...values, id: target.horseId })
        }
      } else {
        const saved = await updateOwnerHorse(target.horseId, values)
        target.horseId = saved.id
        fieldsSaved = true
      }
      if (form.file) {
        await uploadOwnerHorsePhoto(target.horseId, form.file)
        setForm((current) => ({ ...current, file: null }))
      } else if (!form.photo && originalHorse.photoUrl) {
        await deleteHorsePhoto({ id: target.horseId, token })
      }
      for (const [docType, file] of documentsToUpload) {
        await uploadAdmissionDocument({ id: target.admissionId, docType, file, token })
        setUploadedDocuments((current) => ({ ...current, [docType]: file }))
      }
      if (shouldSubmit) await submitOwnerHorse(target.horseId, target.admissionId)
      admissions.reload()
      refresh().catch(() => {})
      setOriginalHorse(null)
      if (detailId === target.horseId) setDetailRevision((revision) => revision + 1)
      if (shouldSubmit) selectHorseDetails(target.horseId, true)
      setNotice(shouldSubmit ? 'Đã nộp hồ sơ. Câu lạc bộ sẽ xem xét hồ sơ này.'
        : originalHorse.id == null ? 'Đã lưu bản nháp. Bạn có thể chỉnh sửa và nộp sau.' : 'Đã cập nhật bản nháp.')
    } catch (error) {
      if (fieldsSaved) {
        const horseId = saveTarget.current.horseId
        setForm((current) => ({ ...current, id: horseId }))
        admissions.reload()
        refresh().catch(() => {})
      }
      setFormError(fieldsSaved
        ? `Đã lưu thông tin cơ bản vào bản nháp. ${error.message}`
        : error.message)
    } finally {
      setIsSaving(false)
    }
  }

  function selectHorseDetails(id, showDocuments = false, submit = false) {
    setFocusSubmission(submit)
    setNotice('')
    setOpenRegistration(showDocuments ? id : null)
    setActionError('')
    if (initialAdmissionId == null) {
      const url = new URL(window.location.href)
      if (id == null) url.searchParams.delete('horseId')
      else url.searchParams.set('horseId', id)
      window.history.pushState(window.history.state, '', url)
    }
    setDetailId(id)
  }

  function closeHorseDetails() {
    if (initialAdmissionId != null) {
      window.location.replace('/owner/horses')
      return
    }
    selectHorseDetails(null)
    requestAnimationFrame(() => (document.getElementById(`owner-horse-link-${detailsTrigger.current}`) ?? document.getElementById('owner-horses-heading'))?.focus())
  }

  function handleDeleted(name) {
    if (detailId != null) closeHorseDetails()
    setNotice(`Đã xóa hồ sơ ${name}.`)
    admissions.reload()
    refresh().catch(() => {})
  }

  return (
    <OwnerLayout user={user} page="horses" horseCount={loading || listError ? undefined : horses.length}>
      {detailId == null && <div className="owner-directory-heading">
        <DashboardHeading title="Ngựa của tôi" description="Quản lý từng hồ sơ ngựa, từ bản nháp đến khi được câu lạc bộ tiếp nhận.">
          <button className="owner-primary-button" type="button" disabled={pendingEdit !== null} onClick={() => openHorseForm()}><span aria-hidden="true">+</span> Thêm ngựa</button>
        </DashboardHeading>
      </div>}

      {notice && <p className="owner-inline-notice" role="status">{notice}</p>}
      {actionError && <p className="owner-form-error" role="alert">{actionError}</p>}
      {detailId != null && <HorseDetails key={`${detailId}:${detailRevision}`} id={detailId} admissionId={detailId === initialHorseId ? initialAdmissionId : undefined} token={token} user={user} horses={horses}
        onEdit={openEditHorse} editPending={pendingEdit !== null}
        maxFileBytes={limits.maxFileBytes} documentsOpen={openRegistration === detailId}
        onToggleDocuments={() => { setFocusSubmission(false); setOpenRegistration(openRegistration === detailId ? null : detailId) }}
        focusSubmission={openRegistration === detailId && focusSubmission}
        onOpenSubmission={() => { setFocusSubmission(true); setOpenRegistration(detailId) }}
        onDeleted={handleDeleted}
        onClose={closeHorseDetails} onUpdated={() => { admissions.reload(); refresh().catch(() => {}) }} />}

      {detailId == null && <section className="owner-section owner-horses-page" aria-labelledby="owner-horses-heading">
        <div className="owner-section-heading owner-horses-toolbar">
          <h2 id="owner-horses-heading" tabIndex={-1}>Danh sách ngựa {!loading && !listError && <span className="owner-ledger-count">({total})</span>}</h2>
          <div className="owner-horse-controls">
            <label className="owner-search"><span className="owner-sr-only">Tìm ngựa</span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10" cy="10" r="6" /><path d="m15 15 5 5" /></svg><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} placeholder="Tìm theo tên hoặc mã ngựa" /></label>
            <details className="owner-filter-menu" onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
            }} onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.currentTarget.open = false
                event.currentTarget.querySelector('summary').focus()
              }
            }}>
              <summary>Bộ lọc{filter !== 'all' || healthFilter !== 'all' ? ' · Đang áp dụng' : ''}</summary>
              <div className="owner-filter-options">
                <div className="owner-filter">
                  <label htmlFor="horse-registration-filter">Trạng thái hồ sơ</label>
                  <select id="horse-registration-filter" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(0) }}>
                    <option value="all">Tất cả trạng thái</option>
                    {Object.entries(horseRegistrationStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                  </select>
                </div>
                <div className="owner-filter">
                  <label htmlFor="horse-health-filter">Tình trạng sức khỏe</label>
                  <select id="horse-health-filter" value={healthFilter} onChange={(event) => { setHealthFilter(event.target.value); setPage(0) }}>
                    <option value="all">Tất cả sức khỏe</option>
                    <option value="UNASSESSED">Chưa đánh giá</option>
                    {Object.entries(horseHealthStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                  </select>
                </div>
              </div>
            </details>
          </div>
        </div>

        {loading ? (
          <div className="owner-empty-state" role="status"><p>Đang tải danh sách ngựa…</p></div>
        ) : listError ? (
          <div className="owner-empty-state"><p role="alert">{listError}</p><button className="owner-secondary-button" type="button" onClick={() => refresh().catch(() => {})}>Tải lại danh sách</button></div>
        ) : total > 0 ? (
          <div className="owner-horse-collection">
            {visibleHorses.slice(currentPage * 20, (currentPage + 1) * 20).map((horse) => (
              <article className="owner-horse-tile" key={horse.apiId}>
                <div className="owner-horse-thumbnail"><HorseCardImage key={horse.photo} photo={apiAssetUrl(horse.photo)} name={horse.name} /></div>
                <div className="owner-horse-tile-body">
                  <div className="owner-horse-tile-heading">
                    <p className="owner-horse-code">{horse.id}</p>
                    <h3><a id={`owner-horse-link-${horse.apiId}`} href={`/owner/horses?horseId=${horse.apiId}`} onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                      event.preventDefault()
                      detailsTrigger.current = horse.apiId
                      selectHorseDetails(horse.apiId)
                    }}>{horse.name}<span aria-hidden="true"> ↗</span></a></h3>
                    <p className="owner-horse-description">{[horse.breed, horse.age].filter((value) => value && value !== 'Chưa cập nhật').join(' · ')}</p>
                  </div>
                  <RegistrationBadge status={horse.registrationStatus} admission={latestAdmissions.get(horse.apiId)} />
                  <dl className="owner-horse-tile-facts">
                    <div><dt>Sức khỏe</dt><dd>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</dd></div>
                    <div><dt>Ô chuồng</dt><dd>{horse.stallCode || 'Chưa xếp chuồng'}</dd></div>
                  </dl>
                  {!admissions.loading && !admissions.error && canAmendOwnerHorse(horse, user, latestAdmissions.get(horse.apiId)) && (
                    <div className="owner-horse-controls owner-tile-draft-actions">
                      {canDeleteOwnerHorse(horse, user, latestAdmissions.get(horse.apiId)) &&
                        <DraftDelete id={horse.apiId} name={horse.name} token={token} user={user} onDeleted={handleDeleted} />}
                      <button className="owner-secondary-button" type="button" disabled={pendingEdit !== null} onClick={() => openEditHorse(horse.apiId)}>Chỉnh sửa</button>
                      <button className="owner-primary-button" type="button" onClick={() => {
                        detailsTrigger.current = horse.apiId
                        selectHorseDetails(horse.apiId, true, true)
                      }}>{horse.registrationStatus === 'REJECTED' && latestAdmissions.get(horse.apiId)?.status !== 'RETURNED' ? 'Nộp lại hồ sơ' : 'Nộp hồ sơ'}</button>
                    </div>
                  )}
                  <div className="owner-horse-shortcuts">
                    {admissions.data && isAdmittedOwnerHorse(horse, latestAdmissions.get(horse.apiId)) && <>
                      <a href={`/owner/health?horseId=${horse.apiId}`}>Sức khỏe</a>
                      <a href={`/owner/training?horse=${horse.apiId}&view=plans`}>Huấn luyện</a>
                    </>}
                    <button type="button" aria-label={`Giấy tờ của ${horse.name}`} onClick={() => {
                      detailsTrigger.current = horse.apiId
                      selectHorseDetails(horse.apiId, true)
                    }}>Giấy tờ</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="owner-empty-state"><span aria-hidden="true"><HorseIcon /></span><h3>{hasFilters ? 'Không tìm thấy hồ sơ phù hợp' : 'Chưa có hồ sơ ngựa'}</h3><p>{hasFilters ? 'Thử từ khóa khác hoặc đổi bộ lọc.' : 'Thêm ngựa đầu tiên để tạo hồ sơ hoặc đăng ký nhập chuồng.'}</p>{hasFilters && <button className="owner-secondary-button" type="button" onClick={() => { setSearch(''); setFilter('all'); setHealthFilter('all'); setPage(0) }}>Xóa bộ lọc</button>}</div>
        )}
        {!loading && !listError && totalPages > 1 && (
          <nav className="owner-pagination" aria-label="Phân trang hồ sơ ngựa">
            <button className="owner-secondary-button" type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Trang trước</button>
            <span>Trang {currentPage + 1} / {totalPages}</span>
            <button className="owner-secondary-button" type="button" disabled={currentPage >= totalPages - 1} onClick={() => setPage(currentPage + 1)}>Trang sau</button>
          </nav>
        )}
      </section>}

      {originalHorse && (
          <dialog ref={dialogRef} className="owner-modal owner-add-horse-modal" aria-labelledby="owner-add-horse-title" aria-describedby="owner-add-horse-intro" onCancel={(event) => { if (isSaving) event.preventDefault(); else setOriginalHorse(null) }}>
            <div className="owner-modal-heading"><h2 id="owner-add-horse-title">{originalHorse.id == null ? 'Thêm hồ sơ ngựa' : 'Sửa hồ sơ ngựa'}</h2><button type="button" className="owner-modal-close" onClick={() => setOriginalHorse(null)} aria-label="Đóng" disabled={isSaving}>×</button></div>
            <p className="owner-modal-intro" id="owner-add-horse-intro">
              {isAdmissionForm ? 'Nhập tên, giới tính và ngày sinh để lưu bản nháp.' : 'Nhập tên và giới tính để lưu bản nháp.'}
            </p>
            <form className="owner-horse-form" onSubmit={handleSubmit}>
              <div className="owner-photo-upload owner-form-field-wide">
                <span className="owner-photo-label">Ảnh đại diện</span>
                <input ref={photoInput} type="file" name="photo" aria-label="Ảnh đại diện" hidden accept={limits.photoTypes.join(',')}
                  onChange={handlePhotoChange} disabled={isReadingPhoto || isSaving} />
                <span id="owner-photo-help" className="owner-sr-only">{limits.photoTypes.map((type) => type.replace('image/', '').toUpperCase()).join(', ')}{limits.maxFileBytes > 0 && `, tối đa ${limits.maxFileBytes / 1024 / 1024} MB`}.</span>
                <div className="owner-photo-actions">
                  {form.photo && <img className="owner-photo-preview" src={form.photo} alt="Ảnh đại diện của ngựa" />}
                  <button className="owner-secondary-button" type="button" disabled={isReadingPhoto || isSaving}
                    aria-describedby={photoError ? 'owner-photo-help owner-photo-error' : 'owner-photo-help'}
                    onClick={() => photoInput.current?.click()}>{isReadingPhoto ? 'Đang xử lý ảnh…' : 'Tải ảnh lên'}</button>
                  {!isNewHorse && (form.photo || photoError) && <button className="owner-photo-remove" type="button" disabled={isSaving} onClick={() => { photoRequest.current += 1; setForm((current) => ({ ...current, photo: '', file: null })); setPhotoError(''); setIsReadingPhoto(false) }}>Bỏ ảnh</button>}
                </div>
                {photoError && <p id="owner-photo-error" className="owner-form-error" role="alert">{photoError}</p>}
              </div>
              <h3 className="owner-form-subheading owner-form-field-wide">Lý lịch ngựa</h3>
              <label className="owner-form-field owner-form-field-wide"><span>Tên ngựa (bắt buộc)</span><input name="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Nhập tên ngựa" required maxLength={100} /></label>
              <label className="owner-form-field"><span>Giống</span><select value={form.breed} onChange={(event) => setForm({ ...form, breed: event.target.value })}><option value="">Chưa cập nhật</option>{Object.entries(horseBreeds).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
              <label className="owner-form-field"><span>Giới tính (bắt buộc)</span><select value={form.gender} required onChange={(event) => setForm({ ...form, gender: event.target.value })}><option value="" disabled>Chọn giới tính</option>{Object.entries(horseSexes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
              <label className="owner-form-field"><span>Ngày sinh{isAdmissionForm && ' (bắt buộc)'}</span><input type="date" name="dateOfBirth" max={getOwnerToday()} required={isAdmissionForm} value={form.dateOfBirth} onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })} /></label>
              <label className="owner-form-field"><span>Tuổi (tự tính)</span><input value={age === null ? '' : `${age} tuổi`} placeholder="Chọn ngày sinh để tính tuổi" readOnly /></label>
              <label className="owner-form-field"><span>Màu lông</span><input name="color" value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} placeholder="Ví dụ: Nâu hạt dẻ" maxLength={50} /></label>
              <label className="owner-form-field"><span>Cân nặng (kg)</span><input type="number" name="weight" min="0.1" max="9999.9" step="0.1" value={form.weight} onChange={(event) => setForm({ ...form, weight: event.target.value })} placeholder="Ví dụ: 500" /></label>
              <h3 className="owner-form-subheading owner-form-field-wide">Định danh và phả hệ</h3>
              <label className="owner-form-field"><span>Mã microchip</span><input name="microchipId" inputMode="numeric" pattern="[0-9]{15}" maxLength={15} title="Gồm đúng 15 chữ số, hoặc để trống" value={form.microchipId} onChange={(event) => setForm({ ...form, microchipId: event.target.value })} placeholder="15 chữ số, có thể để trống" /></label>
              <label className="owner-form-field"><span>Số đăng ký</span><input name="registrationNo" maxLength={30} value={form.registrationNo} onChange={(event) => setForm({ ...form, registrationNo: event.target.value })} placeholder="Số trên giấy đăng ký" /></label>
              <label className="owner-form-field"><span>Ngựa bố</span><input name="sireId" type="number" min="1" step="1" list="owner-sire-options" value={form.sireId} onChange={(event) => setForm({ ...form, sireId: event.target.value })} placeholder="ID ngựa bố đã có" aria-describedby="owner-parent-help" /></label>
              <label className="owner-form-field"><span>Ngựa mẹ</span><input name="damId" type="number" min="1" step="1" list="owner-dam-options" value={form.damId} onChange={(event) => setForm({ ...form, damId: event.target.value })} placeholder="ID ngựa mẹ đã có" aria-describedby="owner-parent-help" /></label>
              <datalist id="owner-sire-options">{horses.filter((horse) => horse.sexCode === 'MALE' && horse.apiId !== originalHorse.id).map((horse) => <option key={horse.apiId} value={horse.apiId} label={`${horse.name} · ${horse.id}`} />)}</datalist>
              <datalist id="owner-dam-options">{horses.filter((horse) => horse.sexCode === 'FEMALE' && horse.apiId !== originalHorse.id).map((horse) => <option key={horse.apiId} value={horse.apiId} label={`${horse.name} · ${horse.id}`} />)}</datalist>
              <p id="owner-parent-help" className="owner-photo-help owner-form-field-wide">Chọn ngựa gợi ý hoặc nhập ID ngựa bố/mẹ đã có trong hệ thống. Để trống nếu chưa có thông tin.</p>
              <h3 className="owner-form-subheading owner-form-field-wide">Sức khỏe</h3>
              <label className="owner-form-field owner-form-field-wide"><span>Tiền sử sức khỏe</span><textarea value={form.medicalHistory} maxLength={1000} onChange={(event) => setForm({ ...form, medicalHistory: event.target.value })} /></label>
              {isAdmissionForm && <PreviousRacesFields
                races={form.previousRaces ?? originalHorse.previousRaces ?? []}
                onChange={updatePreviousRaces}
                disabled={isSaving}
              />}
              {isNewHorse && (
                <section className="owner-form-field-wide owner-form-documents" aria-labelledby="owner-new-documents">
                  <h3 className="owner-form-subheading" id="owner-new-documents">Giấy tờ hồ sơ</h3>
                  <p className="owner-photo-help" id="owner-new-documents-help">Cần ảnh đại diện và giấy đăng ký ngựa để nộp. Chọn tệp PDF, JPG hoặc PNG{limits.maxFileBytes > 0 && `, tối đa ${limits.maxFileBytes / 1024 / 1024} MB mỗi tệp`}.</p>
                  <HorseDocumentCards includeOther>
                    {(type, label) => {
                      const file = documentFiles[type]
                      const saved = uploadedDocuments[type]
                      return <div className="owner-document-upload">
                        <input name={`document-${type}`} type="file" accept=".pdf,.jpg,.jpeg,.png"
                          aria-label={`Chọn tệp ${label.toLocaleLowerCase('vi')}`} aria-describedby="owner-new-documents-help"
                          disabled={isSaving} onChange={(event) => {
                            const selectedFile = event.target.files[0]
                            if (selectedFile) setDocumentFiles((current) => ({ ...current, [type]: selectedFile }))
                          }} />
                        {saved && <p role="status">Đã lưu {saved.name}</p>}
                        {file && file !== saved && <button type="button" className="owner-secondary-button" disabled={isSaving}
                          onClick={(event) => {
                            event.currentTarget.form.elements.namedItem(`document-${type}`).value = ''
                            setDocumentFiles((current) => ({ ...current, [type]: null }))
                          }}>
                          Bỏ tệp đã chọn
                        </button>}
                      </div>
                    }}
                  </HorseDocumentCards>
                </section>
              )}
              {formError && <p className="owner-form-error" role="alert">{formError}</p>}
              <div className="owner-modal-actions">
                <button className="owner-secondary-button" type="button" onClick={() => setOriginalHorse(null)} disabled={isSaving}>Hủy</button>
                <button className="owner-secondary-button" type="submit" value="draft" disabled={isReadingPhoto || isSaving || (!isNewHorse && Boolean(photoError))}>
                  {isSaving && saveIntent === 'draft' ? 'Đang lưu…' : 'Lưu bản nháp'}
                </button>
                {isNewHorse && (
                  <button className="owner-primary-button" type="submit" value="submit" aria-describedby="owner-new-documents-help"
                    disabled={isReadingPhoto || isSaving || Boolean(photoError) || !form.photo || !hasRegistration}>
                    {isSaving && saveIntent === 'submit' ? 'Đang nộp…' : 'Nộp hồ sơ'}
                  </button>
                )}
              </div>
            </form>
          </dialog>
      )}
    </OwnerLayout>
  )
}
