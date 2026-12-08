import { useEffect, useRef, useState } from 'react'
import { changeAdmission, deleteAdmissionDocument, getOwnerHorseAdmission, isEditableAdmission, uploadAdmissionDocument } from '../../../../api/admissionService.js'
import {
  deleteHorseDocument, horseDocumentTypes, listHorseDocuments, saveHorseDocument,
} from '../../../../api/horseService.js'
import { getOwnerProfile, submitOwnerHorse, updateOwnerProfile } from '../../../../api/ownerService.js'
import { HorseDocumentLink } from './HorseRecords.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'

const blankProfile = { address: '', citizenId: '', taxCode: '' }

export function OwnerProfile() {
  const [form, setForm] = useState(blankProfile)
  const [status, setStatus] = useState({ loading: true })
  const [attempt, setAttempt] = useState(0)
  const titleRef = useRef(null)

  useEffect(() => { titleRef.current?.focus() }, [])

  useEffect(() => {
    const controller = new AbortController()
    getOwnerProfile().then((profile) => {
      if (controller.signal.aborted) return
      setForm({
        address: profile.address ?? '',
        citizenId: profile.citizenId ?? '',
        taxCode: profile.taxCode ?? '',
      })
      setStatus({ loaded: true, complete: profile.complete })
    }).catch((error) => {
      if (!controller.signal.aborted) setStatus({ error: error.message })
    })
    return () => controller.abort()
  }, [attempt])

  async function handleSave(event) {
    event.preventDefault()
    setStatus({ ...status, saving: true, error: '', message: '' })
    try {
      const body = {
        address: form.address.trim(),
        citizenId: form.citizenId.trim(),
        taxCode: form.taxCode.trim(),
      }
      if (!body.address) throw new Error('Vui lòng nhập địa chỉ.')
      if (!body.citizenId && !body.taxCode) throw new Error('Vui lòng nhập số CCCD hoặc mã số thuế.')
      const profile = await updateOwnerProfile(body)
      setStatus({ loaded: true, complete: profile.complete, message: 'Đã lưu hồ sơ chủ ngựa.' })
    } catch (error) {
      setStatus({ ...status, saving: false, error: error.message, message: '' })
    }
  }

  return (
    <section className="owner-section owner-registration-panel" aria-labelledby="owner-profile-title">
      <div className="owner-section-heading"><h1 id="owner-profile-title" ref={titleRef} tabIndex={-1}>Hồ sơ chủ ngựa</h1></div>
      {status.loading && <p role="status">Đang tải hồ sơ chủ ngựa…</p>}
      {status.error && <p className="owner-form-error" role="alert">{status.error}</p>}
      {status.error && !status.loaded && (
        <button className="owner-secondary-button" type="button" onClick={() => { setStatus({ loading: true }); setAttempt(attempt + 1) }}>Tải lại hồ sơ chủ ngựa</button>
      )}
      {status.loaded && (
        <form className="owner-horse-form" onSubmit={handleSave}>
          <p className="owner-form-field-wide">{status.complete ? 'Hồ sơ chủ ngựa đã đủ thông tin để nộp hồ sơ ngựa.' : 'Bổ sung thông tin để nộp hồ sơ ngựa.'}</p>
          <label className="owner-form-field owner-form-field-wide"><span>Địa chỉ (bắt buộc)</span><input autoComplete="street-address" name="address" required maxLength={255} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label>
          <p id="owner-profile-identification" className="owner-form-field-wide">Nhập ít nhất một trong hai thông tin: CCCD hoặc mã số thuế.</p>
          <label className="owner-form-field"><span>CCCD</span><input name="citizenId" aria-describedby="owner-profile-identification" inputMode="numeric" pattern="[0-9]{12}" maxLength={12} value={form.citizenId} onChange={(event) => setForm({ ...form, citizenId: event.target.value })} /></label>
          <label className="owner-form-field"><span>Mã số thuế</span><input name="taxCode" aria-describedby="owner-profile-identification" pattern="[0-9]{10}(-[0-9]{3})?" maxLength={14} value={form.taxCode} onChange={(event) => setForm({ ...form, taxCode: event.target.value })} /></label>
          {status.message && <p className="owner-form-field-wide" role="status">{status.message}</p>}
          <div className="owner-modal-actions"><button className="owner-primary-button" type="submit" disabled={status.saving}>{status.saving ? 'Đang lưu…' : 'Lưu hồ sơ chủ ngựa'}</button></div>
        </form>
      )}
    </section>
  )
}

function documentKey(document) {
  return document.source === 'ADMISSION' ? `admission:${document.admissionId}:${document.id}` : `horse:${document.id}`
}

export function HorseRegistration({ horse, user, token, horseEditable, onSubmitted, onStatusRefresh, maxFileBytes }) {
  const [replacementId, setReplacementId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const fileInput = useRef(null)
  const id = horse.apiId
  const admission = useApiQuery(getOwnerHorseAdmission, token, { id })
  const horseDocuments = useApiQuery(listHorseDocuments, token, { id })
  const dossier = admission.data
  const documents = [
    ...(horseDocuments.data ?? []).filter((item) => item.source !== 'ADMISSION' || item.admissionId !== dossier?.id),
    ...(dossier?.documents ?? []).map((item) => ({ ...item, source: 'ADMISSION', admissionId: dossier.id, fileName: item.originalName })),
  ]
  const loading = admission.loading || horseDocuments.loading
  const loadError = admission.error || horseDocuments.error
  const ready = !loading && !loadError
  const canChangeAdmission = ready && isEditableAdmission(dossier)
    && dossier.horse?.id === id && (dossier.owner?.id ?? horse.ownerId) === user.id
    && dossier.horse.lifeStatus !== 'ACTIVE' && !dossier.horse.stallCode
  const rejected = dossier?.status === 'REJECTED'
  const canReapply = ready && horseEditable && rejected
    && dossier.horse?.lifeStatus !== 'ACTIVE' && !dossier.horse?.stallCode
    && horse.lifeStatus !== 'ACTIVE' && horse.stallId == null
  const canChangeHorse = ready && horseEditable && dossier?.status !== 'CANCELLED' && (!rejected || canReapply)
  const canChange = canChangeHorse || canChangeAdmission
  const canSubmit = canChangeAdmission || canReapply || (canChangeHorse && !dossier)
  const editableDocuments = documents.filter((item) => item.source === 'ADMISSION'
    ? canChangeAdmission && item.admissionId === dossier.id
    : canChangeHorse)
  const replacement = editableDocuments.find((item) => documentKey(item) === replacementId)
  const admissionUpload = replacement ? replacement.source === 'ADMISSION' : canChangeAdmission
  const canDelete = (item) => editableDocuments.includes(item)
  const submissionBlocker = !horse.photo?.trim() ? 'Thêm ảnh đại diện trong mục Sửa hồ sơ trước khi nộp.'
    : canChangeAdmission && !documents.some((item) => item.source !== 'ADMISSION' || item.admissionId === dossier.id)
      ? 'Thêm ít nhất một giấy tờ trước khi nộp.' : ''
  const documentGroups = rejected ? [
    { title: 'Giấy tờ đã bổ sung', items: documents.filter((item) => item.source !== 'ADMISSION') },
    { title: 'Giấy tờ của lần nộp đã bị từ chối', items: documents.filter((item) => item.admissionId === dossier.id) },
    { title: 'Giấy tờ từ các lần nộp khác', items: documents.filter((item) => item.source === 'ADMISSION' && item.admissionId !== dossier.id) },
  ] : [{ title: 'Giấy tờ đã tải lên', items: documents }]

  function reloadDocuments() {
    admission.reload()
    horseDocuments.reload()
  }

  function chooseReplacement(item) {
    setReplacementId(documentKey(item))
    setError('')
    fileInput.current.value = ''
    fileInput.current.focus()
  }

  async function handleUpload(event) {
    event.preventDefault()
    if (!canChange || busy) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const file = fields.get('file')
    setError('')
    setNotice('')
    if (!file?.size) {
      setError('Vui lòng chọn tệp có dữ liệu.')
      return
    }
    if (maxFileBytes > 0 && file.size > maxFileBytes) {
      setError(`Chọn tệp có dung lượng tối đa ${maxFileBytes / 1024 / 1024} MB.`)
      return
    }
    setBusy(true)
    try {
      if (replacementId && !replacement) throw new Error('Giấy tờ cần thay không còn trong hồ sơ. Hãy chọn lại.')
      const docType = replacement?.docType ?? fields.get('docType')
      let oldFileError = ''
      if (admissionUpload) {
        if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) throw new Error('Giấy tờ nhập chuồng chỉ nhận PDF, JPG hoặc PNG.')
        await uploadAdmissionDocument({ id: dossier.id, docType, file, token })
        if (replacement) {
          try {
            await deleteAdmissionDocument({ id: dossier.id, token, documentId: replacement.id })
          } catch {
            oldFileError = 'Đã tải lên tệp mới. Dùng nút Bỏ cạnh tệp cũ để gỡ bản ghi cũ.'
          }
        }
      } else {
        await saveHorseDocument({ id, token, docType, file, documentId: replacement?.id })
      }
      form.reset()
      setReplacementId('')
      reloadDocuments()
      if (oldFileError) setError(oldFileError)
      else setNotice(replacement ? 'Đã cập nhật giấy tờ.' : 'Đã thêm giấy tờ.')
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove(file) {
    if (!canDelete(file) || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (file.source === 'ADMISSION') {
        await deleteAdmissionDocument({ id: dossier.id, token, documentId: file.id })
      } else {
        await deleteHorseDocument({ id, token, documentId: file.id })
      }
      setReplacementId('')
      reloadDocuments()
      setNotice('Đã bỏ giấy tờ.')
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmit() {
    if (busy || submissionBlocker || !canSubmit) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (canChangeAdmission) {
        await changeAdmission({ id: dossier.id, token, action: 'submit' })
      } else {
        await submitOwnerHorse(id)
      }
      onSubmitted(canReapply)
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="owner-registration-details">
      {error && <p className="owner-form-error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {loading && <p role="status">Đang tải giấy tờ…</p>}
      {loadError && (
        <div role="alert">Không tải được đầy đủ hồ sơ và giấy tờ. <button className="owner-secondary-button" type="button" onClick={reloadDocuments}>Tải lại giấy tờ</button></div>
      )}
      {ready && dossier && (
        <div className={`owner-admission-status${rejected ? ' owner-admission-status-rejected' : ''}`}>
          <h4>Hồ sơ nhập chuồng · {dossier.statusLabel}</h4>
          {rejected ? (
            <>
              {dossier.decisionReason && <p><strong>Lý do từ chối</strong><span>{dossier.decisionReason}</span></p>}
              <p>{canReapply
                ? 'Sửa thông tin theo lý do từ chối, bổ sung giấy tờ rồi gửi đăng ký mới cho ngựa này.'
                : horse.registrationStatus === 'APPROVED'
                  ? 'Lý lịch ngựa đang ở trạng thái Đã duyệt. Liên hệ câu lạc bộ về hồ sơ này nếu cần đăng ký lại.'
                  : 'Liên hệ câu lạc bộ về hồ sơ này nếu cần đăng ký lại.'}</p>
            </>
          ) : canChangeAdmission ? (
            dossier.returnReason && <p><strong>Lý do trả lại</strong><span>{dossier.returnReason}</span></p>
          ) : (
            <>
              <p>{dossier.status === 'SUBMITTED'
                ? 'Nhờ quản lý trả lại hồ sơ để tải lại giấy tờ.'
                : 'Hồ sơ nhập chuồng này đã khóa tải lên. Liên hệ câu lạc bộ nếu cần bổ sung tệp.'}</p>
              {['SUBMITTED', 'WAITING_STALL', 'SCHEDULED'].includes(dossier.status) && (
                <button type="button" className="owner-secondary-button" disabled={busy} onClick={() => { reloadDocuments(); onStatusRefresh() }}>Kiểm tra lại trạng thái</button>
              )}
            </>
          )}
        </div>
      )}
      {(documents.length > 0 || canChange || horseDocuments.data) && (
        <>
          {documentGroups.map(({ title, items }) => items.length > 0 && (
            <div className="owner-document-group" key={title}>
              <h4>{title}</h4>
              <ul className="owner-document-list">
              {items.map((item) => (
                <li key={documentKey(item)}>
                  <div>
                    <strong>{horseDocumentTypes[item.docType]}{item.source === 'ADMISSION' && ' · Nhập chuồng'}</strong>
                    <HorseDocumentLink file={item} token={token}
                      className={item.source === 'ADMISSION' ? 'owner-secondary-button' : undefined}
                      missingFileMessage={<span className="owner-document-recovery">
                        <span role="alert">Tệp này không còn trên máy chủ.</span>
                        {canDelete(item) && <button className="owner-secondary-button" type="button" disabled={busy} onClick={() => chooseReplacement(item)}>Chọn tệp thay thế</button>}
                      </span>}
                    >{item.fileName}</HorseDocumentLink>
                  </div>
                  {canDelete(item) && <button className="owner-secondary-button" type="button" disabled={busy} onClick={() => handleRemove(item)} aria-label={`Bỏ ${item.fileName}`}>Bỏ</button>}
                </li>
              ))}
              </ul>
            </div>
          ))}
          {documents.length === 0 && ready && <p>Chưa có giấy tờ.</p>}
          {canChange && (
                <form className="owner-document-upload" onSubmit={handleUpload}>
                  {canReapply && <h4>Giấy tờ cho lần đăng ký mới</h4>}
                  {editableDocuments.length > 0 && <label className="owner-form-field"><span>Thao tác</span><select value={replacementId} disabled={busy} onChange={(event) => setReplacementId(event.target.value)}>
                    <option value="">Thêm giấy tờ mới</option>
                    {editableDocuments.map((item) => <option value={documentKey(item)} key={documentKey(item)}>{item.fileName}</option>)}
                  </select></label>}
                  {!replacementId && <label className="owner-form-field"><span>Loại giấy tờ</span><select name="docType" defaultValue="" required disabled={busy}>
                    <option value="" disabled>Chọn loại giấy tờ</option>
                    {Object.entries(horseDocumentTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select></label>}
                  <label className="owner-form-field">
                    <span>{admissionUpload ? 'Tệp giấy tờ nhập chuồng' : 'Tệp giấy tờ ngựa'}</span>
                    <input ref={fileInput} name="file" type="file" accept={admissionUpload ? '.jpg,.jpeg,.png,.pdf' : '.jpg,.jpeg,.png,.webp,.pdf'} required disabled={busy} />
                    {admissionUpload && <small>Chọn tệp PDF, JPG hoặc PNG từ máy.</small>}
                  </label>
                  <button type="submit" className="owner-secondary-button" disabled={busy}>{busy ? 'Đang xử lý…' : replacementId ? 'Tải lên bản thay thế' : 'Tải giấy tờ lên'}</button>
                </form>
          )}
          {canSubmit && (
            <>
              {submissionBlocker && <p>{submissionBlocker}</p>}
              <button type="button" className="owner-primary-button" onClick={handleSubmit} disabled={busy || Boolean(submissionBlocker)}>{canReapply ? 'Gửi đăng ký mới' : 'Nộp hồ sơ'}</button>
            </>
          )}
        </>
      )}
    </div>
  )
}
