import { getTrainingDashboard, listTrainingSessions, listOwnerTrainingSessions, listTrainingCancelRequests } from '../../../client-api/trainingService.js'
import { useTrainingRefresh } from './useTrainingRefresh.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { useTrainingRules } from './trainingConfig.js'
import { canRequestTrainingCancellation, sessionTimeRange, exerciseLabels, formatTime, readSessionVolume, sameTrainingId, trainingRestriction } from './trainingRules.js'
import { trainingWeek } from './trainingWeek.js'
import { vitalsLabels, actionLabels, surfaceLabels, intensityLabels, dateNumber, formatDate } from './sessionFormat.js'
import { QueryFeedback, SessionStatus, OwnerPagination } from './SessionFeedback.jsx'

function loadDay({ token, search, signal }) {
  return listTrainingSessions({ token, date: search, signal })
}

export function OwnerSessions({ token, horseId, onSession, page, setPage }) {
  const rules = useTrainingRules()
  const query = useApiQuery(listOwnerTrainingSessions, token, { id: horseId, page, size: 20 })
  const { items = [], totalPages = 0 } = query.data ?? {}
  return (
    <section className="training-panel">
      <h2>Lịch và kết quả buổi tập</h2>
      <QueryFeedback query={query} loadingText="Đang tải lịch tập…" />
      {query.data && !items.length && <p role="status">Chưa có buổi tập nào.</p>}
      <ol className="training-session-list">
        {items.map(item => (
          <li className="training-session-row" key={item.id}>
            <div className="training-session-row-info">
              <time dateTime={item.sessionDate}>{formatDate(item.sessionDate)}</time>
              <span>{sessionTimeRange(item, rules)}</span>
            </div>
            <div className="training-session-row-info">
              <strong>{[item.intensityName || intensityLabels[item.intensity], item.surfaceName,
                item.distanceM != null && 'Cự ly dự kiến ' + dateNumber.format(item.distanceM) + ' m'].filter(Boolean).join(' · ')}</strong>
              {item.status === 'DONE' && <span>{item.evaluatedAt
                ? (item.rating != null ? 'Đánh giá ' + item.rating + '/5' : 'Đã đánh giá') : 'Chờ HLV đánh giá'}</span>}
              {item.evaluatedAt && vitalsLabels[item.vitalsStatus] && <span>Sinh hiệu · {vitalsLabels[item.vitalsStatus]}</span>}
              {item.cancelReason && <span>{item.cancelReason}</span>}
            </div>
            <SessionStatus session={item} />
            <button type="button" className="training-button" onClick={() => onSession(item.id)}>Xem buổi tập</button>
          </li>
        ))}
      </ol>
      <OwnerPagination page={page} setPage={setPage} totalPages={totalPages} />
    </section>
  )
}

export function SessionList({ token, role, userId, horseIds, date, onDate, onSession, refreshKey }) {
  const rules = useTrainingRules()
  const groom = role === 'GROOM'
  const board = useApiQuery(loadDay, token, { search: date, size: refreshKey, keepPreviousData: true })
  const restrictions = useApiQuery(getTrainingDashboard, token, { enabled: !groom, size: refreshKey, keepPreviousData: true })
  const checkRequests = groom && date >= getOwnerToday()
  const requests = useApiQuery(listTrainingCancelRequests, token, { enabled: checkRequests, search: 'PENDING', keepPreviousData: true })
  const pendingIds = new Set(requests.data?.map(request => String(request.sessionId)))
  useTrainingRefresh(() => {
    if (!board.loading) board.reload()
    if (checkRequests && !requests.loading) requests.reload()
    if (!groom && !restrictions.loading) restrictions.reload()
  }, date >= getOwnerToday() && role !== 'VETERINARIAN')
  const sessions = board.data?.filter((session) => (!horseIds || horseIds.has(String(session.horseId)))
    && (!groom || session.groomId == null || sameTrainingId(session.groomId, userId)))
  const restrictedHorses = new Map(restrictions.data?.restrictedHorses?.map((horse) => [horse.id, horse]))

  return (
    <section className="training-panel training-session-panel" aria-labelledby="training-schedule-heading">
      <header className="training-session-heading">
        <div>
          <h2 id="training-schedule-heading">{horseIds && !groom ? 'Lịch tập của tôi' : 'Lịch tập trong ngày'}</h2>
        </div>
        <div className="training-session-actions">
          <label className="training-field">
            <span>Ngày xem lịch</span>
            <input type="date" value={date} onChange={(event) => { if (event.target.value) onDate(event.target.value) }} />
          </label>
          <button type="button" className="training-button" onClick={() => onDate(getOwnerToday())}>Hôm nay</button>
        </div>
      </header>
      <div className="training-week" role="group" aria-label="Chọn ngày trong tuần">
        {trainingWeek(date).map((day, index) => (
          <button type="button" key={day} onClick={() => onDate(day)} aria-pressed={date === day}
            aria-label={(index === 6 ? 'Chủ nhật' : 'Thứ ' + (index + 2)) + ' ngày ' + formatDate(day)}>
            <span>{index === 6 ? 'CN' : 'T' + (index + 2)}</span>
            <time dateTime={day}>{day.slice(-2)}</time>
          </button>
        ))}
      </div>
      <QueryFeedback query={board} loadingText="Đang tải lịch tập…" />
      {restrictions.error && <QueryFeedback query={restrictions} errorText="Không thể kiểm tra hạn chế huấn luyện trong ngày." />}
      {requests.error && <QueryFeedback query={requests} errorText="Không kiểm tra được yêu cầu hủy đang chờ." />}
      {sessions?.length === 0 && <p className="training-session-empty" role="status">{groom ? 'Bạn chưa được giao buổi tập nào vào ngày' : 'Không có buổi tập ngày'} {formatDate(date)}.</p>}
      {sessions?.length > 0 && (
        <ol className="training-session-list">
          {sessions.map((session) => {
            const time = formatTime(session.startTime)
            const { exercise } = readSessionVolume(session)
            const health = restrictedHorses.get(session.horseId)
            const blocked = (session.status === 'PLANNED' || (session.status === 'IN_PROGRESS' && health?.trainingLocked)) && health && trainingRestriction(health, session.intensity, 'start', session.sessionDate)
            return (
              <li key={session.id} className="training-session-row">
                <time dateTime={session.sessionDate + (time ? 'T' + time : '')}>{sessionTimeRange(session, rules) || 'Chưa có giờ'}</time>
                <div className="training-session-row-info">
                  <strong>{session.horseName}</strong>
                  <span>{[session.horseCode, exerciseLabels[exercise], session.surfaceName || surfaceLabels[session.surface], `${dateNumber.format(session.distanceM)} m`].filter(Boolean).join(' · ')}</span>
                  <span>{session.intensityName || intensityLabels[session.intensity]}</span>
                  {vitalsLabels[session.vitalsStatus] && <span>Sinh hiệu · {vitalsLabels[session.vitalsStatus]}</span>}
                  {['HEAD_TRAINER', 'CLUB_MANAGER'].includes(role) && <span>Nhân viên chăm ngựa · {session.groomName || 'Chưa phân công'}</span>}
                </div>
                {blocked ? <span className="training-session-status" data-status="CANCELED">Tạm chặn · {blocked}</span> : <SessionStatus session={session} />}
                <div className="training-row-actions">
                  {groom && session.groomId == null ? <small>Chưa giao trực tiếp cho Groom</small> :
                    <button className="training-button" type="button" onClick={() => onSession(session.id, '', date)} aria-label={'Xem buổi tập của ' + session.horseName + ' #' + session.id}>Xem buổi tập</button>}
                  {groom && session.groomId != null && requests.data && canRequestTrainingCancellation(session, undefined, rules) && (
                    pendingIds.has(String(session.id))
                      ? <span className="training-session-status">Chờ HLV duyệt hủy</span>
                      : <button className="training-button" type="button" onClick={() => onSession(session.id, 'requestCancel', date)}>{actionLabels.requestCancel}</button>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
