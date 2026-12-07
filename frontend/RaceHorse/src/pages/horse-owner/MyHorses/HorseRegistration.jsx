import { useEffect, useState } from 'react'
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
      <div className="owner-section-heading"><h2 id="owner-profile-title">Hồ sơ chủ ngựa</h2></div>
      {status.loading && <p role="status">Đang tải hồ sơ chủ ngựa…</p>}
      {status.error && <p className="owner-form-error" role="alert">{status.error}</p>}
      {status.error && !status.loaded && (
        <button className="owner-secondary-button" type="button" onClick={() => { setStatus({ loading: true }); setAttempt(attempt + 1) }}>Tải lại hồ sơ chủ ngựa</button>
      )}
      {status.loaded && (
        <form className="owner-horse-form" onSubmit={handleSave}>
          <p className="owner-form-field-wide">{status.complete ? 'Hồ sơ chủ ngựa đã đủ thông tin để nộp hồ sơ ngựa.' : 'Bổ sung thông tin để nộp hồ sơ ngựa.'}</p>
          <label className="owner-form-field owner-form-field-wide"><span>Địa chỉ</span><input required maxLength={255} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label>
          <p id="owner-profile-identification" className="owner-form-field-wide">Nhập ít nhất một trong hai thông tin: CCCD hoặc mã số thuế.</p>
          <label className="owner-form-field"><span>CCCD</span><input aria-describedby="owner-profile-identification" inputMode="numeric" pattern="[0-9]{12}" maxLength={12} value={form.citizenId} onChange={(event) => setForm({ ...form, citizenId: event.target.value })} /></label>
          <label className="owner-form-field"><span>Mã số thuế</span><input aria-describedby="owner-profile-identification" pattern="[0-9]{10}(-[0-9]{3})?" maxLength={14} value={form.taxCode} onChange={(event) => setForm({ ...form, taxCode: event.target.value })} /></label>
          {status.message && <p className="owner-form-field-wide" role="status">{status.message}</p>}
          <div className="owner-modal-actions"><button className="owner-primary-button" type="submit" disabled={status.saving}>{status.saving ? 'Đang lưu…' : 'Lưu hồ sơ chủ ngựa'}</button></div>
        </form>
      )}
    </section>
  )
}

export function HorseRegistration({ horse, token, editable, onSubmitted, maxFileBytes }) {
  const [replacementId, setReplacementId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const id = horse.apiId
  const admission = useApiQuery(getOwnerHorseAdmission, token, { id })
  const horseDocuments = useApiQuery(listHorseDocuments, token, { id })
  const dossier = admission.data
  const admissionEditable = isEditableAdmission(dossier)
  const editableDocuments = horseDocuments.data?.filter((item) => item.source !== 'ADMISSION') ?? []
  const documents = [
    ...(horseDocuments.data ?? []).filter((item) => item.source !== 'ADMISSION' || item.admissionId !== dossier?.id),
    ...(dossier?.documents ?? []).map((item) => ({ ...item, source: 'ADMISSION', admissionId: dossier.id, fileName: item.originalName })),
  ]
  const canChange = editable && !admission.loading && !admission.error && !horseDocuments.loading && !horseDocuments.error
  const newAdmissionDocument = admissionEditable && !replacementId
  const submissionBlocker = !horse.photo?.trim() ? 'Thêm ảnh đại diện trong mục Sửa hồ sơ trước khi nộp.'
    : dossier?.status === 'CANCELLED' ? 'Hồ sơ nhập chuồng đã huỷ. Tạo hồ sơ mới nếu muốn đăng ký lại.'
      : admissionEditable && !documents.some((item) => item.source !== 'ADMISSION' || item.admissionId === dossier.id)
        ? 'Thêm ít nhất một giấy tờ trước khi nộp.' : ''

  function reloadDocuments() {
    admission.reload()
    horseDocuments.reload()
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
      const existing = editableDocuments.find((doc) => String(doc.id) === replacementId)
      if (replacementId && !existing) throw new Error('Giấy tờ cần thay không còn trong hồ sơ. Hãy chọn lại.')
      const docType = existing?.docType ?? fields.get('docType')
      if (newAdmissionDocument) {
        if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) throw new Error('Giấy tờ nhập chuồng chỉ nhận PDF, JPG hoặc PNG.')
        await uploadAdmissionDocument({ id: dossier.id, docType, file, token })
      } else {
        await saveHorseDocument({ id, token, docType, file, documentId: existing?.id })
      }
      form.reset()
      setReplacementId('')
      reloadDocuments()
      setNotice(existing ? 'Đã cập nhật giấy tờ.' : 'Đã thêm giấy tờ.')
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove(file) {
    if (!canChange || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (file.source === 'ADMISSION') {
        if (!admissionEditable || file.admissionId !== dossier.id) return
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
    if (busy || submissionBlocker || !canChange) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (admissionEditable) {
        await changeAdmission({ id: dossier.id, token, action: 'submit' })
      } else {
        await submitOwnerHorse(id)
      }
      onSubmitted()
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
      {(admission.loading || horseDocuments.loading) && <p role="status">Đang tải giấy tờ…</p>}
      {(admission.error || horseDocuments.error) && (
        <div role="alert">Không tải được đầy đủ hồ sơ và giấy tờ. <button className="owner-secondary-button" type="button" onClick={reloadDocuments}>Tải lại giấy tờ</button></div>
      )}
      {(documents.length > 0 || canChange || horseDocuments.data) && (
        <>
          {documents.length ? (
            <ul className="owner-document-list">
              {documents.map((item) => (
                <li key={`${item.source || 'HORSE'}:${item.admissionId || ''}:${item.id}`}>
                  <div><strong>{horseDocumentTypes[item.docType]}{item.source === 'ADMISSION' && ' · Nhập chuồng'}</strong><HorseDocumentLink file={item} token={token} className={item.source === 'ADMISSION' ? 'owner-secondary-button' : undefined}>{item.fileName}</HorseDocumentLink></div>
                  {canChange && (item.source !== 'ADMISSION' || (admissionEditable && item.admissionId === dossier.id)) && <button className="owner-secondary-button" type="button" disabled={busy} onClick={() => handleRemove(item)} aria-label={`Bỏ ${item.fileName}`}>Bỏ</button>}
                </li>
              ))}
            </ul>
          ) : !admission.loading && !horseDocuments.loading && !admission.error && !horseDocuments.error && <p>Chưa có giấy tờ.</p>}
          {canChange && (
            <>
                <form className="owner-document-upload" onSubmit={handleUpload}>
                  {editableDocuments.length > 0 && <label className="owner-form-field"><span>Thao tác</span><select value={replacementId} disabled={busy} onChange={(event) => setReplacementId(event.target.value)}>
                    <option value="">Thêm giấy tờ mới</option>
                    {editableDocuments.map((item) => <option value={item.id} key={item.id}>{item.fileName}</option>)}
                  </select></label>}
                  {!replacementId && <label className="owner-form-field"><span>Loại giấy tờ</span><select name="docType" defaultValue="" required disabled={busy}>
                    <option value="" disabled>Chọn loại giấy tờ</option>
                    {Object.entries(horseDocumentTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select></label>}
                  <label className="owner-form-field"><span>{newAdmissionDocument ? 'Tệp giấy tờ nhập chuồng' : 'Tệp giấy tờ ngựa'}</span><input name="file" type="file" accept={newAdmissionDocument ? '.jpg,.jpeg,.png,.pdf' : '.jpg,.jpeg,.png,.webp,.pdf'} required disabled={busy} /></label>
                  <button type="submit" className="owner-secondary-button" disabled={busy}>{replacementId ? 'Thay giấy tờ' : 'Thêm giấy tờ'}</button>
                </form>
              {submissionBlocker && <p>{submissionBlocker}</p>}
              <button type="button" className="owner-primary-button" onClick={handleSubmit} disabled={busy || Boolean(submissionBlocker)}>Nộp hồ sơ</button>
            </>
          )}
        </>
      )}
    </div>
  )
}
