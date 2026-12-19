import { useState } from 'react'
import { allocationPath, sharedUseRequest, stockCountRequest } from '../../../api/operationFields.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { saveOperation } from '../../../api/operationsService.js'
import { Action, DataTable, Field, Filters, Notice, Pager, Select, Tabs, Text } from './Controls.jsx'
import { linkedId, dateLabel, money, useResource } from './resources.js'
import { stockView } from './workflowRules.js'

const categories = [['FEED','Thức ăn'],['MEDICINE','Thuốc'],['TOOL','Dụng cụ']]
const movements = { STOCK_IN: 'Nhập kho', FEEDING: 'Cho ăn', PRESCRIPTION: 'Kê đơn', ADJUSTMENT: 'Điều chỉnh', LOSS: 'Hao hụt', SHARED_USE: 'Dùng chung theo khu' }

function CatalogAction({ item, token, saved }) {
  function save(fields) {
    const body = Object.fromEntries(fields)
    body.active = fields.has('active')
    body.unitPrice = Number(body.unitPrice)
    body.minLevel = Number(body.minLevel)
    return saveOperation(token, item ? 'supplies/' + item.id : 'supplies', item ? 'PUT' : 'POST', body)
  }
  return <Action label={item ? 'Chỉnh sửa' : 'Thêm vật tư'} primary={!item} submit={save} onSaved={saved}>
    <Field label="Mã vật tư" name="code" maxLength={20} defaultValue={item?.code} />
    <Field label="Tên vật tư" name="name" maxLength={150} defaultValue={item?.name} />
    <Select label="Nhóm" name="category" options={categories} defaultValue={item?.category} />
    <Field label="Đơn vị" name="unit" defaultValue={item?.unit} maxLength={20} />
    <Field label="Đơn giá (đ)" name="unitPrice" type="number" min="0" step="any" defaultValue={item?.unitPrice} />
    <Field label="Tồn tối thiểu" name="minLevel" type="number" min="0" step="any" defaultValue={item?.minLevel ?? 0} />
    <label className="op-check"><input type="checkbox" name="active" defaultChecked={item?.active ?? true} />Đang sử dụng</label>
  </Action>
}

function StockAction({ token, supplies, areas, saved, kind, vet }) {
  const [label, path] = {
    receive: ['Nhập kho', 'supplies/purchases'], loss: ['Ghi hao hụt', 'supplies/losses'],
    request: ['Yêu cầu vật tư', 'supply-requests'],
  }[kind]
  function save(fields) {
    const supplyId = Number(fields.get('supplyId'))
    const areaId = Number(fields.get('areaId')) || null
    const quantity = Number(fields.get('quantity'))
    const reason = fields.get('reason')?.trim() || null
    const body = { supplyId, areaId, quantity }
    if (kind === 'receive') body.unitPrice = Number(fields.get('unitPrice'))
    if (kind === 'loss') body.reason = reason
    return saveOperation(token, path, 'POST', body)
  }
  const choices = supplies.filter(s => s.active && (kind !== 'request' || (s.category === 'MEDICINE') === vet))
  return <Action label={label} primary={kind !== 'loss'} submit={save} onSaved={saved}>
    <Select label="Vật tư" name="supplyId" options={choices.map(s => [s.id, s.name + ' (' + s.unit + ') · ' + s.code])} />
    {!vet && (areas.length ? <Select label="Khu" name="areaId" options={areas} />
      : <Field type="number" name="areaId" min="1" label="Mã khu phụ trách" />)}
    <Field label="Số lượng" name="quantity" type="number" step="any" min={0.001} />
    {kind === 'receive' && <Field label="Đơn giá mua (đ)" name="unitPrice" type="number" min="0" step="any" />}
    {kind === 'loss' && <Text name="reason" maxLength={200} required label="Lý do hao hụt" />}
  </Action>
}

function CountFields({ supplies, areas }) {
  const [lines, setLines] = useState([{ id: 'first' }])
  const choices = supplies.filter(s => s.active).map(s => [s.id, s.name + ' (' + s.unit + ') · ' + s.code])
  return <>
    <Select label="Khu" name="areaId" options={areas} />
    {lines.map(line => <div className="op-line op-wide" key={line.id}>
      <Select label="Vật tư" name="supplyId" options={choices} />
      <Field label="Số lượng kiểm đếm" name="quantity" type="number" step="any" min="0" />
      <Field label="Lý do nếu có chênh lệch" name="reason" maxLength={200} required={false} />
      <button type="button" disabled={lines.length === 1} onClick={() => setLines(lines.filter(l => l !== line))}>Bỏ</button>
    </div>)}
    <button type="button" onClick={() => setLines([...lines, { id: crypto.randomUUID() }])}>Thêm vật tư</button>
    <Text />
    <p className="op-wide">Xác nhận sẽ điều chỉnh tồn kho của các vật tư theo số lượng kiểm đếm.</p>
  </>
}

function SharedUse({ stock, token, onSaved }) {
  return <Action label="Ghi dùng chung" title={stock.supplyName + ' · ' + stock.areaName}
    confirm="Ghi dùng chung" onSaved={onSaved}
    submit={fields => saveOperation(token, 'supplies/shared-usage', 'POST', sharedUseRequest(stock, fields))}>
    <p>Kho còn {stock.quantity} {stock.unit}. Số lượng sử dụng sẽ được trừ tại {stock.areaName} và chia chi phí cho ngựa trong khu theo tháng.</p>
    <Field type="number" label={'Số lượng sử dụng (' + stock.unit + ')'} name="quantity" min="0.01" step="0.01" max={stock.quantity} />
    <Text label="Ghi chú (không bắt buộc)" maxLength={200} />
  </Action>
}

function AllocateSharedCost({ token, notify }) {
  const current = getOwnerToday().slice(0, 7)
  const previous = new Date(current + '-01T00:00:00Z')
  previous.setUTCMonth(previous.getUTCMonth() - 1)
  const [month, setMonth] = useState(() => previous.toISOString().slice(0, 7))
  return <Action label="Phân bổ chi phí chung" confirm="Xác nhận phân bổ"
    submit={fields => saveOperation(token, allocationPath(fields.get('month'), getOwnerToday()), 'POST')}
    onSaved={({ areas, entries }) => notify(entries
      ? 'Tháng ' + month + ' · Đã phân bổ ' + entries + ' khoản chi phí cho ngựa tại ' + areas + ' khu.'
      : 'Tháng ' + month + ' · Không có khoản mới cần phân bổ.')}>
    <Field type="month" name="month" label="Tháng sử dụng" value={month} max={current} onChange={e => setMonth(e.target.value)} />
    <p>Hệ thống chia đều chi phí dụng cụ theo từng khu vào ngày 1 tháng sau. Lần chạy này áp dụng cho tất cả khu chưa được phân bổ trong tháng đã chọn.</p>
    {month === current && <p className="op-warning">Tháng hiện tại chưa kết thúc. Nếu phân bổ ngay, hệ thống sẽ bỏ qua các khu đã phân bổ khi chạy lại, kể cả khi có thêm chi phí.</p>}
  </Action>
}

const requestStatuses = [['', 'Tất cả'], ['PENDING', 'Chờ duyệt'], ['APPROVED', 'Đã duyệt'], ['RECEIVED', 'Đã nhận hàng'], ['REJECTED', 'Bị từ chối']]
const named = (name, detail) => <><strong>{name}</strong>{detail && <small>{detail}</small>}</>
const signed = (quantity, unit) => <strong className={quantity < 0 ? 'op-out' : quantity > 0 ? 'op-in' : undefined}>{quantity > 0 && '+'}{quantity} {unit}</strong>

function RequestActions({ item, token, saved }) {
  const actions = item.status === 'PENDING' ? ['approve', 'reject'] : item.status === 'APPROVED' ? ['receive'] : []
  const labels = { approve: 'Duyệt', reject: 'Từ chối', receive: 'Xác nhận nhập kho' }
  const title = item.supplyName + ' · ' + item.quantity + ' ' + item.unit + ' · ' + item.areaName
  return actions.length > 0 && <div className="op-tools">{actions.map(key => <Action key={key} label={labels[key]} onSaved={saved}
    submit={fields => saveOperation(token, 'supply-requests/' + item.id + '/' + key, 'POST', key === 'reject' ? { reason: fields.get('reason').trim() } : undefined)}>
    <p className="op-wide">{title}</p>{key === 'reject' && <Text label="Lý do" name="reason" required />}
  </Action>)}</div>
}

function Requests({ token, manager, ready, actionProps }) {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const query = useResource(token, 'supply-requests?page=' + page + (status && '&status=' + status))
  const rows = query.data?.items
  function saved(result) {
    query.reload()
    actionProps.saved(result)
  }
  return <>
    {!manager && ready && <div className="op-tools"><StockAction {...actionProps} saved={saved} kind="request" /></div>}
    <Filters label="Lọc yêu cầu" items={requestStatuses} value={status} onChange={next => { setStatus(next); setPage(0) }} />
    <Notice query={query} empty={rows?.length === 0 && 'Không có yêu cầu nào.'} />
    {rows?.length > 0 && <DataTable label="Yêu cầu vật tư" rows={rows} columns={[
      ['Vật tư', r => named(r.supplyName, r.areaName)],
      ['Số lượng', r => <strong>{r.quantity} {r.unit}</strong>, { number: true }],
      ['Người yêu cầu', r => <>{r.requestedByName}<small><time>{dateLabel(r.requestedAt)}</time></small></>],
      ['Trạng thái', r => <><span className="op-badge" data-tone={r.status}>{r.statusName}</span>{r.decisionNote && <small>{r.decisionNote}</small>}</>],
      manager && ['Thao tác', r => <RequestActions item={r} token={token} saved={saved} />, { action: true }],
    ]} />}
    <Pager page={page} total={query.data?.totalPages} onPage={setPage} />
  </>
}

function Catalog({ query, token, saved, search }) {
  const text = search.trim().toLowerCase()
  const rows = (query.data ?? []).filter(s => (s.code + ' ' + s.name).toLowerCase().includes(text))
  if (!query.data) return <Notice query={query} />
  return <>
    {rows.length === 0 && <p className="op-muted">{text ? 'Không tìm thấy vật tư phù hợp.' : 'Danh mục chưa có vật tư.'}</p>}
    {categories.map(([category, name]) => {
      const items = rows.filter(s => s.category === category)
      return items.length > 0 && <DataTable key={category} title={name} note={items.length + ' món'} rows={items} columns={[
        ['Vật tư', s => <>{named(s.name, s.code)}{!s.active && <span className="op-badge" data-tone="OFF">Ngừng sử dụng</span>}</>],
        ['Đơn giá', s => <>{money.format(s.unitPrice)} / {s.unit}</>, { number: true }],
        ['Tối thiểu', s => <>{s.minLevel ?? 0} {s.unit}</>, { number: true }],
        ['Thao tác', s => <CatalogAction token={token} item={s} saved={saved} />, { action: true }],
      ]} />
    })}
  </>
}

function Transactions({ token, areas, supplies }) {
  const [filter, setFilter] = useState({ areaId: '', supplyId: '' })
  const [page, setPage] = useState(0)
  const query = useResource(token, 'supplies/transactions?page=' + page
    + (filter.areaId && '&areaId=' + filter.areaId) + (filter.supplyId && '&supplyId=' + filter.supplyId))
  const rows = query.data?.items
  const pick = key => event => { setFilter({ ...filter, [key]: event.target.value }); setPage(0) }
  return <>
    <div className="op-tools">
      <Select label="Khu" placeholder="Tất cả khu" required={false} options={areas} value={filter.areaId} onChange={pick('areaId')} />
      <Select label="Vật tư" placeholder="Tất cả vật tư" required={false} options={supplies.map(s => [s.id, s.name])} value={filter.supplyId} onChange={pick('supplyId')} />
    </div>
    <Notice query={query} empty={rows?.length === 0 && 'Chưa có biến động phù hợp.'} />
    {rows?.length > 0 && <DataTable label="Biến động kho" rows={rows} columns={[
      ['Thời gian', t => <time>{dateLabel(t.createdAt)}</time>],
      ['Loại', t => movements[t.txType]],
      ['Vật tư', t => named(t.supplyName, t.areaName)],
      ['Số lượng', t => signed(t.quantity, t.unit), { number: true }],
      ['Chi tiết', t => <>{[t.horseName, t.note].filter(Boolean).join(' · ')}<small>{t.createdByName}</small></>],
    ]} />}
    <Pager page={page} total={query.data?.totalPages} onPage={setPage} />
  </>
}

function Counts({ token, areas, supplies, ready, saved: notifySaved, linked }) {
  const [single, setSingle] = useState(linked)
  const [areaId, setAreaId] = useState('')
  const [page, setPage] = useState(0)
  const query = useResource(token, single ? 'stock-counts/' + single : 'stock-counts?page=' + page + (areaId && '&areaId=' + areaId))
  const rows = single ? undefined : query.data?.items
  const count = single && query.data?.countedAt ? query.data : null
  function saved(result) {
    setPage(0)
    setSingle(null)
    query.reload()
    notifySaved(result)
  }
  return <>
    <div className="op-tools">
      {single && <button type="button" onClick={() => setSingle(null)}>Tất cả phiếu kiểm kê</button>}
      {!single && <Select label="Khu" placeholder="Tất cả khu" required={false} options={areas} value={areaId}
        onChange={e => { setAreaId(e.target.value); setPage(0) }} />}
      {ready && <Action label="Kiểm kê" primary onSaved={saved}
        submit={fields => saveOperation(token, 'stock-counts', 'POST', stockCountRequest(fields))}>
        <CountFields supplies={supplies} areas={areas} />
      </Action>}
    </div>
    <Notice query={query} empty={rows?.length === 0 && 'Chưa có phiếu kiểm kê.'} />
    {rows?.length > 0 && <DataTable label="Phiếu kiểm kê" rows={rows} columns={[
      ['Khu', c => <strong>{c.areaName}</strong>],
      ['Thời gian', c => <time>{dateLabel(c.countedAt)}</time>],
      ['Người kiểm', c => c.countedByName],
      ['Ghi chú', c => c.note || '—'],
      ['Thao tác', c => <button type="button" onClick={() => setSingle(String(c.id))}>Xem kiểm kê</button>, { action: true }],
    ]} />}
    {count && <>
      <DataTable title={'Kiểm kê ' + count.areaName} note={dateLabel(count.countedAt) + ' · ' + count.countedByName}
        rows={count.items} rowKey={row => row.supplyId} attention={row => row.difference !== 0} columns={[
          ['Vật tư', row => <strong>{row.supplyName}</strong>],
          ['Sổ kho', row => <>{row.bookQuantity} {row.unit}</>, { number: true }],
          ['Thực tế', row => <>{row.countedQuantity} {row.unit}</>, { number: true }],
          ['Chênh lệch', row => row.difference === 0 ? 'Khớp' : signed(row.difference, row.unit), { number: true }],
          ['Lý do', row => row.reason || '—'],
        ]} />
      {count.note && <p>Ghi chú · {count.note}</p>}
    </>}
    {!single && <Pager page={page} total={query.data?.totalPages} onPage={setPage} />}
  </>
}

function Stocks({ query, vet, search, action }) {
  const [view, setView] = useState('')
  if (!query.data) return <Notice query={query} />
  const stocks = query.data.filter(s => !vet || s.category === 'MEDICINE')
  const { areas, selected, rows, attention, showArea } = stockView(stocks, view, search)
  const empty = search.trim() ? 'Không tìm thấy vật tư phù hợp.'
    : selected === 'attention' ? 'Không có vật tư nào sắp hết.' : 'Kho chưa có vật tư.'
  const views = [...areas.map(a => [a.id, a.name + (a.attention ? ' · ' + a.attention + ' cần chú ý' : '')]),
    ...(areas.length > 1 ? [['all', 'Tất cả khu']] : []), ['attention', 'Cần chú ý · ' + attention]]
  return <>
    {query.error && <Notice query={query} />}
    {areas.length > 0 && <Filters label="Lọc tồn kho" items={views} value={selected} onChange={setView} disabled={Boolean(search.trim())} />}
    {rows.length === 0 && <p className="op-muted">{empty}</p>}
    {categories.map(([category, name]) => {
      const items = rows.filter(s => s.category === category)
      return items.length > 0 && <DataTable compact key={category} title={name} note={items.length + (showArea ? ' dòng' : ' món')}
        rows={items} rowKey={s => s.areaId + '-' + s.supplyId} attention={s => s.low || s.mismatch} columns={[
          ['Vật tư', s => named(s.supplyName, s.supplyCode)],
          showArea && ['Khu', s => s.areaName],
          ['Tồn kho', s => <><strong>{s.quantity} {s.unit}</strong>
            {s.mismatch ? <span className="op-badge">Lệch kho</span> : s.low && <span className="op-badge">Sắp hết</span>}</>, { number: true }],
          ['Tối thiểu', s => <>{s.minLevel ?? 0} {s.unit}</>, { number: true, extra: true }],
          category === 'TOOL' && ['Thao tác', action, { action: true }],
        ]} />
    })}
  </>
}

export default function Inventory({ user, token, notify }) {
  const manager = user.role === 'CLUB_MANAGER'
  const vet = user.role === 'VETERINARIAN'
  const [linked, setLinked] = useState(() => manager ? linkedId('count') : null)
  const [tab, setTab] = useState(() => linked ? 'counts'
    : new URLSearchParams(window.location.search).get('tab') === 'requests' ? 'requests' : 'stocks')
  const [search, setSearch] = useState('')
  const stocks = useResource(token, 'supplies/stocks')
  const supplies = useResource(token, manager ? 'supplies?activeOnly=false' : 'supplies')
  const areas = useResource(token, manager && 'stable-areas')
  const tabs = { stocks: 'Tồn kho', requests: 'Yêu cầu', ...(manager ? { catalog: 'Danh mục', transactions: 'Biến động', counts: 'Kiểm kê' } : {}) }
  function saved(result) {
    stocks.reload()
    supplies.reload()
    notify(result?.txType === 'SHARED_USE'
      ? 'Đã ghi dùng chung ' + Math.abs(result.quantity) + ' ' + result.unit + ' ' + result.supplyName + ' tại ' + result.areaName + '.'
      : 'Đã ghi nhận thay đổi kho vật tư.')
  }
  const options = manager ? (areas.data ?? []).map(a => [a.id, a.name])
    : [...new Map((stocks.data ?? []).map(s => [s.areaId, s.areaName]))]
  const actionProps = { token, areas: options, supplies: supplies.data ?? [], saved, vet }
  return <>
    <Tabs items={tabs} value={tab} onChange={next => { setTab(next); setLinked(null) }} />
    <div className="op-tools">
      {(tab === 'stocks' || tab === 'catalog') && <Field type="search" label={tab === 'stocks' ? 'Tìm trong kho' : 'Tìm trong danh mục'} placeholder={tab === 'stocks' ? 'Tên, mã vật tư hoặc khu' : 'Tên hoặc mã vật tư'} required={false} value={search} onChange={e => setSearch(e.target.value)} />}
      {manager && tab === 'catalog' && <CatalogAction token={token} saved={saved} />}
      {manager && <Notice query={areas} />}
      {tab !== 'catalog' && <Notice query={supplies} />}
      {supplies.data && manager && areas.data && tab === 'stocks' && <>
        <StockAction {...actionProps} kind="receive" />
        <StockAction {...actionProps} kind="loss" />
      </>}
      {manager && (tab === 'stocks' || tab === 'transactions') && <AllocateSharedCost token={token} notify={notify} />}
    </div>
    {tab === 'stocks' && <Stocks query={stocks} vet={vet} search={search}
      action={s => (manager || user.role === 'GROOM') && s.category === 'TOOL' && s.quantity > 0
        && supplies.data?.some(item => item.id === s.supplyId && item.active)
        && <SharedUse stock={s} token={token} onSaved={saved} />} />}
    {tab === 'catalog' && <Catalog query={supplies} token={token} saved={saved} search={search} />}
    {tab === 'requests' && <Requests token={token} manager={manager} ready={Boolean(supplies.data)} actionProps={actionProps} />}
    {tab === 'transactions' && <Transactions token={token} areas={options} supplies={supplies.data ?? []} />}
    {tab === 'counts' && <Counts token={token} areas={options} supplies={supplies.data ?? []} ready={Boolean(supplies.data && areas.data)} saved={saved} linked={linked} />}
  </>
}
