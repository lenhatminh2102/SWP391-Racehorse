import { useEffect, useState } from 'react'
import { raceResult } from '../../../client-api/operationFields.js'
import { saveOperation } from '../../../client-api/operationsService.js'
import { Action, DateRange, Field, HorseSelect, Notice, Records, Select, Tabs, Text } from './Controls.jsx'
import { linkedId, dateLabel, money, useApprovedHorses, useResource } from './resources.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { getHorseRaceHistory } from '../../../client-api/horseService.js'
import { horseCostPath, canDecide, entryListPath, raceListPath, isUpcoming } from './workflowRules.js'

const surfaces = [['TURF','Cỏ'],['DIRT','Đất'],['SYNTHETIC','Nhân tạo'],['SAND','Cát']]
const statuses = [
  ['WAITING_OWNER', 'Chờ chủ ngựa duyệt'], ['CONFIRMED', 'Đã xác nhận'],
  ['DECLINED', 'Đã từ chối'], ['CANCELED', 'Đã hủy'],
]

function RaceHistory({ token, roster, horse, setHorse }) {
  const allowed = roster.data?.some(h => String(h.id) === horse)
  const history = useApiQuery(getHorseRaceHistory, token, { id: horse, enabled: Boolean(allowed) })
  const report = history.data
  return <>
    <div className="op-tools">
      <HorseSelect query={roster} value={horse} onChange={e => setHorse(e.target.value)} />
      {allowed && <button onClick={history.reload}>Làm mới</button>}
    </div>
    {!horse && <p className="op-muted">Chọn ngựa để xem kết quả tại câu lạc bộ và trước khi nhập chuồng.</p>}
    {horse && roster.data && !allowed && <p role="alert">Bạn không có quyền xem thành tích của ngựa này.</p>}
    {history.loading || history.error ? <Notice query={history} /> : report && <>
      <section className="op-race-summary" aria-label="Tổng kết thành tích">
        <h2>{report.horseName}</h2>
        <dl>
          <div><dt>Số lần thi đấu</dt><dd>{report.raceCount}</dd></div>
          <div><dt>Về nhất</dt><dd>{report.wins}</dd></div>
          <div><dt>Tổng tiền thưởng</dt><dd>{money.format(report.totalPrize)}</dd></div>
        </dl>
      </section>
      <Records query={history} rows={report.races} empty="Chưa có kết quả thi đấu.">{(item, index) =>
        <article key={item.entryId ?? 'past-' + index}>
          <div><h3>{item.raceName}</h3>
            <small>{[dateLabel(item.raceDate), item.location, item.distanceM && item.distanceM + ' m',
              item.source === 'CENTER' ? 'Tại CLB' : 'Trước khi nhập chuồng'].filter(Boolean).join(' · ')}</small>
            <p>{item.notFinished ? 'Không về đích' : item.finishPosition ? 'Hạng ' + item.finishPosition : 'Chưa ghi hạng'}
              {item.finishTime && ' · ' + item.finishTime}</p>
          </div>
          {item.prizeAmount != null && <strong>{money.format(item.prizeAmount)}</strong>}
        </article>}
      </Records>
    </>}
  </>
}

function RaceForm({ token, race, saved }) {
  const editing = Boolean(race)
  function submit(fields) {
    const body = Object.fromEntries(fields)
    for (const key of ['distanceM','minAge','maxAge','entryFee']) body[key] = body[key] === '' ? null : Number(body[key])
    if (body.registrationDeadline >= body.raceDate) throw new Error('Hạn đăng ký phải trước giờ đua.')
    if (body.maxAge && body.minAge > body.maxAge) throw new Error('Tuổi tối đa phải từ tuổi tối thiểu trở lên.')
    return saveOperation(token, editing ? 'races/' + race.id : 'races', editing ? 'PUT' : 'POST', body)
  }
  return <Action label={editing ? 'Chỉnh sửa' : 'Tạo giải đua'} primary={!editing} submit={submit} onSaved={saved}>
    <Field label="Tên giải" name="name" defaultValue={race?.name} maxLength={150} />
    <Field label="Ban tổ chức" name="organizer" required={false} defaultValue={race?.organizer} maxLength={150} />
    <Field label="Ngày giờ đua" type="datetime-local" name="raceDate" defaultValue={race?.raceDate.slice(0, 16)} />
    <Field label="Hạn đăng ký" type="datetime-local" name="registrationDeadline" defaultValue={race?.registrationDeadline.slice(0, 16)} />
    <Field label="Địa điểm" name="location" defaultValue={race?.location} maxLength={200} />
    <Field label="Cự ly (m)" type="number" min="1" max="10000" name="distanceM" defaultValue={race?.distanceM} />
    <Select label="Mặt đường" options={surfaces} name="surface" defaultValue={race?.surface} />
    <Field label="Hạng giải" name="raceClass" required={false} defaultValue={race?.raceClass} maxLength={20} />
    <Field label="Tuổi tối thiểu" type="number" min="1" max="30" required={false} name="minAge" defaultValue={race?.minAge} />
    <Field label="Tuổi tối đa" type="number" min="1" max="30" required={false} name="maxAge" defaultValue={race?.maxAge} />
    <Field label="Lệ phí (đ)" type="number" min="0" name="entryFee" defaultValue={race?.entryFee} />
  </Action>
}

function Eligibility({ token, user, race, saved, roster }) {
  const [horse, setHorse] = useState('')
  const trainer = user.role === 'HEAD_TRAINER'
  const active = { ...roster, data: roster.data?.filter(h => h.lifeStatus === 'ACTIVE') }
  const query = useResource(token, horse && 'races/' + race.id + '/eligibility?horseId=' + horse)
  return <div className="op-wide">
    <div className="op-tools">
      <HorseSelect query={active} trainerId={trainer ? user.id : null} value={horse} onChange={e => setHorse(e.target.value)} />
      <Notice query={query} />
      {query.data?.eligible && <strong>Đủ điều kiện</strong>}
      {trainer && query.data?.eligible && <Action primary label="Gửi đăng ký" onSaved={saved}
        submit={() => saveOperation(token, 'race-entries', 'POST', { horseId: Number(horse), raceId: race.id })}>
        <p>Gửi yêu cầu cho chủ ngựa {query.data.horseName} duyệt tham dự {race.name} với lệ phí {money.format(race.entryFee)}.</p>
      </Action>}
    </div>
    {query.data && !query.data.eligible && <p role="alert">{query.data.reasons.join(' ') || 'Chưa đủ điều kiện đăng ký.'}</p>}
  </div>
}

function ResultFields({ entry }) {
  const [dnf, setDnf] = useState(entry.notFinished)
  return <>
    <label className="op-check op-wide"><input type="checkbox" name="notFinished" checked={dnf} onChange={e => setDnf(e.target.checked)} />Không về đích</label>
    {!dnf && <>
      <Field label="Hạng về đích" name="finishPosition" type="number" min="1" defaultValue={entry.finishPosition} />
      <Field label="Thời gian (m:ss.SS)" placeholder="1:23.45" name="finishTime" pattern="[0-9]{1,2}:[0-5][0-9]([.][0-9]{1,2})?" required={false} defaultValue={entry.finishTime} />
    </>}
    <Field label="Tiền thưởng (đ)" type="number" name="prizeAmount" min="0" defaultValue={entry.prizeAmount ?? 0} />
  </>
}

function Entry({ token, user, entry, saved, roster, onHistory, now }) {
  const path = 'race-entries/' + entry.id + '/'
  const waiting = entry.status === 'WAITING_OWNER'
  const confirmed = entry.status === 'CONFIRMED'
  const ahead = isUpcoming(entry.raceDate, now)
  const decisionOpen = canDecide(entry, now)
  const trainer = user.role === 'HEAD_TRAINER' && roster.data?.some(h => h.id === entry.horseId && h.trainerId === user.id)
  const manager = user.role === 'CLUB_MANAGER'
  const costs = confirmed && horseCostPath(user.role, entry.horseId, entry.ownerDecidedAt)
  const title = entry.horseName + ' · ' + entry.raceName
  return <article>
    <div>
      <h3>{title}</h3><small>{entry.statusName} · {dateLabel(entry.raceDate)} · {entry.location}</small>
      <p>{money.format(entry.entryFee)} · {entry.registeredByName}</p>
      {waiting && <p className={!decisionOpen ? 'op-warning' : ''}>{decisionOpen ? 'Hạn duyệt' : 'Đã hết hạn duyệt'} · {dateLabel(entry.approveBy)}</p>}
      {entry.ownerNote && <p>{entry.ownerNote}</p>}
      {entry.cancelReason && <p>{entry.cancelReason}</p>}
      {entry.resultEnteredAt && <p>{entry.notFinished ? 'Không về đích' : 'Hạng ' + entry.finishPosition}
        {entry.finishTime && ' · ' + entry.finishTime} · {money.format(entry.prizeAmount ?? 0)}</p>}
    </div>
    <div className="op-tools">
      {costs && entry.entryFee > 0 && <a className="op-link" href={costs}>Xem chi phí</a>}
      {entry.resultEnteredAt && <button onClick={() => onHistory(entry.horseId)}>Xem thành tích</button>}
      {decisionOpen && user.role === 'HORSE_OWNER' && ['approve','decline'].map(decision =>
        <Action key={decision} label={decision === 'approve' ? 'Duyệt' : 'Từ chối'} primary={decision === 'approve'}
          title={title} confirm={decision === 'approve' ? 'Đồng ý tham dự' : 'Từ chối tham dự'} onSaved={saved}
          submit={fields => saveOperation(token, path + decision, 'POST', { note: fields.get('note').trim() || null })}>
          <p>Lệ phí đăng ký · {money.format(entry.entryFee)}</p><Text />
        </Action>)}
      {(manager || trainer) && ahead && (waiting || confirmed) &&
        <Action label="Hủy đăng ký" title={'Hủy · ' + title} danger onSaved={saved}
          submit={fields => saveOperation(token, path + 'cancel', 'POST', { reason: fields.get('reason').trim() })}>
          <Text name="reason" label="Lý do hủy" required />
        </Action>}
      {manager && confirmed && !ahead && <Action label={entry.resultEnteredAt ? 'Sửa kết quả' : 'Nhập kết quả'} title={title}
        onSaved={saved} submit={fields => saveOperation(token, path + 'result', 'PUT', raceResult(fields))}>
        <ResultFields entry={entry} />
      </Action>}
    </div>
  </article>
}

export default function Races({ user, token, notify, entryId }) {
  const [raceId, setRaceId] = useState(() => !entryId && linkedId('race'))
  const [tab, setTab] = useState(entryId || (!raceId && user.role === 'HORSE_OWNER') ? 'entries' : 'races')
  const [page, setPage] = useState(0)
  const [past, setPast] = useState(false)
  const [[from, to], setRange] = useState(['', ''])
  const [horse, setHorse] = useState('')
  const [status, setStatus] = useState('')
  const roster = useApprovedHorses(token)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000)
    return () => window.clearInterval(timer)
  }, [])
  const [selected, setSelected] = useState(null)
  const [single, setSingle] = useState(entryId)
  const manager = user.role === 'CLUB_MANAGER'
  const races = tab === 'races'
  const history = tab === 'history'
  const path = history ? null : raceId ? 'races/' + raceId : races ? raceListPath(page, past, from, to)
    : single ? 'race-entries/' + single : entryListPath(page, selected?.id, horse, status)
  const query = useResource(token, path)
  function switchTab(next, race) {
    setRaceId(null)
    setSelected(race ?? null)
    setStatus('')
    if (next !== 'history') setHorse('')
    setSingle(null)
    setTab(next)
    setPage(0)
  }
  function saved() {
    query.reload()
    notify('Đã cập nhật thông tin giải đua.')
  }
  function onHistory(id) {
    switchTab('history')
    setHorse(String(id))
  }
  const entryProps = { token, user, saved, roster, onHistory, now }
  const tabs = <Tabs items={{ races: 'Lịch giải đua', entries: 'Đăng ký và kết quả', history: 'Thành tích' }}
    value={tab} onChange={next => switchTab(next)} />
  if (history) return <>{tabs}<RaceHistory token={token} roster={roster} horse={horse} setHorse={setHorse} /></>
  return <>
    {tabs}
    {races ? <div className="op-tools">
      {raceId && <button onClick={() => setRaceId(null)}>Tất cả giải</button>}
      {!raceId && <DateRange from={from} to={to} onChange={(start, end) => {
        setRange([start, end])
        setPage(0)
        if (start || end) setPast(true)
      }} />}
      <label className="op-check"><input type="checkbox" checked={past} onChange={e => { setRaceId(null); setPast(e.target.checked); setPage(0) }} />Bao gồm giải đã qua</label>
      {manager && <RaceForm token={token} saved={saved} />}
    </div> : (single || selected) && <div className="op-tools"><strong>{selected?.name || 'Lượt đăng ký #' + single}</strong>
      <button onClick={() => switchTab('entries')}>Xem tất cả</button></div>}
    {!races && !single && <div className="op-tools">
      <HorseSelect query={roster} required={false} placeholder="Tất cả ngựa" value={horse}
        onChange={e => { setHorse(e.target.value); setPage(0) }} />
      <Select label="Trạng thái" required={false} placeholder="Tất cả" options={statuses} value={status}
        onChange={e => { setStatus(e.target.value); setPage(0) }} />
      <button onClick={query.reload}>Làm mới</button>
    </div>}
    {single && !races ? <div className="op-list"><Notice query={query} />
      {query.data && <Entry entry={query.data} {...entryProps} />}</div>
      : <Records query={query} rows={raceId && query.data ? [query.data] : undefined} page={page} onPage={setPage}>{item => races
        ? <article key={item.id}>
          <div><h3>{item.name} · {item.location}</h3>
            <small>{dateLabel(item.raceDate)} · {item.distanceM} m · {item.surfaceName} · {money.format(item.entryFee)}</small>
            <p>{item.registrationOpen && isUpcoming(item.registrationDeadline, now) ? 'Đăng ký đến ' + dateLabel(item.registrationDeadline) : 'Đã đóng đăng ký'}</p>
            <p>{[item.organizer, item.raceClass, item.minAge && 'Từ ' + item.minAge + ' tuổi', item.maxAge && 'Đến ' + item.maxAge + ' tuổi'].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="op-tools">
            <button onClick={() => switchTab('entries', item)}>Lượt đăng ký</button>
            {manager && isUpcoming(item.raceDate, now) && <RaceForm token={token} race={item} saved={saved} />}
            {manager && <Action label="Xóa" title="Xóa giải đua" danger confirm="Xóa giải" onSaved={() => { setRaceId(null); setPage(0); saved() }}
              submit={() => saveOperation(token, 'races/' + item.id, 'DELETE')}><p>Xóa giải {item.name} tại {item.location}?</p></Action>}
          </div>
          {item.registrationOpen && isUpcoming(item.registrationDeadline, now) && (manager || user.role === 'HEAD_TRAINER') &&
            <details className="op-wide"><summary>Kiểm tra điều kiện {manager ? '' : 'và đăng ký'}</summary>
              <Eligibility roster={roster} token={token} user={user} race={item} saved={() => { switchTab('entries', item); notify('Đã gửi đăng ký đến chủ ngựa.') }} />
            </details>}
        </article> : <Entry key={item.id} entry={item} {...entryProps} />}</Records>}
  </>
}
