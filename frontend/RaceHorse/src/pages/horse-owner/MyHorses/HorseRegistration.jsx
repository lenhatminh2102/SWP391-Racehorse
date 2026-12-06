import { useEffect, useState } from 'react'
import { apiAssetUrl } from '../../../../api/apiClient.js'
import {
  deleteHorseDocument, horseDocumentTypes, listHorseDocuments, saveHorseDocument,
} from '../../../../api/horseService.js'
import { getOwnerProfile, submitOwnerHorse, updateOwnerProfile } from '../../../../api/ownerService.js'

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
          <label className="owner-form-field"><span>CCCD</span><input inputMode="numeric" pattern="[0-9]{12}" maxLength={12} value={form.citizenId} onChange={(event) => setForm({ ...form, citizenId: event.target.value })} /></label>
          <label className="owner-form-field"><span>Mã số thuế</span><input pattern="[0-9]{10}(-[0-9]{3})?" maxLength={14} value={form.taxCode} onChange={(event) => setForm({ ...form, taxCode: event.target.value })} /></label>
          {status.message && <p className="owner-form-field-wide" role="status">{status.message}</p>}
          <div className="owner-modal-actions"><button className="owner-primary-button" type="submit" disabled={status.saving}>{status.saving ? 'Đang lưu…' : 'Lưu hồ sơ chủ ngựa'}</button></div>
        </form>
      )}
    </section>
  )
}

export function HorseRegistration({ horse, token, editable, onSubmitted, maxFileBytes }) {
  const [documents, setDocuments] = useState(null)
  const [replacementId, setReplacementId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [attempt, setAttempt] = useState(0)
  const id = horse.apiId
  const submissionBlocker = !horse.photo?.trim() ? 'Thêm ảnh đại diện trong mục Sửa hồ sơ trước khi nộp.' : ''

  useEffect(() => {
    const controller = new AbortController()
    listHorseDocuments({ id, token, signal: controller.signal }).then((items) => {
      if (!controller.signal.aborted) setDocuments(items)
    }).catch((error) => {
      if (!controller.signal.aborted) setError(error.message)
    })
    return () => controller.abort()
  }, [id, token, attempt])

  async function handleUpload(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const file = fields.get('file')
    setError('')
    setNotice('')
    if (!file?.size || file.size > maxFileBytes) {
      setError(`Chọn tệp có dung lượng tối đa ${maxFileBytes / 1024 / 1024} MB.`)
      return
    }
    setBusy(true)
    try {
      const existing = documents.find((doc) => String(doc.id) === replacementId)
      const uploaded = await saveHorseDocument({ id, token, docType: existing?.docType ?? fields.get('docType'), file, documentId: existing?.id })
      setDocuments((items) => existing ? items.map((item) => item.id === existing.id ? uploaded : item) : [...items, uploaded])
      form.reset()
      setReplacementId('')
      setNotice(existing ? 'Đã cập nhật giấy tờ.' : 'Đã thêm giấy tờ.')
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove(documentId) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await deleteHorseDocument({ id, token, documentId })
      setDocuments((items) => items.filter((item) => item.id !== documentId))
      setReplacementId('')
      setNotice('Đã bỏ giấy tờ.')
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmit() {
    if (busy || submissionBlocker) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await submitOwnerHorse(id)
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
      {documents ? (
        <>
          {documents.length ? (
            <ul className="owner-document-list">
              {documents.map((item) => (
                <li key={item.id}>
                  <div><strong>{horseDocumentTypes[item.docType]}</strong><a href={apiAssetUrl(item.fileUrl)} target="_blank" rel="noreferrer">{item.fileName}</a></div>
                  {editable && <button className="owner-secondary-button" type="button" disabled={busy} onClick={() => handleRemove(item.id)} aria-label={`Bỏ ${item.fileName}`}>Bỏ</button>}
                </li>
              ))}
            </ul>
          ) : <p>Chưa có giấy tờ.</p>}
          {editable && (
            <>
                <form className="owner-document-upload" onSubmit={handleUpload}>
                  {documents.length > 0 && <label className="owner-form-field"><span>Thao tác</span><select value={replacementId} disabled={busy} onChange={(event) => setReplacementId(event.target.value)}>
                    <option value="">Thêm giấy tờ mới</option>
                    {documents.map((item) => <option value={item.id} key={item.id}>{item.fileName}</option>)}
                  </select></label>}
                  {!replacementId && <label className="owner-form-field"><span>Loại giấy tờ</span><select name="docType" defaultValue="" required disabled={busy}>
                    <option value="" disabled>Chọn loại giấy tờ</option>
                    {Object.entries(horseDocumentTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select></label>}
                  <label className="owner-form-field"><span>Tệp giấy tờ</span><input name="file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" required disabled={busy} /></label>
                  <button type="submit" className="owner-secondary-button" disabled={busy}>{replacementId ? 'Thay giấy tờ' : 'Thêm giấy tờ'}</button>
                </form>
              {submissionBlocker && <p>{submissionBlocker}</p>}
              <button type="button" className="owner-primary-button" onClick={handleSubmit} disabled={busy || Boolean(submissionBlocker)}>Nộp hồ sơ</button>
            </>
          )}
        </>
      ) : error ? (
        <button className="owner-secondary-button" type="button" onClick={() => { setError(''); setAttempt(attempt + 1) }}>Tải lại giấy tờ</button>
      ) : <p role="status">Đang tải giấy tờ…</p>}
    </div>
  )
}
