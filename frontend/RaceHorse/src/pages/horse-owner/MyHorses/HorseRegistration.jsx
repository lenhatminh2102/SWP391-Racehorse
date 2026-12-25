import { confirmAdmission } from '../../../features/horses/confirmAdmission.js'
import { useMemo, useRef, useState } from 'react'
import { deleteAdmissionDocument, uploadAdmissionDocument } from '../../../../client-api/admissionService.js'
import {
  deleteHorseDocument, horseDocumentTypes, listHorseDocuments, saveHorseDocument,
} from '../../../../client-api/horseService.js'
import { submitOwnerHorse } from '../../../../client-api/ownerService.js'
import { hasRegistrationDocument, isSubmissionDocument, registrationDocumentRequired } from '../../../../client-api/ownerRegistrationDocuments.js'
import { admissionBirthDateError } from '../horseDates.js'
import { DocumentPicker, HorseDocumentCards } from './HorseDocumentCards.jsx'
import { HorseDocumentLink } from './HorseRecords.jsx'
import { useApiQuery } from '../../../hooks/useApiQuery.js'

function documentKey(document) {
  return document.source === 'ADMISSION' ? `admission:${document.admissionId}:${document.id}` : `horse:${document.id}`
}

export function HorseRegistration({ horse, admission, token, horseEditable, onSubmitted, onStatusRefresh, maxFileBytes, onlyAdmission = false }) {
  const [replacementId, setReplacementId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [files, setFiles] = useState({})
  const fileInputs = useRef(new Map())
  const { id } = horse
  const horseDocuments = useApiQuery(listHorseDocuments, token, { id, enabled: !onlyAdmission, keepPreviousData: true })
  const dossier = admission.data
  const documents = useMemo(() => [
    ...(horseDocuments.data ?? []).filter((item) => item.source !== 'ADMISSION' || item.admissionId !== dossier?.id),
    ...(dossier?.documents ?? []).map((item) => ({ ...item, source: 'ADMISSION', admissionId: dossier.id, fileName: item.originalName })),
  ], [horseDocuments.data, dossier])
  const loading = admission.loading || horseDocuments.loading
  const loadError = admission.error || horseDocuments.error
  const ready = !loading && !loadError
  const rejected = ['REJECTED', 'CANCELLED'].includes(dossier?.status)
  const canChange = ready && horseEditable
  const canChangeAdmission = canChange && dossier != null && !rejected
  const submissionAdmissionId = rejected && !onlyAdmission ? undefined : dossier?.id
  const currentDocuments = documents.filter((item) => isSubmissionDocument(item, submissionAdmissionId))
  const previousDocuments = documents.filter((item) => !isSubmissionDocument(item, submissionAdmissionId))
  const editableDocuments = documents.filter((item) => item.source === 'ADMISSION'
    ? canChangeAdmission && item.admissionId === dossier.id
    : canChange)
  const replacement = editableDocuments.find((item) => documentKey(item) === replacementId)
  const canDelete = (item) => editableDocuments.includes(item)
  const hasRegistration = hasRegistrationDocument(currentDocuments, submissionAdmissionId)
  const submissionBlocker = admissionBirthDateError(horse.birthDate) || (!hasRegistration ? registrationDocumentRequired
    : !horse.photoUrl?.trim() ? 'Thêm ảnh đại diện trong mục Chỉnh sửa trước khi nộp.' : '')

  function reloadDocuments() {
    admission.reload()
    horseDocuments.reload()
  }

  function selectFile(type, file) {
    setFiles((current) => ({ ...current, [type]: file }))
  }

  function resetFile(type) {
    const input = fileInputs.current.get(type)
    if (input) input.value = ''
    selectFile(type, null)
  }

  function chooseReplacement(item) {
    if (replacement && replacement.docType !== item?.docType) resetFile(replacement.docType)
    setReplacementId(item ? documentKey(item) : '')
    setError('')
    setNotice('')
    if (!item) return
    resetFile(item.docType)
    fileInputs.current.get(item.docType)?.focus()
  }

  async function handleUpload(event, docType) {
    event.preventDefault()
    if (!canChange || busy) return
    const file = files[docType]
    const replacedFile = replacement?.docType === docType ? replacement : null
    const admissionUpload = replacedFile ? replacedFile.source === 'ADMISSION' : canChangeAdmission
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
      let oldFileError = ''
      if (admissionUpload) {
        if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) throw new Error('Giấy tờ nhập chuồng chỉ nhận PDF, JPG hoặc PNG.')
        await uploadAdmissionDocument({ id: dossier.id, docType, file, token })
        if (replacedFile) {
          try {
            await deleteAdmissionDocument({ id: dossier.id, token, documentId: replacedFile.id })
          } catch {
            oldFileError = 'Đã tải lên tệp mới. Dùng nút Bỏ cạnh tệp cũ để gỡ bản ghi cũ.'
          }
        }
      } else {
        await saveHorseDocument({ id, token, docType, file, documentId: replacedFile?.id })
      }
      resetFile(docType)
      if (replacedFile) setReplacementId('')
      reloadDocuments()
      if (oldFileError) setError(oldFileError)
      else setNotice(replacedFile ? 'Đã cập nhật giấy tờ.' : 'Đã thêm giấy tờ.')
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
      if (documentKey(file) === replacementId) chooseReplacement(null)
      reloadDocuments()
      setNotice('Đã bỏ giấy tờ.')
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  function renderDocuments(items, historical = false) {
    return <ul className="owner-document-list">
      {items.map((item) => (
        <li key={documentKey(item)}>
          <div>
            {historical && <strong>{horseDocumentTypes[item.docType] || horseDocumentTypes.OTHER}</strong>}
            <HorseDocumentLink preview file={item} token={token}
              className={item.source === 'ADMISSION' ? 'owner-secondary-button' : undefined}
              missingFileMessage={<span role="alert">Tệp này không còn trên máy chủ.</span>}
            >{item.fileName}</HorseDocumentLink>
          </div>
          {canDelete(item) && <div className="owner-document-file-actions">
            <button className="owner-secondary-button" type="button" disabled={busy} onClick={() => chooseReplacement(item)} aria-label={`Thay ${item.fileName}`}>Thay</button>
            <button className="owner-secondary-button" type="button" disabled={busy} onClick={() => handleRemove(item)} aria-label={`Bỏ ${item.fileName}`}>Bỏ</button>
          </div>}
        </li>
      ))}
    </ul>
  }

  async function handleSubmit() {
    if (busy || submissionBlocker || !canChange) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await confirmAdmission(token, horse.name, version => submitOwnerHorse(id, canChangeAdmission ? dossier.id : undefined, version))
      reloadDocuments()
      onSubmitted()
    } catch (error) {
      setError(error.message)
      if (error.message === registrationDocumentRequired) reloadDocuments()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="owner-registration-details">
      {error && <p className="owner-form-error" role="alert">{error}</p>}
      {notice && <p className="owner-inline-notice" role="status">{notice}</p>}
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
      {horseEditable && <p className="owner-photo-help" id="owner-upload-help">
        Chọn tệp PDF, JPG{!dossier || rejected ? ', PNG hoặc WEBP' : ' hoặc PNG'}{maxFileBytes > 0 && `, tối đa ${maxFileBytes / 1024 / 1024} MB mỗi tệp`}. Lưu từng tệp trước khi nộp hồ sơ.
      </p>}
      {(ready || documents.length > 0 || horseEditable) && (
        <HorseDocumentCards includeOther={horseEditable || currentDocuments.some((item) => item.docType === 'OTHER')}>
          {(type, label) => {
            const items = currentDocuments.filter((item) => item.docType === type)
            const replacing = replacement?.docType === type ? replacement : null
            const isAdmissionFile = replacing ? replacing.source === 'ADMISSION' : !rejected && dossier != null
            return <>
              {items.length > 0 ? renderDocuments(items) : ready && <p className="owner-document-empty">Chưa có tệp</p>}
              {horseEditable && <form className="owner-document-upload" onSubmit={(event) => handleUpload(event, type)}>
                {replacing && <p>Đang thay <strong>{replacing.fileName}</strong></p>}
                <DocumentPicker file={files[type]} label={label} onChange={(file) => selectFile(type, file)}
                  aria-describedby="owner-upload-help" inputRef={(input) => {
                    if (input) fileInputs.current.set(type, input)
                    else fileInputs.current.delete(type)
                  }} name="file"
                  accept={isAdmissionFile ? '.jpg,.jpeg,.png,.pdf' : '.jpg,.jpeg,.png,.webp,.pdf'} required disabled={busy || !canChange} />
                <div className="owner-horse-controls">
                  <button type="submit" className="owner-secondary-button" disabled={busy || !canChange || !files[type]}>{replacing ? 'Lưu bản thay thế' : 'Lưu'}</button>
                  {replacing ? <button type="button" className="owner-secondary-button" disabled={busy} onClick={() => chooseReplacement(null)}>Hủy thay tệp</button>
                    : files[type] && <button type="button" className="owner-photo-remove" disabled={busy} onClick={() => resetFile(type)}>Bỏ tệp đã chọn</button>}
                </div>
              </form>}
            </>
          }}
        </HorseDocumentCards>
      )}
      {previousDocuments.length > 0 && <details className="owner-document-disclosure">
        <summary>Giấy tờ từ các lần nộp trước</summary>
        {renderDocuments(previousDocuments, true)}
      </details>}
      {canChange && (
        <div className="owner-document-submit">
          {submissionBlocker && <p id="owner-submit-document-help" role="status">{submissionBlocker}</p>}
          <button type="button" className="owner-primary-button" onClick={handleSubmit} disabled={busy || Boolean(submissionBlocker)}
            aria-describedby={submissionBlocker ? 'owner-submit-document-help' : undefined}>
            {rejected || horse.registrationStatus === 'REJECTED' ? 'Nộp lại hồ sơ' : 'Nộp hồ sơ'}
          </button>
        </div>
      )}
    </div>
  )
}
