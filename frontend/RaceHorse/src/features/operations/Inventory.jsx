import { useState } from 'react'
import { allocationPath, sharedUseRequest, stockCountRequest } from '../../../api/operationFields.js'
import { getOwnerToday } from '../../pages/horse-owner/horseDates.js'
import { saveOperation } from '../../../api/operationsService.js'
import { Action, Field, Notice, Records, Select, Tabs, Text } from './Controls.jsx'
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

function RequestRow({ item, token, manager, saved }) {
  const actions = item.status === 'PENDING' ? ['approve', 'reject'] : item.status === 'APPROVED' ? ['receive'] : []
  const labels = { approve: 'Duyệt', reject: 'Từ chối', receive: 'Xác nhận nhập kho' }
  const title = item.supplyName + ' · ' + item.quantity + ' ' + item.unit + ' · ' + item.areaName
  return <article>
    <div><h3>{title}</h3><small>{item.statusName} · {item.requestedByName} · {dateLabel(item.requestedAt)}</small>
      {item.decisionNote && <p>{item.decisionNote}</p>}</div>
    {manager && <div className="op-tools">{actions.map(key => <Action key={key} label={labels[key]} onSaved={saved}
      submit={fields => saveOperation(token, 'supply-requests/' + item.id + '/' + key, 'POST', key === 'reject' ? { reason: fields.get('reason').trim() } : undefined)}>
      <p className="op-wide">{title}</p>{key === 'reject' && <Text label="Lý do" name="reason" required />}
    </Action>)}</div>}
  </article>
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
    {areas.length > 0 && <div className="op-tools op-filters" role="group" aria-label="Lọc tồn kho">
      {views.map(([key, text]) => <button type="button" key={key} disabled={Boolean(search.trim())}
        aria-pressed={!search.trim() && selected === key} onClick={() => setView(key)}>{text}</button>)}
    </div>}
    {rows.length === 0 && <p className="op-muted">{empty}</p>}
    {categories.map(([category, name]) => {
      const items = rows.filter(s => s.category === category)
      return items.length > 0 && <section className="op-stock" key={category} aria-label={name}>
        <h2>{name} <small>{items.length} {showArea ? 'dòng' : 'món'}</small></h2>
        <table>
          <thead><tr><th>Vật tư</th>{showArea && <th>Khu</th>}<th className="op-number">Tồn kho</th><th className="op-number op-minimum">Tối thiểu</th>
            {category === 'TOOL' && <th><span className="op-hidden">Thao tác</span></th>}</tr></thead>
          <tbody>{items.map(s => <tr key={s.areaId + '-' + s.supplyId} data-attention={s.low || s.mismatch}>
            <td><strong>{s.supplyName}</strong><small>{s.supplyCode}</small></td>
            {showArea && <td>{s.areaName}</td>}
            <td className="op-number"><strong>{s.quantity} {s.unit}</strong>
              {s.mismatch ? <span className="op-badge">Lệch kho</span> : s.low && <span className="op-badge">Sắp hết</span>}</td>
            <td className="op-number op-minimum">{s.minLevel ?? 0} {s.unit}</td>
            {category === 'TOOL' && <td className="op-number">{action(s)}</td>}
          </tr>)}</tbody>
        </table>
      </section>
    })}
  </>
}

export default function Inventory({ user, token, notify }) {
  const manager = user.role === 'CLUB_MANAGER'
  const vet = user.role === 'VETERINARIAN'
  const [single, setSingle] = useState(() => manager && linkedId('count'))
  const [tab, setTab] = useState(() => single ? 'counts'
    : new URLSearchParams(window.location.search).get('tab') === 'requests' ? 'requests' : 'stocks')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const stocks = useResource(token, 'supplies/stocks')
  const supplies = useResource(token, manager ? 'supplies?activeOnly=false' : 'supplies')
  const areas = useResource(token, manager && 'stable-areas')
  const paths = { requests: 'supply-requests', transactions: 'supplies/transactions', counts: 'stock-counts' }
  const records = useResource(token, single ? 'stock-counts/' + single : paths[tab] && paths[tab] + '?page=' + page)
  const tabs = { stocks: 'Tồn kho', requests: 'Yêu cầu', ...(manager ? { catalog: 'Danh mục', transactions: 'Biến động', counts: 'Kiểm kê' } : {}) }
  function saved(result) {
    setSingle(null)
    stocks.reload()
    supplies.reload()
    records.reload()
    setPage(0)
    notify(result?.txType === 'SHARED_USE'
      ? 'Đã ghi dùng chung ' + Math.abs(result.quantity) + ' ' + result.unit + ' ' + result.supplyName + ' tại ' + result.areaName + '.'
      : 'Đã ghi nhận thay đổi kho vật tư.')
  }
  const options = manager ? (areas.data ?? []).map(a => [a.id, a.name])
    : [...new Map((stocks.data ?? []).map(s => [s.areaId, s.areaName]))]
  const actionProps = { token, areas: options, supplies: supplies.data ?? [], saved, vet }
  return <>
    <Tabs items={tabs} value={tab} onChange={next => { setTab(next); setSingle(null); setPage(0) }} />
    <div className="op-tools">
      {single && <button onClick={() => setSingle(null)}>Tất cả phiếu kiểm kê</button>}
      {tab === 'stocks' && <Field type="search" label="Tìm trong kho" placeholder="Tên, mã vật tư hoặc khu" required={false} value={search} onChange={e => setSearch(e.target.value)} />}
      {manager && tab === 'catalog' && <CatalogAction token={token} saved={saved} />}
      {manager && <Notice query={areas} />}
      {tab !== 'catalog' && <Notice query={supplies} />}
      {supplies.data && manager && areas.data && tab === 'stocks' && <>
        <StockAction {...actionProps} kind="receive" />
        <StockAction {...actionProps} kind="loss" />
      </>}
      {manager && (tab === 'stocks' || tab === 'transactions') && <AllocateSharedCost token={token} notify={notify} />}
      {manager && tab === 'counts' && supplies.data && areas.data && <Action label="Kiểm kê" primary onSaved={saved}
        submit={fields => saveOperation(token, 'stock-counts', 'POST', stockCountRequest(fields))}>
        <CountFields supplies={supplies.data} areas={options} />
      </Action>}
      {!manager && supplies.data && tab === 'requests' && <StockAction {...actionProps} kind="request" />}
    </div>
    {tab === 'stocks' && <Stocks query={stocks} vet={vet} search={search}
      action={s => (manager || user.role === 'GROOM') && s.category === 'TOOL' && s.quantity > 0
        && supplies.data?.some(item => item.id === s.supplyId && item.active)
        && <SharedUse stock={s} token={token} onSaved={saved} />} />}
    {tab === 'catalog' && <Records query={supplies}>{s => <article key={s.id}>
      <div><h3>{s.name} · {s.code}</h3><small>{s.categoryName} · {money.format(s.unitPrice)} / {s.unit}{!s.active && ' · Ngừng sử dụng'}</small></div>
      <CatalogAction token={token} item={s} saved={saved} />
    </article>}</Records>}
    {paths[tab] && <Records query={records} rows={single && records.data ? [records.data] : undefined} page={page} onPage={setPage}>{item => {
      if (tab === 'requests') return <RequestRow key={item.id} item={item} token={token} manager={manager} saved={saved} />
      if (tab === 'transactions') return <article key={item.id}>
        <div><h3>{movements[item.txType]} · {item.supplyName}</h3><small>{item.areaName} · {dateLabel(item.createdAt)} · {item.createdByName}</small>
          <p>{item.horseName} {item.note}</p></div><strong>{item.quantity} {item.unit}</strong>
      </article>
      return <article key={item.id}><div><h3>{item.areaName} · {dateLabel(item.countedAt)}</h3><small>{item.countedByName} · {item.note}</small>
        {!single && <button onClick={() => setSingle(String(item.id))}>Xem kiểm kê</button>}
        {single && item.items.map(row => <p key={row.supplyId}>{row.supplyName} · Sổ kho {row.bookQuantity} · Thực tế {row.countedQuantity} {row.unit} · Chênh lệch {row.difference} {row.reason}</p>)}
      </div></article>
    }}</Records>}
  </>
}
