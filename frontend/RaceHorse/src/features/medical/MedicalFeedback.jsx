import { useEffect, useRef, useState } from 'react'
import { apiAssetUrl } from '../../../client-api/apiClient.js'
import { horseHealthStatuses } from '../../../client-api/horseService.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'

export function DetailBack({ label, onClick }) {
  const button = useRef(null)
  useEffect(() => {
    const columns = button.current.closest('.vet-medical-columns')
    if (columns?.firstElementChild.hidden || columns?.firstElementChild.getClientRects().length === 0) {
      button.current.focus()
    }
  }, [])
  return <button ref={button} type="button" className="vet-button vet-icon-button" aria-label={label} onClick={onClick}>
    <VetIcon name="chevronLeft" />
  </button>
}

export function HorsePhoto({ horse }) {
  const path = horse?.photoUrl || horse?.photo
  const url = typeof path === 'string' ? apiAssetUrl(path) : ''
  const [broken, setBroken] = useState('')
  return <span className="vet-row-symbol" aria-hidden="true">
    {url && url !== broken
      ? <img loading="lazy" alt="" src={url} onError={() => setBroken(url)} />
      : <VetIcon name="horse" />}
  </span>
}

export function ExamHorse({ horse }) {
  const location = [horse.stallCode && 'Ô chuồng ' + horse.stallCode, horse.stableAreaName].filter(Boolean)
  return <div className="vet-exam-horse">
    <HorsePhoto horse={horse} />
    <div>
      <small>Ngựa được khám</small>
      <div className="vet-exam-name">
        <strong>{horse.name}</strong>
        <span className="vet-badge">{horse.code || 'ID ' + horse.id}</span>
      </div>
      <p>{[...location, horseHealthStatuses[horse.healthStatus]].filter(Boolean).join(' · ')}</p>
    </div>
  </div>
}

export function QueryNotice({ query, empty }) {
  if (query.loading) return <p className="vet-medical-muted" role="status">Đang tải dữ liệu…</p>
  if (query.error) return <div className="vet-actions">
    <p className="vet-message vet-error" role="alert">{query.error.message}</p>
    <button type="button" className="vet-button" onClick={query.reload}>Tải lại</button>
  </div>
  return empty ? <div className="vet-no-data" role="status"><VetIcon name="clipboard" /><p>{empty}</p></div> : null
}

export function MedicalError({ error }) {
  if (!error) return null
  const messages = Object.entries(error.fields ?? {}).filter(([, message]) => typeof message === 'string')
  return <div className="vet-message vet-error" role="alert">
    {(error.status === 409 || !messages.some(([, text]) => text === error.message)) && <p>{error.status === 409 && '409 · '}{error.message}</p>}
    {messages.length > 0 && <ul>
      {messages.map(([field, message]) => (
        <li key={field}>{field} · {message}</li>
      ))}
    </ul>}
  </div>
}

export function LockImpact({ result }) {
  if (!result) return null
  return <div role="status" className="vet-message vet-lock-impact">
    {result.trainingLocked && <p>Đã khóa tập. Số buổi đã hủy: {result.canceledSessions ?? 0}.</p>}
    {result.warnings?.map((warning) => <p key={warning}>{warning}</p>)}
    {result.inProgressSessionIds?.length > 0 && <p>Buổi đang tập: {result.inProgressSessionIds.map((id) => '#' + id).join(', ')}. Hãy báo HLV phụ trách.</p>}
  </div>
}
