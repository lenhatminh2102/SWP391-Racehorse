import { useCallback, useEffect, useRef, useState } from 'react'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import { getHorse } from '../../../client-api/horseService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import HorsePortrait from '../../pages/horse-owner/HorsePortrait.jsx'
import { saveOperation } from '../../../client-api/operationsService.js'
import { announcePackageCatalogUpdate, hasPackagePrices } from '../../../client-api/packageCatalogUpdates.js'
import useServicePackageCatalog from '../../hooks/useServicePackageCatalog.js'
import {
  catalogPackages, changePackageRequest, chargeMonthPath, dueNotice, feeState, feeSummary, firstMonthCheckout, firstMonthSummary, packageCode,
  paymentReturn, settingsRequest,
} from '../../../client-api/packageFields.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { Action, Field, Notice, Records, Select, Tabs } from './Controls.jsx'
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

function Balance({ fees, showNewHorses }) {
  const sum = feeSummary(fees)
  const first = firstMonthSummary(fees)
  return <div className="op-tools">
    {showNewHorses && <div className="op-balance"><span>Thu từ ngựa mới mua gói ({first.paidCount}/{first.count} ngựa đã trả)</span><strong>{money.format(first.paid)}</strong></div>}
    <div className="op-balance"><span>Đã thanh toán ({sum.paidCount})</span><strong>{money.format(sum.paid)}</strong></div>
    <div className="op-balance"><span>Chưa thanh toán ({sum.unpaidCount})</span><strong>{money.format(sum.unpaid)}</strong></div>
  </div>
}

function FeeStatus({ fee }) {
  const state = feeState(fee)
  return <small>{dateLabel(fee.costDate)} · {stateLabels[state]}
    {fee.paid && fee.paidAt && ' lúc ' + dateLabel(fee.paidAt)}{fee.paid && fee.reference && ' · Mã GD ' + fee.reference}</small>
}

function usePackageCatalog(token) {
  const catalog = useServicePackageCatalog(token)
  if (catalog.loading || catalog.error) return catalog
  return hasPackagePrices(catalog.data) ? catalog : { ...catalog, error: new Error('Bảng giá gói dịch vụ chưa đầy đủ. Vui lòng tải lại.') }
}

function AdmissionPaymentCard({ item, packages, token, notify, onChanged, upgrade }) {
  const profile = useApiQuery(getHorse, token, { id: item.horseId })
  const [code, setCode] = useState(upgrade ? 'ADVANCED' : packageCode(item.servicePackage))
  const card = useRef(null)
  useEffect(() => {
    if (!upgrade) return
    card.current?.scrollIntoView({ block: 'center' })
    card.current?.querySelector('select')?.focus({ preventScroll: true })
  }, [upgrade])

  const notice = dueNotice(item)
  const plan = packages[code]
  const { amount, checkoutUrl } = firstMonthCheckout(item, code, plan.price)
  const pending = item.payment?.status === 'PENDING'
  const switching = Boolean(item.feeId && code !== item.servicePackage)

  return <article className="op-admission-card" ref={card}>
    <div className="op-admission-horse">
      <HorsePortrait photo={profile.data?.photoUrl} name={item.horseName} className="op-admission-photo" />
      <div className="op-admission-identity">
        <h3><a href={`/owner/horses?horseId=${item.horseId}`}>{item.horseName}</a></h3>
        <small>{item.horseCode}{profile.data?.stallCode && ` · Ô ${profile.data.stallCode}`}</small>
        {item.admittedAt && <small>Ngày vào CLB {dateLabel(item.admittedAt)}</small>}
        {item.feeId && <div className="op-admission-current">Gói đã chọn <ServicePackageBadge code={item.servicePackage} /></div>}
        <small>Hạn thanh toán {dateLabel(item.dueDate)}{notice.text && <> · <strong data-tone={notice.tone}>{notice.text}</strong></>}</small>
      </div>
    </div>
    <div className="op-admission-checkout">
      <label>Gói thanh toán
        <select value={code} onChange={event => setCode(event.target.value)}>
          {Object.entries(packages).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
        </select>
      </label>
      <div className="op-admission-total">
        <span>Phí tháng đầu <ServicePackageBadge code={code} /></span>
        <strong>{money.format(amount)}</strong>
      </div>
      {switching && <small>Gói mới được ghi nhận khi bạn xác nhận thanh toán.</small>}
      <div className="op-admission-actions">
        {checkoutUrl
          ? <button type="button" className="op-primary" onClick={() => window.location.assign(checkoutUrl)}>Tiếp tục thanh toán</button>
          : <Action primary label="Thanh toán QR" title={plan.label + ' · ' + item.horseName} confirm="Mở trang PayOS"
              disabled={Number(item.daysLeft) < 0}
              submit={async () => {
                const order = await saveOperation(token, 'packages/due/' + item.horseId, 'POST', { servicePackage: code })
                if (!order?.checkoutUrl) throw new Error('Chưa nhận được liên kết thanh toán. Vui lòng thử lại.')
                return order
              }}
              onSaved={order => window.location.assign(order.checkoutUrl)}>
              <p>Phí tháng đầu: <strong>{money.format(amount)}</strong>. Hạn thanh toán {dateLabel(item.dueDate)}.</p>
              <p>{switching && pending ? 'Đổi gói sẽ thay lệnh QR đang chờ bằng lệnh mới. ' : ''}Bạn sẽ được chuyển sang PayOS để thanh toán.</p>
            </Action>}
        {pending && item.payment.orderCode && <SyncButton token={token} orderCode={item.payment.orderCode} onDone={order => {
          onChanged()
          notify(order.status === 'PAID' ? 'Đã thanh toán phí tháng đầu cho ' + item.horseName + '.' : 'PayOS chưa ghi nhận thanh toán cho mã này.')
        }} />}
      </div>
    </div>
  </article>
}

function AdmissionDue({ token, notify, due, onChanged }) {
  const catalog = usePackageCatalog(token)
  const upgradeHorse = new URLSearchParams(window.location.search).get('upgradeHorse')
  if (due.loading || due.error) return <Notice query={due} />
  if (!due.data?.length) return null
  if (catalog.loading || catalog.error) return <Notice query={catalog} />
  const packages = catalogPackages(catalog.data)
  return <section className="op-due" aria-label="Ngựa chờ chọn gói">
    <h2>Thanh toán phí tháng đầu</h2>
    <p className="op-muted">Chọn gói cho từng ngựa và thanh toán trước hạn để giữ chỗ trong CLB.</p>
    <div className="op-admission-cards">{due.data.map(item =>
      <AdmissionPaymentCard key={`${item.horseId}:${item.servicePackage}`} item={item} packages={packages} token={token}
        notify={notify} onChanged={onChanged} upgrade={String(item.horseId) === upgradeHorse && item.servicePackage === 'BASIC'} />
    )}</div>
  </section>
}

function OwnerFees({ token, notify }) {
  const fees = useResource(token, 'package-payments/my')
  const due = useResource(token, 'packages/due')
  const { reload: reloadFees } = fees
  const { reload: reloadDue } = due
  const refresh = useCallback(() => {
    reloadFees()
    reloadDue()
  }, [reloadFees, reloadDue])
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) return
    handled.current = true
    const back = paymentReturn(window.location.search)
    if (!back) return
    window.history.replaceState(null, '', window.location.pathname)
    if (!back.orderCode) {
      notify(back.result === 'cancel' ? 'Bạn đã hủy thanh toán.' : 'Thiếu mã giao dịch. Vui lòng kiểm tra lại khoản phí.')
      return
    }
    syncOrder(token, back.orderCode)
      .then(order => notify(order.status === 'PAID'
        ? 'Thanh toán thành công. Trung tâm đã nhận ' + money.format(order.amount) + '.'
        : order.status === 'CANCELLED' || order.status === 'CANCELED' ? 'Bạn đã hủy thanh toán. Khoản phí vẫn chưa được trả.'
        : 'PayOS chưa xác nhận giao dịch. Bấm "Kiểm tra lại" sau ít phút.'))
      .catch(err => notify(err.message))
      .finally(refresh)
  }, [token, notify, refresh])

  function refreshed(order) {
    refresh()
    notify(order.status === 'PAID' ? 'Khoản phí đã được thanh toán.' : 'PayOS chưa ghi nhận thanh toán cho mã này.')
  }

  const unpaidFees = fees.data?.filter(fee => feeState(fee) !== 'PAID')
  return <>
    <AdmissionDue token={token} notify={notify} due={due} onChanged={refresh} />
    <h2>Khoản phí còn phải thanh toán</h2>
    <Records query={fees} rows={unpaidFees} empty="Bạn không có khoản phí gói nào cần thanh toán.">{fee => {
      const state = feeState(fee)
      return <article key={fee.costEntryId}>
        <div><h3>{fee.horseName} · {fee.description}</h3><FeeStatus fee={fee} /></div>
        <strong>{money.format(fee.amount)}</strong>
        <div className="op-tools">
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
        </div>
      </article>
    }}</Records>
  </>
}

function ManagerFees({ token, notify }) {
  const today = getOwnerToday()
  const [month, setMonth] = useState(() => today.slice(0, 7))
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
    {fees.data && <Balance fees={fees.data} showNewHorses />}
    <Records query={fees} empty="Tháng này chưa ghi phí gói.">{fee => <article key={fee.costEntryId}>
      <div><h3>{fee.horseName} · {fee.ownerName || 'Chưa có chủ'}</h3><FeeStatus fee={fee} /><p>{fee.description}</p></div>
      <strong>{money.format(fee.amount)}</strong>
      {feeState(fee) === 'PENDING' && <div className="op-tools">
        <SyncButton token={token} orderCode={fee.pendingOrderCode} onDone={refreshed} />
      </div>}
    </article>}</Records>
  </>
}

function PackageSettings({ token, catalog, notify }) {
  const basic = catalog.data?.packages?.find(p => p.code === 'BASIC')
  const advanced = catalog.data?.packages?.find(p => p.code === 'ADVANCED')
  if (!basic || !advanced) return null
  return <div className="op-tools">
    <Action label="Sửa giá và quy định gói" title="Giá và quy định gói dịch vụ" confirm="Lưu"
      submit={fields => saveOperation(token, 'packages/settings', 'PUT', settingsRequest(fields))}
      onSaved={() => { announcePackageCatalogUpdate(); catalog.reload(); notify('Đã lưu giá và quy định gói.') }}>
      <Field label="Giá Gói cơ bản (đ/tháng)" name="basicMonthlyFee" type="number" min="2000" step="1000" defaultValue={basic.monthlyFee} />
      <Field label="Giá Gói nâng cao (đ/tháng)" name="advancedMonthlyFee" type="number" min="2000" step="1000" defaultValue={advanced.monthlyFee} />
      <Field label="Gói cơ bản: số buổi tập tối đa mỗi tuần" name="basicMaxSessionsPerWeek" type="number" min="1" max="14" defaultValue={basic.maxSessionsPerWeek} />
      <Field label="Gói cơ bản: số giải đua tối đa mỗi tháng" name="basicMaxRacesPerMonth" type="number" min="1" max="31" defaultValue={basic.maxRacesPerMonth} />
      <Field label="Gói cơ bản: số ngày giữa hai lần khám định kỳ" name="basicRoutineExamGapDays" type="number" min="7" max="90" defaultValue={basic.routineExamGapDays} />
      <Field label="Số ngày chủ ngựa được chọn gói và thanh toán sau khi được nhận" name="paymentDueDays" type="number" min="1" max="30" defaultValue={catalog.data.paymentDueDays} />
      <p>Giá mới áp dụng cho các khoản phí ghi từ bây giờ; khoản đã ghi giữ nguyên. Giá tối thiểu 2.000đ (giới hạn của PayOS).</p>
    </Action>
  </div>
}

function packageChangeError(error) {
  if (error.code !== 'PACKAGE_PLAN_CONFLICT') return error.message
  return <>
    <p>{error.message}</p>
    {Array.isArray(error.details) && <ul>{error.details.map(plan => <li key={plan.planId}>
      <strong>{plan.name || plan.templateName || `Giáo án #${plan.planId}`}</strong>
      {' · '}{dateLabel(plan.startDate)} – {dateLabel(plan.endDate)}
      {plan.reasons?.map(reason => <p key={reason}>{reason}</p>)}
    </li>)}</ul>}
  </>
}

function HorsePackages({ token, manager, notify }) {
  const horses = useApprovedHorses(token)
  const catalog = usePackageCatalog(token)
  if (catalog.loading || catalog.error) return <Notice query={catalog} />
  const servicePackages = catalogPackages(catalog.data)
  return <>
    {manager && <PackageSettings token={token} catalog={catalog} notify={notify} />}
    <div className="op-list">{Object.entries(servicePackages).map(([code, item]) => <article key={code}>
      <div><h3>{item.label}</h3><ul>{item.features.map(text => <li key={text}>{text}</li>)}</ul></div>
      <strong>{money.format(item.price)} / tháng</strong>
    </article>)}</div>
    {catalog.data?.paymentDueDays && <p className="op-muted">Ngựa mới được nhận: chủ ngựa chọn gói và thanh toán tháng đầu trong {catalog.data.paymentDueDays} ngày, quá hạn ngựa bị hủy khỏi CLB.</p>}
    <h2>{manager ? 'Gói của từng ngựa' : 'Gói của ngựa tôi'}</h2>
    {!manager && <p className="op-muted">Muốn đổi gói, vui lòng liên hệ quản lý câu lạc bộ.</p>}
    <Records query={horses} empty="Chưa có ngựa nào.">{horse => {
      const current = horse.servicePackage ?? ''
      return <article key={horse.id}>
        <div><h3>{horse.name} · {horse.code}</h3>
          <small>{horse.lifeStatus === 'ACTIVE' ? 'Đang ở trung tâm' : 'Không còn ở trung tâm'}{horse.ownerName && ' · ' + horse.ownerName}</small></div>
        <ServicePackageBadge full code={horse.servicePackage} fallback="Chưa rõ gói" />
        {manager && horse.lifeStatus === 'ACTIVE' && <div className="op-tools">
          <Action label="Đổi gói" title={'Đổi gói · ' + horse.name} confirm="Lưu"
            renderError={packageChangeError}
            submit={fields => saveOperation(token, 'horses/' + horse.id + '/service-package', 'PUT', changePackageRequest(fields, current))}
            onSaved={result => {
              horses.reload()
              notify(['Đã đổi ' + horse.name + ' sang ' + (result?.label || 'gói mới') + '.', ...(result?.warnings ?? [])].join(' '))
            }}>
            <Select name="servicePackage" label="Gói mới" defaultValue={current}
              options={Object.entries(servicePackages).map(([code, item]) => [code, item.label + ' · ' + money.format(item.price) + '/tháng'])} />
            <p>{servicePackages.BASIC.label}: {servicePackages.BASIC.features.slice(-4).join('; ')}. Phí tháng tính theo gói ở thời điểm ghi phí.</p>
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
