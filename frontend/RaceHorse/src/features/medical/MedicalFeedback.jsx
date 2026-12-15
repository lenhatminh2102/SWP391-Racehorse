export function QueryNotice({ query, empty }) {
  if (query.loading) return <p role="status">Đang tải dữ liệu…</p>
  if (query.error) return <div>
    <p className="vet-message vet-error" role="alert">{query.error.message}</p>
    <button type="button" className="vet-button" onClick={query.reload}>Tải lại</button>
  </div>
  return empty ? <p>{empty}</p> : null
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
  return <div role="status">
    {result.trainingLocked && <p>Đã khóa tập. Số buổi đã hủy: {result.canceledSessions ?? 0}.</p>}
    {result.warnings?.map((warning) => <p key={warning}>{warning}</p>)}
    {result.inProgressSessionIds?.length > 0 && <p>Buổi đang tập: {result.inProgressSessionIds.map((id) => '#' + id).join(', ')}. Hãy báo HLV phụ trách.</p>}
  </div>
}
