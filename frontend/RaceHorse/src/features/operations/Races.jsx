import { useState } from 'react'
import { raceResult } from '../../../api/operationFields.js'
import { saveOperation } from '../../../api/operationsService.js'
import { Action, Field, HorseSelect, Notice, Records, Select, Tabs, Text } from './Controls.jsx'
import { linkedId, dateLabel, money, useHorses, useResource } from './resources.js'

const surfaces = [['TURF','Cỏ'],['DIRT','Đất'],['SYNTHETIC','Nhân tạo'],['SAND','Cát']]
const upcoming = value => Date.parse(value.slice(0, 19) + '+07:00') > Date.now()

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

function Eligibility({ token, user, race, saved }) {
  const [horse, setHorse] = useState('')
  const trainer = user.role === 'HEAD_TRAINER'
  const roster = useHorses(token)
  const query = useResource(token, horse && 'races/' + race.id + '/eligibility?horseId=' + horse)
  return <div className="op-wide">
    <div className="op-tools">
      <HorseSelect query={roster} trainerId={trainer ? user.id : null} value={horse} onChange={e => setHorse(e.target.value)} />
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

function Entry({ token, user, entry, saved }) {
  const path = 'race-entries/' + entry.id + '/'
  const waiting = entry.status === 'WAITING_OWNER'
  const confirmed = entry.status === 'CONFIRMED'
  const ahead = upcoming(entry.raceDate)
  const manager = user.role === 'CLUB_MANAGER'
  const title = entry.horseName + ' · ' + entry.raceName
  return <article>
    <div>
      <h3>{title}</h3><small>{entry.statusName} · {dateLabel(entry.raceDate)} · {entry.location}</small>
      <p>{money.format(entry.entryFee)} · {entry.registeredByName}</p>
      {waiting && <p>Hạn duyệt · {dateLabel(entry.approveBy)}</p>}
      {entry.ownerNote && <p>{entry.ownerNote}</p>}
      {entry.cancelReason && <p>{entry.cancelReason}</p>}
      {entry.resultEnteredAt && <p>{entry.notFinished ? 'Không về đích' : 'Hạng ' + entry.finishPosition}
        {entry.finishTime && ' · ' + entry.finishTime} · {money.format(entry.prizeAmount ?? 0)}</p>}
    </div>
    <div className="op-tools">
      {waiting && user.role === 'HORSE_OWNER' && ['approve','decline'].map(decision =>
        <Action key={decision} label={decision === 'approve' ? 'Duyệt' : 'Từ chối'} primary={decision === 'approve'}
          title={title} confirm={decision === 'approve' ? 'Đồng ý tham dự' : 'Từ chối tham dự'} onSaved={saved}
          submit={fields => saveOperation(token, path + decision, 'POST', { note: fields.get('note').trim() || null })}>
          <p>Lệ phí đăng ký · {money.format(entry.entryFee)}</p><Text />
        </Action>)}
      {(manager || user.role === 'HEAD_TRAINER') && ahead && (waiting || confirmed) &&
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
  const [selected, setSelected] = useState(null)
  const [single, setSingle] = useState(entryId)
  const manager = user.role === 'CLUB_MANAGER'
  const races = tab === 'races'
  const path = raceId ? 'races/' + raceId : races ? 'races?includePast=' + past + '&page=' + page
    : single ? 'race-entries/' + single : 'race-entries?page=' + page + (selected ? '&raceId=' + selected.id : '')
  const query = useResource(token, path)
  function switchTab(next, race) {
    setRaceId(null)
    setSelected(race ?? null)
    setSingle(null)
    setTab(next)
    setPage(0)
  }
  function saved() {
    query.reload()
    notify('Đã cập nhật thông tin giải đua.')
  }
  return <>
    <Tabs items={{ races: 'Lịch giải đua', entries: 'Đăng ký và kết quả' }} value={tab} onChange={next => switchTab(next)} />
    {races ? <div className="op-tools">
      {raceId && <button onClick={() => setRaceId(null)}>Tất cả giải</button>}
      <label className="op-check"><input type="checkbox" checked={past} onChange={e => { setRaceId(null); setPast(e.target.checked); setPage(0) }} />Bao gồm giải đã qua</label>
      {manager && <RaceForm token={token} saved={saved} />}
    </div> : (single || selected) && <div className="op-tools"><strong>{selected?.name || 'Lượt đăng ký #' + single}</strong>
      <button onClick={() => switchTab('entries')}>Xem tất cả</button></div>}
    {single && !races ? <div className="op-list"><Notice query={query} />
      {query.data && <Entry token={token} entry={query.data} user={user} saved={saved} />}</div>
      : <Records query={query} rows={raceId && query.data ? [query.data] : undefined} page={page} onPage={setPage}>{item => races
        ? <article key={item.id}>
          <div><h3>{item.name} · {item.location}</h3>
            <small>{dateLabel(item.raceDate)} · {item.distanceM} m · {item.surfaceName} · {money.format(item.entryFee)}</small>
            <p>{item.registrationOpen ? 'Đăng ký đến ' + dateLabel(item.registrationDeadline) : 'Đã đóng đăng ký'}</p>
            <p>{[item.organizer, item.raceClass, item.minAge && 'Từ ' + item.minAge + ' tuổi', item.maxAge && 'Đến ' + item.maxAge + ' tuổi'].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="op-tools">
            <button onClick={() => switchTab('entries', item)}>Lượt đăng ký</button>
            {manager && upcoming(item.raceDate) && <RaceForm token={token} race={item} saved={saved} />}
            {manager && <Action label="Xóa" title="Xóa giải đua" danger confirm="Xóa giải" onSaved={() => { setRaceId(null); setPage(0); saved() }}
              submit={() => saveOperation(token, 'races/' + item.id, 'DELETE')}><p>Xóa giải {item.name} tại {item.location}?</p></Action>}
          </div>
          {item.registrationOpen && (manager || user.role === 'HEAD_TRAINER') &&
            <details className="op-wide"><summary>Kiểm tra điều kiện {manager ? '' : 'và đăng ký'}</summary>
              <Eligibility token={token} user={user} race={item} saved={() => { switchTab('entries', item); notify('Đã gửi đăng ký đến chủ ngựa.') }} />
            </details>}
        </article> : <Entry key={item.id} token={token} user={user} entry={item} saved={saved} />}</Records>}
  </>
}
