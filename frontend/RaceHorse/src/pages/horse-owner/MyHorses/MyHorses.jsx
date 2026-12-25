import { confirmAdmission } from '../../../features/horses/confirmAdmission.js'
import { useEffect, useRef, useState } from 'react'
import { listOwnerAdmissions, saveAdmission, uploadAdmissionDocument } from '../../../../client-api/admissionService.js'
import { apiAssetUrl } from '../../../../client-api/apiClient.js'
import {
  deleteHorsePhoto, getUploadLimits, horseBreeds, horseDocumentTypes, horseHealthStatuses, horseRegistrationStatuses, horseSexes,
} from '../../../../client-api/horseService.js'
import { canDeleteOwnerHorse, canAmendOwnerHorse, getOwnerRegistrationStatus, horseToForm, isAdmittedOwnerHorse, latestOwnerAdmissions, toDossierRequest, toSaveHorseRequest } from '../../../../client-api/horseForm.js'
import { getEditableOwnerHorse, submitOwnerHorse, updateOwnerHorse, uploadOwnerHorsePhoto } from '../../../../client-api/ownerService.js'

import FilePreview from '../../../components/ui/FilePreview.jsx'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import { catalogPackages } from '../../../../client-api/packageFields.js'
import { hasPackagePrices } from '../../../../client-api/packageCatalogUpdates.js'
import ServicePackageBadge from '../../../components/ui/ServicePackageBadge.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'
import { canRequestReschedule } from '../../../features/horses/admissionReschedule.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import useServicePackageCatalog from '../../../hooks/useServicePackageCatalog.js'
import { admissionAgeLabel, admissionBirthDateError, latestAdmissionBirthDate, minAdmissionMonths } from '../horseDates.js'
import { RegistrationBadge } from '../OwnerLayout.jsx'
import { useDashboardNavigation } from '../../../routes/dashboardNavigation.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import DraftDelete from './DraftDelete.jsx'
import HorseDetails from './HorseDetails.jsx'
import { DocumentPicker, HorseDocumentCards } from './HorseDocumentCards.jsx'
import { PreviousRacesFields } from './PreviousRaces.jsx'
import './MyHorses.css'

const photoDefaults = { maxFileBytes: 5 * 1024 * 1024, photoTypes: ['image/jpeg', 'image/png', 'image/webp'] }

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
  const { navigate } = useDashboardNavigation()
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
  const [rescheduleOpen, setRescheduleOpen] = useState(false)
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
  const age = admissionAgeLabel(form?.dateOfBirth)
  const birthDateError = form?.dateOfBirth ? admissionBirthDateError(form.dateOfBirth) : ''
  const isNewHorse = originalHorse?.id == null
  const isAdmissionForm = isNewHorse || originalHorse?.admissionId != null
  const packageCatalog = useServicePackageCatalog(token, Boolean(form && isAdmissionForm))
  const plans = catalogPackages(packageCatalog.data)
  const pricesAvailable = hasPackagePrices(packageCatalog.data)
  const hasPhoto = Boolean(form?.photo || form?.file)
  const hasRegistration = Object.values(uploadedDocuments).some(Boolean) || Object.values(documentFiles).some(file => file?.size)
  const term = search.trim().toLocaleLowerCase('vi')
  const visibleHorses = horses.filter((horse) =>
    (filter === 'all' || getOwnerRegistrationStatus(horse.registrationStatus, latestAdmissions.get(horse.apiId)) === filter)
    && (healthFilter === 'all' || (healthFilter === 'UNASSESSED' ? !horse.healthStatus : horse.healthStatus === healthFilter))
    && `${horse.name} ${horse.id}`.toLocaleLowerCase('vi').includes(term))
  const hasFilters = Boolean(term || filter !== 'all' || healthFilter !== 'all')
  const total = visibleHorses.length
  const totalPages = Math.ceil(total / 20)
  const currentPage = Math.min(page, Math.max(0, totalPages - 1))

  function clearFilters() {
    setSearch('')
    setFilter('all')
    setHealthFilter('all')
    setPage(0)
  }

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
    function syncDetail() {
      setRescheduleOpen(false)
      setDetailId(initialHorseId ?? linkedHorseId())
    }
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

  function closeHorseForm() {
    setOriginalHorse(null)
    setForm(null)
    setDocumentFiles({})
    setUploadedDocuments({})
    saveTarget.current = {}
  }

  async function openEditHorse(id) {
    if (pendingEdit !== null) return
    setPendingEdit(id)
    setActionError('')
    try {
      const { horse, admission } = await getEditableOwnerHorse(id, token, user)
      openHorseForm({
        ...horse,
        admissionId: ['REJECTED', 'CANCELLED'].includes(admission?.status) ? undefined : admission?.id,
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
      image.close()
      if (request === photoRequest.current) setForm((current) => ({ ...current, file }))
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
      if (shouldSubmit && (!hasPhoto || !hasRegistration)) {
        setFormError('Thêm ảnh đại diện và ít nhất một giấy tờ của ngựa trước khi nộp hồ sơ.')
        return
      }
    }
    setIsSaving(true)
    setSaveIntent(shouldSubmit ? 'submit' : 'draft')
    let fieldsSaved = false
    try {
      const values = { ...form, id: target.horseId }
      const body = toSaveHorseRequest(values)
      const dossier = isAdmissionForm ? toDossierRequest({ ...body, servicePackage: form.servicePackage }, form.previousRaces) : null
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
      if (form.file && form.file !== target.uploadedPhoto) {
        await uploadOwnerHorsePhoto(target.horseId, form.file)
        // A later document upload may fail. Keep the preview without uploading this photo twice.
        target.uploadedPhoto = form.file
      } else if (!hasPhoto && (originalHorse.photoUrl || target.uploadedPhoto)) {
        await deleteHorsePhoto({ id: target.horseId, token })
        target.uploadedPhoto = null
      }
      for (const [docType, file] of documentsToUpload) {
        await uploadAdmissionDocument({ id: target.admissionId, docType, file, token })
        setUploadedDocuments((current) => ({ ...current, [docType]: file }))
      }
      if (shouldSubmit) await confirmAdmission(token, form.name, version => submitOwnerHorse(target.horseId, target.admissionId, version))
      admissions.reload()
      refresh().catch(() => {})
      closeHorseForm()
      if (detailId === target.horseId) setDetailRevision((revision) => revision + 1)
      if (shouldSubmit) selectHorseDetails(target.horseId, 'documents')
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

  function selectHorseDetails(id, panel = '') {
    setFocusSubmission(panel === 'submit')
    setRescheduleOpen(panel === 'reschedule')
    setNotice('')
    setOpenRegistration(panel === 'documents' || panel === 'submit' ? id : null)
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
      navigate('/owner/horses', { replace: true })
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
    <>
      {detailId == null && <div className="owner-directory-heading">
        <DashboardHeading title="Ngựa của tôi" description="Quản lý hồ sơ, giấy tờ và tình trạng nhập chuồng của từng ngựa."
          controls={<button className="owner-primary-button" type="button" disabled={pendingEdit !== null} onClick={() => openHorseForm()}><VetIcon name="plus" /> Thêm ngựa</button>} />
      </div>}

      {notice && <p className="owner-inline-notice" role="status">{notice}</p>}
      {actionError && <p className="owner-form-error" role="alert">{actionError}</p>}
      {detailId != null && <HorseDetails key={`${detailId}:${detailRevision}`} id={detailId} admissionId={detailId === initialHorseId ? initialAdmissionId : undefined} token={token} user={user} horses={horses}
        onEdit={openEditHorse} editPending={pendingEdit !== null}
        maxFileBytes={limits.maxFileBytes} documentsOpen={openRegistration === detailId}
        rescheduleOpen={rescheduleOpen} onRescheduleOpenChange={setRescheduleOpen}
        onToggleDocuments={() => { setFocusSubmission(false); setOpenRegistration(openRegistration === detailId ? null : detailId) }}
        focusSubmission={openRegistration === detailId && focusSubmission}
        onOpenSubmission={() => { setFocusSubmission(true); setOpenRegistration(detailId) }}
        onDeleted={handleDeleted}
        onClose={closeHorseDetails} onUpdated={() => { admissions.reload(); refresh().catch(() => {}) }} />}

      {detailId == null && <section className="owner-section owner-horses-page" aria-labelledby="owner-horses-heading">
        <div className="owner-horses-toolbar">
          <label className="owner-search">
            <span className="owner-sr-only">Tìm ngựa</span><VetIcon name="search" />
            <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} placeholder="Tìm theo tên hoặc mã ngựa" />
          </label>
          <label className="owner-filter">
            <span className="owner-sr-only">Trạng thái hồ sơ</span>
            <select id="horse-registration-filter" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(0) }}>
              <option value="all">Tất cả trạng thái</option>
              {Object.entries(horseRegistrationStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label className="owner-filter">
            <span className="owner-sr-only">Tình trạng sức khỏe</span>
            <select id="horse-health-filter" value={healthFilter} onChange={(event) => { setHealthFilter(event.target.value); setPage(0) }}>
              <option value="all">Tất cả sức khỏe</option>
              <option value="UNASSESSED">Chưa đánh giá</option>
              {Object.entries(horseHealthStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="owner-section-heading">
          <h2 id="owner-horses-heading" tabIndex={-1}>Danh sách ngựa {!loading && !listError && <span className="owner-ledger-count" aria-live="polite">{total}</span>}</h2>
          {hasFilters && <button type="button" className="owner-clear-filters" onClick={clearFilters}><VetIcon name="close" />Xóa bộ lọc</button>}
        </div>

        {loading ? (
          <div className="owner-empty-state" role="status"><p>Đang tải danh sách ngựa…</p></div>
        ) : listError ? (
          <div className="owner-empty-state"><p role="alert">{listError}</p><button className="owner-secondary-button" type="button" onClick={() => refresh().catch(() => {})}>Tải lại danh sách</button></div>
        ) : total > 0 ? (
          <div className="owner-horse-collection">
            {visibleHorses.slice(currentPage * 20, (currentPage + 1) * 20).map((horse) => {
              const admission = latestAdmissions.get(horse.apiId)
              return <article className="owner-horse-tile" key={horse.apiId}>
                <div className="owner-horse-thumbnail">
                  <HorseCardImage key={horse.photo} photo={apiAssetUrl(horse.photo)} name={horse.name} />
                  <RegistrationBadge status={horse.registrationStatus} admission={admission} />
                </div>
                <div className="owner-horse-tile-body">
                  <div className="owner-horse-tile-heading">
                    <p className="owner-horse-code">{horse.id}</p>
                    <h3><a id={`owner-horse-link-${horse.apiId}`} href={`/owner/horses?horseId=${horse.apiId}`} onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                      event.preventDefault()
                      detailsTrigger.current = horse.apiId
                      selectHorseDetails(horse.apiId)
                    }}>{horse.name}<VetIcon name="arrowRight" /></a></h3>
                    {horse.lifeStatus === 'ACTIVE' && <ServicePackageBadge code={horse.servicePackage} />}
                    <p className="owner-horse-description">{[horse.breed, horse.age].filter((value) => value && value !== 'Chưa cập nhật').join(' · ')}</p>
                  </div>
                  <dl className="owner-horse-tile-facts">
                    <div><dt>Sức khỏe</dt><dd>{horseHealthStatuses[horse.healthStatus] || 'Chưa đánh giá'}</dd></div>
                    <div><dt>Ô chuồng</dt><dd>{horse.stallCode || 'Chưa xếp chuồng'}</dd></div>
                  </dl>
                  {canRequestReschedule(admission, user, horse) && (
                    <div className="owner-horse-controls owner-tile-draft-actions">
                      <button className="owner-primary-button" type="button" onClick={() => {
                        detailsTrigger.current = horse.apiId
                        selectHorseDetails(horse.apiId, 'reschedule')
                      }}><VetIcon name="calendar" />Yêu cầu đổi ngày</button>
                    </div>
                  )}
                  {admission?.rescheduleRequest?.status === 'PENDING' && <p className="owner-horse-description">Đang chờ duyệt đổi lịch khám</p>}
                  {!admissions.loading && !admissions.error && canAmendOwnerHorse(horse, user, admission) && (
                    <div className="owner-horse-controls owner-tile-draft-actions">
                      <button className="owner-secondary-button" type="button" disabled={pendingEdit !== null} onClick={() => openEditHorse(horse.apiId)}><VetIcon name="edit" />Chỉnh sửa</button>
                      <button className="owner-primary-button" type="button" onClick={() => {
                        detailsTrigger.current = horse.apiId
                        selectHorseDetails(horse.apiId, 'submit')
                      }}>{horse.registrationStatus === 'REJECTED' || admission?.status === 'RETURNED' ? 'Nộp lại hồ sơ' : 'Nộp hồ sơ'}</button>
                    </div>
                  )}
                  <div className="owner-horse-shortcuts">
                    {admissions.data && isAdmittedOwnerHorse(horse, admission) && <>
                      <a href={`/owner/health?horseId=${horse.apiId}`}>Sức khỏe</a>
                      <a href={`/owner/training?horse=${horse.apiId}&view=plans`}>Huấn luyện</a>
                    </>}
                    <button type="button" aria-label={`Giấy tờ của ${horse.name}`} onClick={() => {
                      detailsTrigger.current = horse.apiId
                      selectHorseDetails(horse.apiId, 'documents')
                    }}><VetIcon name="clipboard" />Giấy tờ</button>
                    {!admissions.loading && !admissions.error && canDeleteOwnerHorse(horse, user, admission) &&
                      <DraftDelete id={horse.apiId} name={horse.name} token={token} user={user} onDeleted={handleDeleted} />}
                  </div>
                </div>
              </article>
            })}
          </div>
        ) : (
          <div className="owner-empty-state">
            <span aria-hidden="true"><VetIcon name={hasFilters ? 'search' : 'horse'} /></span>
            <h3>{hasFilters ? 'Không tìm thấy hồ sơ phù hợp' : 'Chưa có hồ sơ ngựa'}</h3>
            <p>{hasFilters ? 'Thử từ khóa khác hoặc đổi bộ lọc.' : 'Tạo hồ sơ đầu tiên để đăng ký nhập chuồng và theo dõi sức khỏe.'}</p>
            {!hasFilters && <button className="owner-primary-button" type="button" disabled={pendingEdit !== null} onClick={() => openHorseForm()}><VetIcon name="plus" />Thêm ngựa đầu tiên</button>}
          </div>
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
          <dialog ref={dialogRef} className="owner-modal owner-add-horse-modal" aria-labelledby="owner-add-horse-title" onCancel={(event) => {
            if (event.target !== event.currentTarget) return
            if (isSaving) event.preventDefault()
            else closeHorseForm()
          }}>
            <header className="owner-modal-heading">
              <h2 id="owner-add-horse-title">{isNewHorse ? 'Thêm hồ sơ ngựa' : 'Sửa hồ sơ ngựa'}</h2>
              <button type="button" className="owner-modal-close" onClick={closeHorseForm} aria-label="Đóng" disabled={isSaving}><VetIcon name="close" /></button>
            </header>
            <form className="owner-horse-form" onSubmit={handleSubmit}>
              <div className="owner-photo-upload owner-form-field-wide">
                <input ref={photoInput} type="file" name="photo" aria-label="Ảnh đại diện" hidden accept={limits.photoTypes.join(',')}
                  onChange={handlePhotoChange} disabled={isReadingPhoto || isSaving} />
                {form.file ? <FilePreview file={form.file} />
                  : form.photo ? <img className="owner-photo-preview" src={form.photo} alt="Ảnh đại diện của ngựa" />
                    : <span className="owner-photo-placeholder"><VetIcon name="horse" /></span>}
                <div className="owner-photo-label">
                  <strong>Ảnh đại diện</strong>
                  <p id="owner-photo-help" className="owner-photo-help">{limits.photoTypes.map((type) => type.replace('image/', '').toUpperCase()).join(', ')}{limits.maxFileBytes > 0 && `, tối đa ${limits.maxFileBytes / 1024 / 1024} MB`}.</p>
                </div>
                <div className="owner-photo-actions">
                  <button className="owner-secondary-button" type="button" disabled={isReadingPhoto || isSaving}
                    aria-describedby={photoError ? 'owner-photo-help owner-photo-error' : 'owner-photo-help'}
                    onClick={() => photoInput.current?.click()}><VetIcon name={hasPhoto ? 'edit' : 'plus'} />{isReadingPhoto ? 'Đang xử lý ảnh…' : hasPhoto ? 'Đổi ảnh' : 'Tải ảnh lên'}</button>
                  {(hasPhoto || photoError) && <button className="owner-photo-remove" type="button" disabled={isSaving} onClick={() => { photoRequest.current += 1; setForm((current) => ({ ...current, photo: '', file: null })); setPhotoError(''); setIsReadingPhoto(false) }}>Bỏ ảnh</button>}
                </div>
                {photoError && <p id="owner-photo-error" className="owner-form-error" role="alert">{photoError}</p>}
              </div>
              <h3 className="owner-form-subheading owner-form-field-wide"><VetIcon name="horse" />Lý lịch ngựa</h3>
              <label className="owner-form-field"><span>Tên ngựa</span><input name="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength={100} /></label>
              <label className="owner-form-field"><span>Giống</span><select value={form.breed} onChange={(event) => setForm({ ...form, breed: event.target.value })}><option value="">Chưa cập nhật</option>{Object.entries(horseBreeds).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
              <label className="owner-form-field"><span>Giới tính</span><select value={form.gender} required onChange={(event) => setForm({ ...form, gender: event.target.value })}><option value="" disabled>Chọn giới tính</option>{Object.entries(horseSexes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
              <label className="owner-form-field">
                <span>Ngày sinh</span>
                <input type="date" name="dateOfBirth" max={latestAdmissionBirthDate()} required={isAdmissionForm}
                  aria-describedby="owner-horse-birth-help" aria-invalid={Boolean(birthDateError)}
                  value={form.dateOfBirth} onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })} />
                <small id="owner-horse-birth-help" aria-live="polite">
                  {birthDateError || `Tuổi tối thiểu để đăng ký là ${minAdmissionMonths} tháng.`}
                </small>
              </label>
              <label className="owner-form-field"><span>Tuổi (tự tính)</span><input value={age} placeholder="Chọn ngày sinh để tính tuổi" readOnly /></label>
              <label className="owner-form-field"><span>Màu lông</span><input name="color" value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} placeholder="Ví dụ: Nâu hạt dẻ" maxLength={50} /></label>
              <label className="owner-form-field"><span>Cân nặng (kg)</span><input type="number" name="weight" min="0.1" max="9999.9" step="0.1" value={form.weight} onChange={(event) => setForm({ ...form, weight: event.target.value })} placeholder="Ví dụ: 500" /></label>
              <h3 className="owner-form-subheading owner-form-field-wide"><VetIcon name="clipboard" />Định danh và phả hệ</h3>
              <label className="owner-form-field"><span>Mã microchip</span><input name="microchipId" inputMode="numeric" pattern="[0-9]{15}" maxLength={15} title="Gồm đúng 15 chữ số, hoặc để trống" value={form.microchipId} onChange={(event) => setForm({ ...form, microchipId: event.target.value })} placeholder="15 chữ số, có thể để trống" /></label>
              <label className="owner-form-field"><span>Số đăng ký</span><input name="registrationNo" maxLength={30} value={form.registrationNo} onChange={(event) => setForm({ ...form, registrationNo: event.target.value })} placeholder="Số trên giấy đăng ký" /></label>
              <label className="owner-form-field"><span>Ngựa bố</span><input name="sireId" type="number" min="1" step="1" list="owner-sire-options" value={form.sireId} onChange={(event) => setForm({ ...form, sireId: event.target.value })} placeholder="ID ngựa bố đã có" aria-describedby="owner-parent-help" /></label>
              <label className="owner-form-field"><span>Ngựa mẹ</span><input name="damId" type="number" min="1" step="1" list="owner-dam-options" value={form.damId} onChange={(event) => setForm({ ...form, damId: event.target.value })} placeholder="ID ngựa mẹ đã có" aria-describedby="owner-parent-help" /></label>
              <datalist id="owner-sire-options">{horses.filter((horse) => horse.sexCode === 'MALE' && horse.apiId !== originalHorse.id).map((horse) => <option key={horse.apiId} value={horse.apiId} label={`${horse.name} · ${horse.id}`} />)}</datalist>
              <datalist id="owner-dam-options">{horses.filter((horse) => horse.sexCode === 'FEMALE' && horse.apiId !== originalHorse.id).map((horse) => <option key={horse.apiId} value={horse.apiId} label={`${horse.name} · ${horse.id}`} />)}</datalist>
              <p id="owner-parent-help" className="owner-photo-help owner-form-field-wide">Chọn ngựa gợi ý hoặc nhập ID ngựa bố/mẹ đã có trong hệ thống. Để trống nếu chưa có thông tin.</p>
              <h3 className="owner-form-subheading owner-form-field-wide"><VetIcon name="cross" />Sức khỏe</h3>
              <label className="owner-form-field owner-form-field-wide"><span>Tiền sử sức khỏe</span><textarea value={form.medicalHistory} maxLength={1000} onChange={(event) => setForm({ ...form, medicalHistory: event.target.value })} /></label>
              {isAdmissionForm && <>
                <h3 className="owner-form-subheading owner-form-field-wide"><VetIcon name="calendar" />Gói dịch vụ</h3>
                <label className="owner-form-field owner-form-field-wide"><span>Gói dịch vụ</span>
                  <select name="servicePackage" value={form.servicePackage} disabled={isSaving}
                    onChange={(event) => setForm({ ...form, servicePackage: event.target.value })}>
                    {Object.entries(plans).map(([code, item]) =>
                      <option key={code} value={code}>{item.label}{pricesAvailable && ` · ${item.price.toLocaleString('vi-VN')} đ/tháng`}</option>)}
                  </select></label>
                {pricesAvailable ? <ul className="owner-photo-help owner-form-field-wide">
                  {plans[form.servicePackage]?.features.map((feature) => <li key={feature}>{feature}</li>)}
                </ul> : <p className="owner-photo-help owner-form-field-wide" role="status">
                  {packageCatalog.loading ? 'Đang tải giá và quyền lợi gói…' : 'Chưa tải được giá và quyền lợi gói.'}
                  {!packageCatalog.loading && <> <button type="button" onClick={packageCatalog.reload}>Thử lại</button></>}
                </p>}
                <p className="owner-photo-help owner-form-field-wide">Phí tính theo số ngày ngựa ở trung tâm, thanh toán bằng QR PayOS mỗi tháng.</p>
              </>}
              {isAdmissionForm && <PreviousRacesFields
                races={form.previousRaces ?? originalHorse.previousRaces ?? []}
                onChange={updatePreviousRaces}
                disabled={isSaving}
              />}
              {isNewHorse && (
                <section className="owner-form-field-wide owner-form-documents" aria-labelledby="owner-new-documents">
                  <h3 className="owner-form-subheading" id="owner-new-documents"><VetIcon name="clipboard" />Giấy tờ hồ sơ</h3>
                  <p className="owner-photo-help" id="owner-new-documents-help">Cần ảnh đại diện và ít nhất một giấy tờ của ngựa để nộp. Chọn tệp PDF, JPG hoặc PNG{limits.maxFileBytes > 0 && `, tối đa ${limits.maxFileBytes / 1024 / 1024} MB mỗi tệp`}.</p>
                  <HorseDocumentCards includeOther>
                    {(type, label) => {
                      const file = documentFiles[type]
                      const saved = uploadedDocuments[type]
                      return <div className="owner-document-upload">
                        <DocumentPicker name={`document-${type}`} label={label} file={file} accept=".pdf,.jpg,.jpeg,.png"
                          aria-describedby="owner-new-documents-help" disabled={isSaving}
                          onChange={(selected) => setDocumentFiles((current) => ({ ...current, [type]: selected }))} />
                        {saved && <p role="status">Đã lưu {saved.name}</p>}
                        {file && file !== saved && <button type="button" className="owner-photo-remove" disabled={isSaving}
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
              <div className="owner-modal-actions">
                {formError && <p className="owner-form-error" role="alert">{formError}</p>}
                <button className="owner-secondary-button" type="button" onClick={closeHorseForm} disabled={isSaving}>Hủy</button>
                <button className="owner-secondary-button" type="submit" value="draft" disabled={isReadingPhoto || isSaving || Boolean(birthDateError) || (!isNewHorse && Boolean(photoError))}>
                  {isSaving && saveIntent === 'draft' ? 'Đang lưu…' : 'Lưu bản nháp'}
                </button>
                {isNewHorse && (
                  <button className="owner-primary-button" type="submit" value="submit" aria-describedby="owner-new-documents-help"
                    disabled={isReadingPhoto || isSaving || Boolean(birthDateError) || Boolean(photoError) || !hasPhoto || !hasRegistration}>
                    {isSaving && saveIntent === 'submit' ? 'Đang nộp…' : 'Nộp hồ sơ'}
                  </button>
                )}
              </div>
            </form>
          </dialog>
      )}
    </>
  )
}
