import { useEffect, useState } from 'react'
import { downloadAdmissionDocument, saveDocumentDownload } from '../../../../api/admissionService.js'
import { apiAssetUrl, apiRequest } from '../../../../api/apiClient.js'
import { getHorseMedicalHistory, horseHealthStatuses } from '../../../../api/horseService.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'

function requestDocument(file, token, signal) {
  if (file.source === 'ADMISSION') return downloadAdmissionDocument(file.admissionId, file.id, token, signal)
  return apiRequest(file.fileUrl, { token, signal, responseType: 'blob' })
}

function DocumentPreview({ file, token, pdf, requiresToken }) {
  const [blobUrl, setBlobUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!requiresToken) return
    const controller = new AbortController()
    let url
    requestDocument(file, token, controller.signal).then((blob) => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(blob)
      setBlobUrl(url)
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url) }
  }, [file, requiresToken, token])
  const url = requiresToken ? blobUrl : apiAssetUrl(file.fileUrl)
  if (failed) return <small>Không tải được bản xem trước.</small>
  if (!url) return null
  if (pdf) return <object className="owner-document-preview" data={`${url}#page=1&toolbar=0&navpanes=0&view=Fit`} type="application/pdf" aria-label={`Xem trước ${file.fileName}`}><span>Tệp PDF · Dùng tên tệp phía trên để mở.</span></object>
  return <img className="owner-document-preview" src={url} loading="lazy" alt={`Xem trước ${file.fileName}`} onError={() => setFailed(true)} />
}

export function HorseDocumentLink({ file, token, className, missingFileMessage, children, preview = false }) {
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const requiresToken = file.source === 'ADMISSION' || /^\/api\/horses\/\d+\/documents\/\d+\/file$/.test(file.fileUrl)
  async function download() {
    setPending(true)
    setError(null)
    try {
      saveDocumentDownload(await requestDocument(file, token), file.fileName)
    } catch (requestError) {
      setError(requestError)
    } finally {
      setPending(false)
    }
  }
  const url = apiAssetUrl(file.fileUrl)
  const pdf = file.contentType === 'application/pdf' || /\.pdf$/i.test(file.fileName)
  const image = /^image\/(jpeg|png|webp)$/i.test(file.contentType) || /\.(jpe?g|png|webp)$/i.test(file.fileName)
  return <>
    {requiresToken ? <span>
      <button type="button" className={className} disabled={pending} onClick={download}>{pending ? 'Đang tải…' : children}</button>
      {error && (error.status === 404 && missingFileMessage
        ? missingFileMessage
        : <span role="alert"> {error.message}</span>)}
    </span> : url ? <a className={className} href={url} target="_blank" rel="noreferrer">{children}</a> : <span>{children}</span>}
    {preview && (image || pdf) && <DocumentPreview key={`${token}:${file.source}:${file.admissionId}:${file.id}:${file.uploadedAt}:${file.fileUrl}`} file={file} token={token} pdf={pdf} requiresToken={requiresToken} />}
  </>
}

const examType = { ADMISSION: 'Khám nhập chuồng', ROUTINE: 'Khám định kỳ', FOLLOW_UP: 'Tái khám', INCIDENT: 'Khám sự cố' }

export function HorseMedicalHistory({ id, token, buttonClass }) {
  const [page, setPage] = useState(0)
  const [weightsOnly, setWeightsOnly] = useState(false)
  const history = useApiQuery(getHorseMedicalHistory, token, { id, page, weightsOnly })
  const items = history.data?.items ?? []
  return (
    <section>
      <h3>Lịch sử khám và cân nặng</h3>
      <label><input type="checkbox" checked={weightsOnly} onChange={(event) => { setWeightsOnly(event.target.checked); setPage(0) }} /> Chỉ xem lần có cân nặng</label>
      {history.loading && <p role="status">Đang tải lịch sử khám…</p>}
      {history.error && <p role="alert">{history.error.message} <button className={buttonClass} type="button" onClick={history.reload}>Thử lại</button></p>}
      {history.data && (items.length ? <ul>
        {items.map((entry) => <li key={entry.id}>
          <strong>{entry.examDate?.slice(0, 10).split('-').reverse().join('/')} · {examType[entry.examType] || 'Khám thú y'}</strong>
          {entry.weightKg != null && <> · {entry.weightKg} kg</>}
          {entry.vetName && <> · {entry.vetName}</>}
          {entry.healthStatus && <> · {horseHealthStatuses[entry.healthStatus]}</>}
          {entry.diagnosis && <div>{entry.diagnosis}</div>}
        </li>)}
      </ul> : <p>Chưa có lần khám phù hợp.</p>)}
      {history.data?.totalPages > 1 && <>
        <button className={buttonClass} type="button" onClick={() => setPage(page - 1)} disabled={page === 0}>Trang trước</button>
        <button className={buttonClass} type="button" onClick={() => setPage(page + 1)} disabled={page + 1 >= history.data.totalPages}>Trang sau</button>
      </>}
    </section>
  )
}
