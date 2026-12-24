import { useState } from 'react'
import { candidateLabel } from '../../../client-api/groomLeaveFields.js'
import { saveOperation } from '../../../client-api/operationsService.js'
import { Action, Notice, Records, Select } from '../operations/Controls.jsx'
import { useHorses, useResource } from '../operations/resources.js'

function PrimaryGroomAction({ token, horse, primaryGroom, grooms, onSaved }) {
  const candidates = grooms.filter(groom => {
    if (!groom.active || groom.groomId === primaryGroom?.groomId) return false
    const alreadyCoveringHorse = groom.coveringToday.some(covered => String(covered.id) === String(horse.id))
    return groom.total < groom.limit || alreadyCoveringHorse
  })
  const label = primaryGroom ? 'Đổi Groom' : 'Giao Groom'
  if (!candidates.length) return <small>Chưa có Groom còn chỗ.</small>
  return <Action label={label} title={label + ' cho ' + horse.name} confirm="Giao ngựa"
    submit={fields => saveOperation(token, 'horses/' + horse.id + '/groom', 'PUT', { groomId: Number(fields.get('groomId')) })}
    onSaved={onSaved}>
    <Select name="groomId" label="Groom chính" options={candidates.map(groom => [groom.groomId, candidateLabel(groom)])} />
    <p>Việc chăm sóc chưa làm được cập nhật theo phân công mới.</p>
  </Action>
}

export default function GroomAssignments({ token, notify, horseId }) {
  const [showOverLimitOnly, setShowOverLimitOnly] = useState(false)
  const workload = useResource(token, 'grooms/workload')
  const horses = useHorses(token, !showOverLimitOnly)
  const grooms = workload.data ?? []
  const primaryByHorse = new Map(grooms.flatMap(groom =>
    groom.primaryHorses.map(horse => [String(horse.id), groom])))
  const selectedGroom = primaryByHorse.get(horseId)
  const unassignedHorses = workload.data ? (horses.data ?? []).filter(horse =>
    horse.stallId != null && !primaryByHorse.has(String(horse.id)) && (!horseId || String(horse.id) === horseId)) : []
  const visibleGrooms = grooms.filter(groom => horseId ? groom === selectedGroom : !showOverLimitOnly || groom.overLimit)

  function onAssignmentSaved(result) {
    workload.reload()
    notify(result.horseName + ' đã giao cho ' + result.groomName +
      (result.movedTasks ? ', chuyển ' + result.movedTasks + ' việc chưa làm' : '') + '.')
  }

  return <>
    <div className="op-tools">
      {horseId ? <a className="op-link" href="/manager/groom-leaves?tab=workload">Xem phân công tất cả ngựa</a>
        : <label className="op-check"><input type="checkbox" checked={showOverLimitOnly} onChange={event => setShowOverLimitOnly(event.target.checked)} />
          Chỉ Groom vượt 2 ngựa (cần phân lại)</label>}
    </div>
    {!showOverLimitOnly && <Notice query={horses} />}
    {unassignedHorses.length > 0 && <section>
      <h2>{horseId ? 'Ngựa chưa có Groom chính' : 'Ngựa chưa có Groom chính (' + unassignedHorses.length + ')'}</h2>
      <div className="op-list">{unassignedHorses.map(horse => <article key={horse.id}>
        <div><h3>{horse.name}</h3><small>{horse.code}{horse.stallCode && ' · ô ' + horse.stallCode}</small></div>
        <PrimaryGroomAction token={token} horse={horse} grooms={grooms} onSaved={onAssignmentSaved} />
      </article>)}</div>
    </section>}
    {horseId && workload.data && horses.data && !selectedGroom && !unassignedHorses.length &&
      <p className="op-muted">Ngựa đã chọn hiện không có trong danh sách ngựa đang ở trung tâm.</p>}
    <Records query={workload} rows={visibleGrooms}
      empty={horseId ? '' : showOverLimitOnly ? 'Không có Groom nào vượt giới hạn.' : 'Chưa có Groom.'}>{groom => <article key={groom.groomId}>
      <div><h3>{groom.groomName}{!groom.active && ' · đã khóa'}{groom.onLeave && ' · đang nghỉ'}</h3>
        <small>{groom.total}/{groom.limit} ngựa{groom.overLimit && ' · vượt giới hạn, cần phân lại'}</small>
        {groom.coveringToday.length > 0 && <p>Đang trực thay: {groom.coveringToday.map(horse => horse.name).join(', ')}</p>}
        {groom.primaryHorses.length === 0 && <p className="op-muted">Chưa phụ trách ngựa nào.</p>}</div>
      <div className="op-list">{groom.primaryHorses.filter(horse => !horseId || String(horse.id) === horseId).map(horse => <div key={horse.id} className="op-tools">
        <span>{horse.name} · {horse.code}{horse.stallCode && ' · ô ' + horse.stallCode}</span>
        <PrimaryGroomAction token={token} horse={horse} primaryGroom={groom} grooms={grooms} onSaved={onAssignmentSaved} />
      </div>)}</div>
    </article>}</Records>
  </>
}
