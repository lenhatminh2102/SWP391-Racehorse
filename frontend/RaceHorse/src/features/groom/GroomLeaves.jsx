import { useState } from 'react'
import { saveOperation } from '../../../client-api/operationsService.js'
import {
  approveRequest, canTakeMore, candidateLabel, coverageModes, coverageRequest, leaveRequest, leaveStatuses,
  periodLabel, returnRequest,
} from '../../../client-api/groomLeaveFields.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { Action, Field, Notice, Records, Select, Tabs, Text } from '../operations/Controls.jsx'
import { linkedId, useResource } from '../operations/resources.js'
import GroomAssignments from './GroomAssignments.jsx'

function Coverages({ items }) {
  if (!items?.length) return null
  return <ul>{items.map(c => <li key={c.id}>
    {c.horseName} ({c.horseCode}{c.stallCode && ' · ô ' + c.stallCode}): <b>{c.substituteName}</b> trực thay
    {' · '}{periodLabel(c.startDate, c.endDate)}
  </li>)}</ul>
}

function LeaveSummary({ leave, mine }) {
  return <div>
    <h3>{mine ? periodLabel(leave.startDate, leave.endDate) : leave.groomName + ' · ' + periodLabel(leave.startDate, leave.endDate)}</h3>
    <small>{leaveStatuses[leave.status] || leave.statusLabel}{leave.modeLabel && ' · ' + leave.modeLabel}
      {leave.reviewedByName && ' · ' + leave.reviewedByName}</small>
    <p>Lý do: {leave.reason}</p>
    {leave.reviewNote && <p>{leave.status === 'REJECTED' ? 'Lý do từ chối' : 'Ghi chú'}: {leave.reviewNote}</p>}
    <Coverages items={leave.coverages} />
  </div>
}

function ReturnAction({ token, leave, label, onSaved }) {
  const today = getOwnerToday()
  return <Action label={label} title={label + ' · ' + leave.groomName} confirm="Xác nhận"
    submit={fields => saveOperation(token, 'groom-leaves/' + leave.id + '/return', 'POST', returnRequest(fields))}
    onSaved={onSaved}>
    <Field type="date" name="returnDate" label="Làm lại từ ngày" min={today} defaultValue={today} />
    <p>Từ ngày quay lại, việc chưa làm được giao về cho Groom chính.</p>
  </Action>
}

// ---------- Groom ----------

function GroomOwnLeaves({ token, notify }) {
  const leaves = useResource(token, 'groom-leaves/my')
  const today = getOwnerToday()
  return <>
    <div className="op-tools">
      <Action primary label="Báo nghỉ" title="Báo nghỉ" confirm="Gửi quản lý"
        submit={fields => saveOperation(token, 'groom-leaves', 'POST', leaveRequest(fields))}
        onSaved={() => {
          leaves.reload()
          notify('Đã gửi yêu cầu nghỉ. Quản lý sẽ bố trí người trực thay.')
        }}>
        <Field type="date" name="startDate" label="Nghỉ từ ngày" min={today} defaultValue={today} />
        <Field type="date" name="endDate" label="Đến ngày (để trống nếu chưa biết)" min={today} required={false} />
        <Text label="Lý do" name="reason" required />
      </Action>
    </div>
    <Records query={leaves} empty="Bạn chưa có yêu cầu nghỉ nào.">{leave => <article key={leave.id}>
      <LeaveSummary leave={leave} mine />
      <div className="op-tools">
        {leave.status === 'PENDING' && <Action label="Hủy yêu cầu" title="Hủy yêu cầu nghỉ" confirm="Hủy yêu cầu" danger
          submit={() => saveOperation(token, 'groom-leaves/' + leave.id + '/cancel', 'POST')}
          onSaved={() => {
            leaves.reload()
            notify('Đã hủy yêu cầu nghỉ.')
          }}><p>Yêu cầu {periodLabel(leave.startDate, leave.endDate).toLowerCase()} sẽ bị hủy.</p></Action>}
        {leave.status === 'APPROVED' && <ReturnAction token={token} leave={leave} label="Tôi đã quay lại"
          onSaved={() => {
            leaves.reload()
            notify('Đã ghi nhận ngày bạn quay lại làm việc.')
          }} />}
      </div>
    </article>}</Records>
  </>
}

function GroomCovering({ token }) {
  const covering = useResource(token, 'groom-coverages/my')
  return <Records query={covering} empty="Bạn không trực thay ngựa nào.">{c => <article key={c.id}>
    <div><h3>{c.horseName} · {c.horseCode}{c.stallCode && ' · ô ' + c.stallCode}</h3>
      <small>{periodLabel(c.startDate, c.endDate)} · thay {c.primaryGroomName || 'Groom chính'}</small>
      <p>Lý do: {c.reason}</p></div>
  </article>}</Records>
}

// ---------- Manager ----------

function ApproveForm({ token, leaveId }) {
  const detail = useResource(token, 'groom-leaves/' + leaveId)
  const today = getOwnerToday()
  const data = detail.data
  if (!data) return <Notice query={detail} />
  const candidates = data.candidates ?? []
  const startsLater = data.startDate > today
  const available = candidates.filter(g => g.active && (startsLater || canTakeMore(g)))
  return <>
    <Select name="mode" label="Thời hạn trực thay" defaultValue={data.endDate ? 'UNTIL_DATE' : 'UNTIL_RETURN'}
      options={Object.entries(coverageModes)} />
    <Field type="date" name="endDate" label="Đến ngày (khi chọn đến một ngày cụ thể)"
      min={startsLater ? data.startDate : today} required={false}
      defaultValue={data.endDate >= today ? data.endDate : ''} />
    {!data.horses?.length && <p className="op-muted">{data.groomName} không phụ trách ngựa nào, chỉ cần duyệt.</p>}
    {data.horses?.map(horse => <Select key={horse.id} name={'sub-' + horse.id}
      label={'Trực thay ' + horse.name + ' (' + horse.code + (horse.stallCode ? ' · ô ' + horse.stallCode : '') + ')'}
      options={available.map(g => [g.groomId, candidateLabel(g)])}
      placeholder={available.length ? 'Chọn Groom…' : 'Không còn Groom nhận thêm được'} />)}
    <Text label="Ghi chú (không bắt buộc)" required={false} />
    <p>Số ngựa trong danh sách là của hôm nay. Khi duyệt, hệ thống kiểm tra giới hạn 2 ngựa và lịch nghỉ trong thời gian trực thay.</p>
  </>
}

function ManagerLeaves({ token, notify }) {
  const [status, setStatus] = useState('PENDING')
  const leaves = useResource(token, 'groom-leaves' + (status ? '?status=' + status : ''))
  return <>
    <div className="op-tools">
      <Select label="Trạng thái" value={status} onChange={e => setStatus(e.target.value)} required={false}
        placeholder="Tất cả" options={Object.entries(leaveStatuses)} />
    </div>
    <Records query={leaves} empty="Không có yêu cầu nghỉ.">{leave => <article key={leave.id}>
      <LeaveSummary leave={leave} />
      <div className="op-tools">
        {leave.status === 'PENDING' && <>
          <Action primary label="Duyệt và chọn người thay" title={'Duyệt nghỉ · ' + leave.groomName} confirm="Duyệt"
            submit={async fields => {
              const detail = await saveOperation(token, 'groom-leaves/' + leave.id, 'GET')
              return saveOperation(token, 'groom-leaves/' + leave.id + '/approve', 'POST',
                approveRequest(fields, detail.horses ?? []))
            }}
            onSaved={() => {
              leaves.reload()
              notify('Đã duyệt nghỉ cho ' + leave.groomName + ' và bố trí người trực thay.')
            }}>
            <ApproveForm token={token} leaveId={leave.id} />
          </Action>
          <Action label="Từ chối" title={'Từ chối nghỉ · ' + leave.groomName} confirm="Từ chối" danger
            submit={fields => saveOperation(token, 'groom-leaves/' + leave.id + '/reject', 'POST',
              { reason: String(fields.get('reason') ?? '').trim() })}
            onSaved={() => {
              leaves.reload()
              notify('Đã từ chối yêu cầu nghỉ.')
            }}><Text label="Lý do từ chối" name="reason" required /></Action>
        </>}
        {leave.status === 'APPROVED' && <ReturnAction token={token} leave={leave} label="Ghi nhận quay lại"
          onSaved={() => {
            leaves.reload()
            notify('Đã cập nhật ngày quay lại làm việc của ' + leave.groomName + '.')
          }} />}
      </div>
    </article>}</Records>
  </>
}

function ManagerCoverages({ token, notify }) {
  const coverages = useResource(token, 'groom-coverages')
  const workload = useResource(token, 'grooms/workload')
  const today = getOwnerToday()
  const grooms = workload.data ?? []
  const horses = grooms.flatMap(g => g.primaryHorses.map(h => ({ ...h, groomName: g.groomName })))
  return <>
    <div className="op-tools">
      <Action primary label="Bố trí trực thay" title="Bố trí trực thay từ hôm nay" confirm="Lưu"
        submit={fields => saveOperation(token, 'groom-coverages', 'POST', coverageRequest(fields))}
        onSaved={result => {
          coverages.reload()
          workload.reload()
          notify(result.substituteName + ' trực thay ' + result.horseName + '.')
        }}>
        <Select name="horseId" label="Ngựa" options={horses.map(h => [h.id, h.name + ' · ' + h.code + ' · ' + h.groomName])} />
        <Select name="substituteId" label="Groom trực thay"
          options={grooms.filter(canTakeMore).map(g => [g.groomId, candidateLabel(g)])} />
        <Select name="mode" label="Thời hạn" defaultValue="DAY" options={Object.entries(coverageModes)} />
        <Field type="date" name="endDate" label="Đến ngày (khi chọn đến một ngày cụ thể)" min={today} required={false} />
        <Text label="Lý do" name="reason" required />
      </Action>
    </div>
    <Records query={coverages} empty="Hiện không có ai trực thay.">{c => <article key={c.id}>
      <div><h3>{c.horseName} · {c.horseCode}{c.stallCode && ' · ô ' + c.stallCode}</h3>
        <small>{c.substituteName} thay {c.primaryGroomName || 'Groom chính'} · {periodLabel(c.startDate, c.endDate)}
          {c.leaveId ? ' · theo yêu cầu nghỉ' : ''}</small>
        <p>Lý do: {c.reason} · Duyệt: {c.approvedByName}</p></div>
      <div className="op-tools">
        <Action label="Kết thúc trực thay" title={'Kết thúc trực thay · ' + c.horseName} confirm="Kết thúc"
          submit={fields => saveOperation(token, 'groom-coverages/' + c.id + '/end', 'POST', returnRequest(fields))}
          onSaved={() => {
            coverages.reload()
            workload.reload()
            notify('Đã kết thúc trực thay ' + c.horseName + '.')
          }}>
          <Field type="date" name="returnDate" label="Groom chính làm lại từ ngày" min={today} defaultValue={today} />
        </Action>
      </div>
    </article>}</Records>
  </>
}

export default function GroomLeaves({ token, user, notify }) {
  const manager = user.role === 'CLUB_MANAGER'
  const horseId = manager ? linkedId('horseId') : null
  const [tab, setTab] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('tab')
    if (manager) return horseId || requested === 'workload' ? 'workload' : 'leaves'
    return requested === 'covering' ? 'covering' : 'mine'
  })
  if (!manager) {
    return <>
      <Tabs items={{ mine: 'Yêu cầu nghỉ của tôi', covering: 'Ngựa tôi trực thay' }} value={tab} onChange={setTab} />
      {tab === 'covering' ? <GroomCovering token={token} /> : <GroomOwnLeaves token={token} notify={notify} />}
    </>
  }
  return <>
    <Tabs items={{ leaves: 'Yêu cầu nghỉ', coverages: 'Đang trực thay', workload: 'Phân Groom theo ngựa' }}
      value={tab} onChange={setTab} />
    {tab === 'leaves' && <ManagerLeaves token={token} notify={notify} />}
    {tab === 'coverages' && <ManagerCoverages token={token} notify={notify} />}
    {tab === 'workload' && <GroomAssignments token={token} notify={notify} horseId={horseId} />}
  </>
}
