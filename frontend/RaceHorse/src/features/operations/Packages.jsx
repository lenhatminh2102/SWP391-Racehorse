import { useEffect, useRef, useState } from 'react'
import { saveOperation } from '../../../api/operationsService.js'
import {
  changePackageRequest, chargeMonthPath, feeState, feeSummary, packageCode, paymentReturn, previousMonth, servicePackages,
} from '../../../api/packageFields.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { Action, Field, Records, Select, Tabs } from './Controls.jsx'
import { dateLabel, money, useApprovedHorses, useResource } from './resources.js'

const stateLabels = { PAID: 'Đã thanh toán', PENDING: 'Đang chờ thanh toán', UNPAID: 'Chưa thanh toán' }

function syncOrder(token, orderCode) {
  return saveOperation(token, 'package-payments/' + orderCode + '/sync', 'POST')
}

function SyncButton({ token, orderCode, onDone }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function run() {
    setPending(true)
    setError('')
    try {
      onDone(await syncOrder(token, orderCode))
    } catch (err) {
      setError(err.message)
    } finally {
      setPending(false)
    }
  }
  return <>
    <button type="button" disabled={pending} onClick={run}>{pending ? 'Đang kiểm tra…' : 'Kiểm tra lại'}</button>
    {error && <p role="alert">{error}</p>}
  </>
}

function Balance({ fees }) {
  const sum = feeSummary(fees)
  return <div className="op-tools">
    <div className="op-balance"><span>Đã thanh toán ({sum.paidCount})</span><strong>{money.format(sum.paid)}</strong></div>
    <div className="op-balance"><span>Chưa thanh toán ({sum.unpaidCount})</span><strong>{money.format(sum.unpaid)}</strong></div>
  </div>
}

function FeeStatus({ fee }) {
  const state = feeState(fee)
  return <small>{dateLabel(fee.costDate)} · {stateLabels[state]}
    {fee.paid && fee.paidAt && ' lúc ' + dateLabel(fee.paidAt)}{fee.paid && fee.reference && ' · Mã GD ' + fee.reference}</small>
}

function OwnerFees({ token, notify }) {
  const fees = useResource(token, 'package-payments/my')
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) return
    handled.current = true
    const back = paymentReturn(window.location.search)
    if (!back) return
    window.history.replaceState(null, '', window.location.pathname)
    if (back.result === 'cancel') {
      notify('Bạn đã hủy thanh toán. Khoản phí vẫn chưa được trả.')
      if (back.orderCode) syncOrder(token, back.orderCode).catch(() => {}).finally(fees.reload)
      return
    }
    if (!back.orderCode) return
    syncOrder(token, back.orderCode)
      .then(order => notify(order.status === 'PAID'
        ? 'Thanh toán thành công. Trung tâm đã nhận ' + money.format(order.amount) + '.'
        : 'PayOS chưa xác nhận giao dịch. Bấm "Kiểm tra lại" sau ít phút.'))
      .catch(err => notify(err.message))
      .finally(fees.reload)
  }, [token, notify, fees.reload])

  function refreshed(order) {
    fees.reload()
    notify(order.status === 'PAID' ? 'Khoản phí đã được thanh toán.' : 'PayOS chưa ghi nhận thanh toán cho mã này.')
  }

  return <>
    <p className="op-muted">Phí gói được tính theo số ngày ngựa ở trung tâm và ghi vào ngày 1 tháng sau.
      Bấm “Thanh toán QR” để mở trang PayOS và quét mã bằng ứng dụng ngân hàng.</p>
    {fees.data && <Balance fees={fees.data} />}
    <Records query={fees} empty="Chưa có khoản phí gói nào.">{fee => {
      const state = feeState(fee)
      return <article key={fee.costEntryId}>
        <div><h3>{fee.horseName} · {fee.description}</h3><FeeStatus fee={fee} /></div>
        <strong>{money.format(fee.amount)}</strong>
        {state !== 'PAID' && <div className="op-tools">
          {state === 'PENDING' && <>
            <button type="button" className="op-primary" onClick={() => window.location.assign(fee.pendingCheckoutUrl)}>Tiếp tục thanh toán</button>
            <SyncButton token={token} orderCode={fee.pendingOrderCode} onDone={refreshed} />
          </>}
          {state === 'UNPAID' && <Action primary label="Thanh toán QR" title={'Thanh toán phí gói · ' + fee.horseName}
            confirm="Mở trang PayOS" onSaved={order => window.location.assign(order.checkoutUrl)}
            submit={() => saveOperation(token, 'package-payments/fees/' + fee.costEntryId, 'POST')}>
            <p>{fee.description}: <strong>{money.format(fee.amount)}</strong>.</p>
            <p>Bạn sẽ được chuyển sang trang PayOS để quét mã QR. Mã có hiệu lực 30 phút.</p>
          </Action>}
        </div>}
      </article>
    }}</Records>
  </>
}

function ManagerFees({ token, notify }) {
  const today = getOwnerToday()
  const [month, setMonth] = useState(() => previousMonth(today))
  const valid = /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && month <= today.slice(0, 7)
  const fees = useResource(token, valid && 'package-payments?month=' + month)
  function refreshed(order) {
    fees.reload()
    notify(order.status === 'PAID' ? 'Khoản phí đã được thanh toán.' : 'PayOS chưa ghi nhận thanh toán cho mã này.')
  }
  return <>
    <div className="op-tools">
      <Field label="Tháng" type="month" value={month} max={today.slice(0, 7)} onChange={e => setMonth(e.target.value)} />
      <Action label={'Ghi phí gói tháng ' + month} title={'Ghi phí gói tháng ' + month} confirm="Ghi phí"
        submit={() => saveOperation(token, chargeMonthPath(month, today), 'POST')}
        onSaved={result => {
          fees.reload()
          notify(result.horses ? 'Đã ghi phí cho ' + result.horses + ' ngựa, tổng ' + money.format(result.total) + '.'
            : 'Không có khoản phí mới: các ngựa đã được ghi phí tháng này.')
        }}>
        <p>Ghi phí gói cho mọi ngựa ở trung tâm trong tháng {month}, tính theo số ngày ngựa ở trung tâm.
          Hệ thống tự chạy lúc 05:45 ngày 1 hằng tháng; ghi lại không bị trùng.</p>
        {month === today.slice(0, 7) && <p>Tháng hiện tại sẽ được tính tới hết tháng.</p>}
      </Action>
    </div>
    {!valid && <p role="alert">Chọn một tháng từ tháng hiện tại trở về trước.</p>}
    {fees.data && <Balance fees={fees.data} />}
    <Records query={fees} empty="Tháng này chưa ghi phí gói.">{fee => <article key={fee.costEntryId}>
      <div><h3>{fee.horseName} · {fee.ownerName || 'Chưa có chủ'}</h3><FeeStatus fee={fee} /><p>{fee.description}</p></div>
      <strong>{money.format(fee.amount)}</strong>
      {feeState(fee) === 'PENDING' && <div className="op-tools">
        <SyncButton token={token} orderCode={fee.pendingOrderCode} onDone={refreshed} />
      </div>}
    </article>}</Records>
  </>
}

function HorsePackages({ token, manager, notify }) {
  const horses = useApprovedHorses(token)
  return <>
    <div className="op-list">{Object.entries(servicePackages).map(([code, item]) => <article key={code}>
      <div><h3>{item.label}</h3><p>{item.summary}</p></div>
      <strong>{money.format(item.price)} / tháng</strong>
    </article>)}</div>
    <h2>{manager ? 'Gói của từng ngựa' : 'Gói của ngựa tôi'}</h2>
    {!manager && <p className="op-muted">Muốn đổi gói, vui lòng liên hệ quản lý câu lạc bộ.</p>}
    <Records query={horses} empty="Chưa có ngựa nào.">{horse => {
      const current = packageCode(horse.servicePackage)
      return <article key={horse.id}>
        <div><h3>{horse.name} · {horse.code}</h3>
          <small>{horse.lifeStatus === 'ACTIVE' ? 'Đang ở trung tâm' : 'Không còn ở trung tâm'}{horse.ownerName && ' · ' + horse.ownerName}</small></div>
        <strong>{horse.servicePackageLabel || servicePackages[current].label}</strong>
        {manager && horse.lifeStatus === 'ACTIVE' && <div className="op-tools">
          <Action label="Đổi gói" title={'Đổi gói · ' + horse.name} confirm="Lưu"
            submit={fields => saveOperation(token, 'horses/' + horse.id + '/service-package', 'PUT', changePackageRequest(fields, current))}
            onSaved={result => {
              horses.reload()
              notify('Đã đổi ' + horse.name + ' sang ' + (result?.label || 'gói mới') + '.')
            }}>
            <Select name="servicePackage" label="Gói mới" defaultValue={current}
              options={Object.entries(servicePackages).map(([code, item]) => [code, item.label + ' · ' + money.format(item.price) + '/tháng'])} />
            <p>Gói cơ bản: tối đa 3 buổi tập mỗi tuần và không đăng ký đua. Phí tháng tính theo gói ở thời điểm ghi phí.</p>
          </Action>
        </div>}
      </article>
    }}</Records>
  </>
}

export default function PackageFees({ token, user, notify }) {
  const manager = user.role === 'CLUB_MANAGER'
  const [tab, setTab] = useState('fees')
  return <>
    <Tabs items={{ fees: manager ? 'Phí gói theo tháng' : 'Phí gói của tôi', packages: 'Gói dịch vụ' }} value={tab} onChange={setTab} />
    {tab === 'packages' ? <HorsePackages token={token} manager={manager} notify={notify} />
      : manager ? <ManagerFees token={token} notify={notify} /> : <OwnerFees token={token} notify={notify} />}
  </>
}
