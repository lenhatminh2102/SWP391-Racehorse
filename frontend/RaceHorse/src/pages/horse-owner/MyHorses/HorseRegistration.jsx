import { useRef, useState } from 'react'
import { deleteAdmissionDocument, getOwnerHorseAdmission, uploadAdmissionDocument } from '../../../../api/admissionService.js'
import {
  deleteHorseDocument, horseDocumentTypes, listHorseDocuments, saveHorseDocument,
} from '../../../../api/horseService.js'
import { submitOwnerHorse } from '../../../../api/ownerService.js'
import { HorseDocumentLink } from './HorseRecords.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'

function documentKey(document) {
  return document.source === 'ADMISSION' ? `admission:${document.admissionId}:${document.id}` : `horse:${document.id}`
}

export function HorseRegistration({ horse, token, horseEditable, onSubmitted, onStatusRefresh, maxFileBytes }) {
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
  const canChange = ready && horseEditable && (!dossier || dossier.status === 'DRAFT')
  const canChangeAdmission = canChange && dossier?.status === 'DRAFT'
  const rejected = dossier?.status === 'REJECTED'
  const editableDocuments = documents.filter((item) => item.source === 'ADMISSION'
    ? canChangeAdmission && item.admissionId === dossier.id
    : canChange)
  const replacement = editableDocuments.find((item) => documentKey(item) === replacementId)
  const admissionUpload = replacement ? replacement.source === 'ADMISSION' : canChangeAdmission
  const canDelete = (item) => editableDocuments.includes(item)
  const submissionBlocker = !horse.photo?.trim() ? 'Thêm ảnh đại diện trong mục Chỉnh sửa trước khi nộp.'
    : !documents.some((item) => item.source !== 'ADMISSION' || item.admissionId === dossier?.id)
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
    if (busy || submissionBlocker || !canChange) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await submitOwnerHorse(id, dossier?.id)
      reloadDocuments()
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
      {loading && <p role="status">Đang tải giấy tờ…</p>}
      {loadError && (
        <div role="alert">Không tải được đầy đủ hồ sơ và giấy tờ. <button className="owner-secondary-button" type="button" onClick={reloadDocuments}>Tải lại giấy tờ</button></div>
      )}
      {ready && dossier && (
        <div className={`owner-admission-status${rejected ? ' owner-admission-status-rejected' : ''}`}>
          <h4>Hồ sơ nhập chuồng · {dossier.statusLabel}</h4>
          {dossier.returnReason && <p><strong>Lý do trả lại</strong><span>{dossier.returnReason}</span></p>}
          {rejected && dossier.decisionReason && <p><strong>Lý do từ chối</strong><span>{dossier.decisionReason}</span></p>}
          {!canChange && (
            <>
              <p>Giấy tờ đã được khóa. Liên hệ câu lạc bộ nếu cần bổ sung tệp.</p>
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
                    <HorseDocumentLink preview file={item} token={token}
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
          {canChange && (
            <>
              {submissionBlocker && <p>{submissionBlocker}</p>}
              <button type="button" className="owner-primary-button" onClick={handleSubmit} disabled={busy || Boolean(submissionBlocker)}>Nộp hồ sơ</button>
            </>
          )}
        </>
      )}
    </div>
  )
}
