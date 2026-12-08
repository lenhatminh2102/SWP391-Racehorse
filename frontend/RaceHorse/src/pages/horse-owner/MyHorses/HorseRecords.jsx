import { useState } from 'react'
import { saveAdmissionDownload } from '../../../../api/admissionService.js'
import { apiAssetUrl } from '../../../../api/apiClient.js'
import { getHorseMedicalHistory, horseHealthStatuses } from '../../../../api/horseService.js'
import { useApiQuery } from '../../../hooks/useApiQuery.js'

export function HorseDocumentLink({ file, token, className, missingFileMessage, children }) {
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  async function download() {
    setPending(true)
    setError(null)
    try {
      await saveAdmissionDownload(file.admissionId, file.id, file.fileName, token)
    } catch (requestError) {
      setError(requestError)
    } finally {
      setPending(false)
    }
  }
  if (file.source === 'ADMISSION') {
    return <span>
      <button type="button" className={className} disabled={pending} onClick={download}>{pending ? 'Đang tải…' : children}</button>
      {error && (error.status === 404 && missingFileMessage
        ? missingFileMessage
        : <span role="alert"> {error.message}</span>)}
    </span>
  }
  const url = apiAssetUrl(file.fileUrl)
  return url ? <a className={className} href={url} target="_blank" rel="noreferrer">{children}</a> : <span>{children}</span>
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
