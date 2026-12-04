import { useMemo, useState } from 'react'
import { getOwnerHorses } from '../../../demo/ownerData.js'
import { ManagerIcon } from '../../layouts/ManagerLayout.jsx'
import './ManagerWorkspace.css'

const staffSeed = [
  { id: 'ST-024', name: 'Nguyễn Minh Khôi', role: 'Huấn luyện viên trưởng', area: 'Huấn luyện', status: 'Đang làm việc', initials: 'MK' },
  { id: 'ST-031', name: 'Trần Ngọc Mai', role: 'Bác sĩ thú y', area: 'Chăm sóc sức khỏe', status: 'Đang làm việc', initials: 'TM' },
  { id: 'ST-038', name: 'Lê Quốc Bảo', role: 'Nhân viên chăm sóc', area: 'Chuồng A', status: 'Đang làm việc', initials: 'QB' },
  { id: 'ST-041', name: 'Phạm Thu Hà', role: 'Nhân viên chăm sóc', area: 'Chuồng B', status: 'Nghỉ phép', initials: 'TH' },
]

const activitySeed = [
  { time: '09:42', actor: 'Nguyễn Minh Khôi', action: 'Cập nhật giáo án', target: 'Thần Tốc · Giai đoạn tăng tốc', tone: 'brown' },
  { time: '08:55', actor: 'Trần Ngọc Mai', action: 'Ghi hồ sơ khám', target: 'Bạch Tuyết · Kiểm tra định kỳ', tone: 'green' },
  { time: '08:20', actor: 'Quản lý hệ thống', action: 'Điều chỉnh phân quyền', target: 'Nhân viên chăm sóc', tone: 'amber' },
  { time: 'Hôm qua', actor: 'Lê Quốc Bảo', action: 'Báo cáo vật tư', target: 'Cỏ khô · Tồn kho thấp', tone: 'red' },
]

const inventorySeed = [
  { id: 'VT-001', name: 'Cỏ khô Timothy', group: 'Thức ăn', quantity: 18, unit: 'kiện', minimum: 24, location: 'Kho thức ăn' },
  { id: 'VT-014', name: 'Yến mạch nguyên hạt', group: 'Thức ăn', quantity: 42, unit: 'bao', minimum: 20, location: 'Kho thức ăn' },
  { id: 'VT-027', name: 'Dung dịch sát khuẩn', group: 'Y tế', quantity: 8, unit: 'chai', minimum: 12, location: 'Kho y tế' },
  { id: 'VT-032', name: 'Băng quấn chân', group: 'Y tế', quantity: 31, unit: 'cuộn', minimum: 15, location: 'Kho y tế' },
  { id: 'VT-041', name: 'Bàn chải lông ngựa', group: 'Chăm sóc', quantity: 12, unit: 'cái', minimum: 8, location: 'Kho dụng cụ' },
]

const roles = [
  { name: 'Quản lý câu lạc bộ', code: 'CLUB_MANAGER', people: 2, permissions: ['Toàn quyền quản lý', 'Báo cáo tài chính', 'Phân quyền tài khoản'] },
  { name: 'Huấn luyện viên trưởng', code: 'HEAD_TRAINER', people: 3, permissions: ['Quản lý giáo án', 'Phân công lịch tập', 'Xem hồ sơ ngựa'] },
  { name: 'Bác sĩ thú y', code: 'VETERINARIAN', people: 2, permissions: ['Hồ sơ sức khỏe', 'Lịch chăm sóc', 'Đơn thuốc'] },
  { name: 'Nhân viên chăm sóc', code: 'GROOM', people: 8, permissions: ['Công việc hằng ngày', 'Báo cáo sự cố', 'Yêu cầu vật tư'] },
  { name: 'Chủ ngựa', code: 'HORSE_OWNER', people: 12, permissions: ['Xem ngựa sở hữu', 'Theo dõi sức khỏe', 'Ghi chú'] },
]

const titleByPage = {
  dashboard: ['Trung tâm điều hành', 'Tổng hợp hoạt động và những việc cần chú ý hôm nay.'],
  horses: ['Quản lý đàn ngựa', 'Theo dõi hồ sơ, khu chuồng và tình trạng sẵn sàng của toàn bộ ngựa.'],
  staff: ['Đội ngũ nhân sự', 'Quản lý nhân sự và trạng thái làm việc trong câu lạc bộ.'],
  inventory: ['Kho vật tư', 'Theo dõi số lượng thức ăn, vật tư y tế và dụng cụ chăm sóc.'],
  training: ['Báo cáo huấn luyện', 'Theo dõi khối lượng tập và tiến độ theo từng tuần.'],
  finance: ['Báo cáo tài chính', 'Tổng hợp chi phí vận hành và ngân sách theo tháng.'],
  audit: ['Nhật ký hoạt động', 'Tra cứu các thay đổi được ghi nhận trong hệ thống.'],
  access: ['Vai trò và quyền hạn', 'Kiểm soát quyền truy cập của từng nhóm người dùng.'],
}

function PageHeading({ page, user, action }) {
  const [title, description] = titleByPage[page]
  return <header className="mgr-page-heading"><div><p className="mgr-eyebrow">KHÔNG GIAN QUẢN LÝ</p><h1>{page === 'dashboard' ? `Xin chào, ${user?.fullName?.split(' ').at(-1) || 'Quản lý'}` : title}</h1><p>{page === 'dashboard' ? description : description}</p></div>{action}</header>
}

function StatCard({ icon, label, value, foot, tone = 'brown' }) {
  return <article className="mgr-stat"><span className={`mgr-stat-icon tone-${tone}`}><ManagerIcon name={icon} /></span><div className="mgr-stat-value"><span>{label}</span><strong>{value}</strong></div><small>{foot}</small></article>
}

function Panel({ title, subtitle, action, children, className = '' }) {
  return <section className={`mgr-panel ${className}`}><div className="mgr-panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>
}

function Status({ children, tone = 'green' }) { return <span className={`mgr-status tone-${tone}`}><i />{children}</span> }

function Dashboard({ user }) {
  const horses = getOwnerHorses()
  const ready = horses.filter((horse) => horse.tone === 'ready').length
  const events = [
    { time: '06:30', label: 'Tập sức bền', person: 'Nguyễn Minh Khôi', horse: 'Thần Tốc', color: 'brown' },
    { time: '08:00', label: 'Khám sức khỏe định kỳ', person: 'Trần Ngọc Mai', horse: 'Bạch Tuyết', color: 'green' },
    { time: '09:30', label: 'Kiểm tra chuồng', person: 'Lê Quốc Bảo', horse: 'Khu chuồng A', color: 'amber' },
  ]
  return <>
    <div className="mgr-dashboard-top"><PageHeading page="dashboard" /><div className="mgr-date-chip"><span>HÔM NAY</span><b>{new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date())}</b></div></div>
    <div className="mgr-stat-grid">
      <StatCard icon="horse" label="Tổng đàn ngựa" value={String(horses.length + 8).padStart(2, '0')} foot="Hồ sơ đang được quản lý" />
      <StatCard icon="activity" label="Sẵn sàng huấn luyện" value={`${String(ready + 6).padStart(2, '0')} / ${String(horses.length + 8).padStart(2, '0')}`} foot="Theo đánh giá gần nhất" tone="green" />
      <StatCard icon="users" label="Nhân sự đang làm việc" value="15" foot="2 người đang nghỉ phép" tone="amber" />
      <StatCard icon="box" label="Vật tư cần bổ sung" value="02" foot="Có mặt hàng dưới định mức" tone="red" />
    </div>
    <div className="mgr-dashboard-grid">
      <Panel title="Lịch hoạt động hôm nay" subtitle="Các ca làm việc sắp diễn ra" action={<a className="mgr-link" href="/manager/training">Xem báo cáo →</a>} className="mgr-schedule-panel">
        <div className="mgr-timeline">{events.map((event) => <article className="mgr-event" key={event.time}><time>{event.time}</time><span className={`mgr-event-dot tone-${event.color}`} /><div><b>{event.label}</b><p>{event.horse} <span>·</span> {event.person}</p></div></article>)}</div>
      </Panel>
      <Panel title="Tình hình huấn luyện" subtitle="Khối lượng hoàn thành trong tuần" action={<span className="mgr-chart-period">Tuần này⌄</span>} className="mgr-training-panel">
        <div className="mgr-chart-summary"><strong>82%</strong><span><b>+6%</b> so với tuần trước</span></div>
        <div className="mgr-bar-chart" aria-label="Biểu đồ khối lượng huấn luyện trong tuần">{[['T2', 55], ['T3', 72], ['T4', 48], ['T5', 88], ['T6', 66], ['T7', 94], ['CN', 32]].map(([day, height]) => <div className="mgr-bar-column" key={day}><span style={{ height: `${height}%` }} /><small>{day}</small></div>)}</div>
        <div className="mgr-chart-legend"><span><i />Hoàn thành</span><span><i />Mục tiêu tuần</span></div>
      </Panel>
    </div>
    <div className="mgr-bottom-grid">
      <Panel title="Cần quản lý chú ý" subtitle="Ưu tiên xử lý trong ngày">
        <div className="mgr-alert-list"><a href="/manager/inventory"><span className="mgr-alert-icon tone-amber">!</span><span><b>Cỏ khô Timothy sắp hết</b><small>Tồn kho còn 18 kiện · Định mức 24 kiện</small></span><span>→</span></a><a href="/manager/horses"><span className="mgr-alert-icon tone-red">♥</span><span><b>2 hồ sơ sức khỏe cần theo dõi</b><small>Bác sĩ thú y đã cập nhật ghi chú mới</small></span><span>→</span></a></div>
      </Panel>
      <Panel title="Hoạt động gần đây" subtitle="Cập nhật mới nhất trong hệ thống" action={<a className="mgr-link" href="/manager/audit">Xem nhật ký →</a>}>
        <div className="mgr-activity-list">{activitySeed.slice(0, 3).map((item) => <div className="mgr-activity" key={item.time}><span className={`mgr-activity-avatar tone-${item.tone}`}>{item.actor.split(' ').slice(-2).map((part) => part[0]).join('')}</span><span><b>{item.action}</b><small>{item.actor} · {item.target}</small></span><time>{item.time}</time></div>)}</div>
      </Panel>
    </div>
  </>
}

function HorsesPage() {
  const [query, setQuery] = useState('')
  const horses = useMemo(() => getOwnerHorses().map((horse, index) => ({ ...horse, stable: index % 2 ? 'Khu B' : 'Khu A', stall: `A0${index + 1}` })), [])
  const filtered = horses.filter((horse) => `${horse.name} ${horse.id} ${horse.breed}`.toLowerCase().includes(query.toLowerCase()))
  return <><PageHeading page="horses" action={<button className="mgr-primary-button" type="button" onClick={() => window.alert('Biểu mẫu tạo hồ sơ ngựa đang dùng dữ liệu demo.')}>+ Thêm hồ sơ ngựa</button>} />
    <div className="mgr-stat-grid mgr-stat-grid-three"><StatCard icon="horse" label="Tổng hồ sơ" value={String(horses.length).padStart(2, '0')} foot="Trong dữ liệu hiện có" /><StatCard icon="activity" label="Sẵn sàng" value={String(horses.filter((horse) => horse.tone === 'ready').length).padStart(2, '0')} foot="Được phép tập luyện" tone="green" /><StatCard icon="heart" label="Cần theo dõi" value={String(horses.filter((horse) => horse.tone !== 'ready').length).padStart(2, '0')} foot="Sức khỏe hoặc phục hồi" tone="amber" /></div>
    <Panel title="Danh sách hồ sơ" subtitle="Tra cứu nhanh ngựa trong câu lạc bộ" action={<label className="mgr-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên, mã ngựa..." /></label>}>
      <div className="mgr-table-wrap"><table className="mgr-table"><thead><tr><th>MÃ NGỰA</th><th>NGỰA</th><th>GIỐNG / TUỔI</th><th>KHU CHUỒNG</th><th>TRẠNG THÁI</th></tr></thead><tbody>{filtered.map((horse) => <tr key={horse.id}><td><b>{horse.id}</b></td><td><span className="mgr-horse-cell"><i>{horse.name.slice(0, 1)}</i><b>{horse.name}</b></span></td><td>{horse.breed}<small>{horse.age}</small></td><td>{horse.stable}<small>Ô {horse.stall}</small></td><td><Status tone={horse.tone === 'ready' ? 'green' : horse.tone === 'injured' ? 'red' : 'amber'}>{horse.status}</Status></td></tr>)}</tbody></table>{filtered.length === 0 && <p className="mgr-empty">Không tìm thấy hồ sơ phù hợp.</p>}</div>
    </Panel>
  </>
}

function StaffPage() {
  const [staff, setStaff] = useState(staffSeed)
  const [query, setQuery] = useState('')
  const visible = staff.filter((person) => `${person.name} ${person.role} ${person.id}`.toLowerCase().includes(query.toLowerCase()))
  function invite() {
    const name = window.prompt('Nhập họ tên nhân sự mới:')
    if (!name?.trim()) return
    setStaff((items) => [...items, { id: `ST-${String(42 + items.length - staffSeed.length).padStart(3, '0')}`, name: name.trim(), role: 'Nhân viên chăm sóc', area: 'Chưa phân công', status: 'Chờ tiếp nhận', initials: name.trim().split(' ').slice(-2).map((part) => part[0]).join('').toUpperCase() }])
  }
  return <><PageHeading page="staff" action={<button className="mgr-primary-button" type="button" onClick={invite}>+ Thêm nhân sự</button>} /><div className="mgr-stat-grid mgr-stat-grid-three"><StatCard icon="users" label="Tổng nhân sự" value={String(staff.length + 11).padStart(2, '0')} foot="Đang thuộc trung tâm" /><StatCard icon="activity" label="Đang làm việc" value={String(staff.filter((person) => person.status === 'Đang làm việc').length + 9).padStart(2, '0')} foot="Có mặt trong hôm nay" tone="green" /><StatCard icon="calendar" label="Đang nghỉ phép" value="02" foot="Dự kiến quay lại trong tuần" tone="amber" /></div>
    <Panel title="Danh sách nhân sự" subtitle="Vai trò và khu vực phụ trách" action={<label className="mgr-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên hoặc vai trò..." /></label>}><div className="mgr-table-wrap"><table className="mgr-table"><thead><tr><th>NHÂN SỰ</th><th>MÃ</th><th>VAI TRÒ</th><th>KHU VỰC</th><th>TRẠNG THÁI</th></tr></thead><tbody>{visible.map((person) => <tr key={person.id}><td><span className="mgr-person-cell"><i>{person.initials}</i><b>{person.name}</b></span></td><td>{person.id}</td><td>{person.role}</td><td>{person.area}</td><td><Status tone={person.status === 'Đang làm việc' ? 'green' : 'amber'}>{person.status}</Status></td></tr>)}</tbody></table>{visible.length === 0 && <p className="mgr-empty">Không tìm thấy nhân sự.</p>}</div></Panel>
  </>
}

function InventoryPage() {
  const [items, setItems] = useState(inventorySeed)
  const [filter, setFilter] = useState('all')
  const filtered = items.filter((item) => filter === 'all' || item.quantity < item.minimum)
  function restock(id) { setItems((current) => current.map((item) => item.id === id ? { ...item, quantity: item.quantity + 10 } : item)) }
  return <><PageHeading page="inventory" action={<button className="mgr-primary-button" type="button" onClick={() => window.alert('Biểu mẫu thêm vật tư sẽ được kết nối với API sau.')}>+ Thêm vật tư</button>} /><div className="mgr-stat-grid mgr-stat-grid-three"><StatCard icon="box" label="Mặt hàng" value={String(items.length).padStart(2, '0')} foot="Tại các kho của trung tâm" /><StatCard icon="activity" label="Đủ định mức" value={String(items.filter((item) => item.quantity >= item.minimum).length).padStart(2, '0')} foot="Số lượng trên mức tối thiểu" tone="green" /><StatCard icon="activity" label="Cần nhập thêm" value={String(items.filter((item) => item.quantity < item.minimum).length).padStart(2, '0')} foot="Cần lên kế hoạch bổ sung" tone="red" /></div>
    <Panel title="Tồn kho vật tư" subtitle="Số lượng hiện có so với định mức tối thiểu" action={<div className="mgr-filter-tabs"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Tất cả</button><button className={filter === 'low' ? 'active' : ''} onClick={() => setFilter('low')}>Sắp hết</button></div>}><div className="mgr-table-wrap"><table className="mgr-table"><thead><tr><th>MẶT HÀNG</th><th>NHÓM</th><th>VỊ TRÍ</th><th>TỒN KHO</th><th>TRẠNG THÁI</th><th></th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td><b>{item.name}</b><small>{item.id}</small></td><td>{item.group}</td><td>{item.location}</td><td><b>{item.quantity}</b> {item.unit}<small>Tối thiểu {item.minimum} {item.unit}</small></td><td><Status tone={item.quantity < item.minimum ? 'red' : 'green'}>{item.quantity < item.minimum ? 'Cần bổ sung' : 'Đủ dùng'}</Status></td><td><button className="mgr-small-button" onClick={() => restock(item.id)}>Nhập +10</button></td></tr>)}</tbody></table></div></Panel>
  </>
}

function TrainingPage() {
  const horses = getOwnerHorses()
  const weeks = [['Tuần 1', 62], ['Tuần 2', 76], ['Tuần 3', 71], ['Tuần 4', 84]]
  return <><PageHeading page="training" /><div className="mgr-stat-grid mgr-stat-grid-three"><StatCard icon="activity" label="Hoàn thành giáo án" value="84%" foot="Tăng 8% so với tháng trước" tone="green" /><StatCard icon="horse" label="Ngựa đang tập" value={String(horses.length + 5).padStart(2, '0')} foot="Theo kế hoạch tuần này" /><StatCard icon="calendar" label="Buổi tập đã ghi nhận" value="126" foot="Trong 30 ngày gần nhất" tone="amber" /></div>
    <div className="mgr-report-grid"><Panel title="Tiến độ theo tuần" subtitle="Tỷ lệ hoàn thành mục tiêu huấn luyện"><div className="mgr-week-chart">{weeks.map(([week, value]) => <div className="mgr-week-row" key={week}><span>{week}</span><div><i style={{ width: `${value}%` }} /></div><b>{value}%</b></div>)}</div><div className="mgr-report-note">Mục tiêu tháng: <b>80%</b><span> · Đã đạt mục tiêu</span></div></Panel><Panel title="Tổng quan trạng thái" subtitle="Kết quả đánh giá gần nhất"><div className="mgr-status-breakdown"><div><span className="mgr-status-dot green" /><span>Sẵn sàng huấn luyện</span><b>68%</b></div><div><span className="mgr-status-dot amber" /><span>Đang theo dõi</span><b>22%</b></div><div><span className="mgr-status-dot red" /><span>Điều chỉnh giáo án</span><b>10%</b></div></div><a className="mgr-secondary-link" href="/manager/horses">Xem hồ sơ đàn ngựa →</a></Panel></div>
    <Panel title="Ngựa có hoạt động huấn luyện gần đây" subtitle="Tổng hợp mẫu từ dữ liệu trình diễn"><div className="mgr-table-wrap"><table className="mgr-table"><thead><tr><th>NGỰA</th><th>BUỔI GẦN NHẤT</th><th>KHỐI LƯỢNG</th><th>TIẾN ĐỘ</th></tr></thead><tbody>{horses.slice(0, 4).map((horse, index) => <tr key={horse.id}><td><b>{horse.name}</b><small>{horse.id}</small></td><td>{['Chạy sức bền', 'Tập phục hồi', 'Bài tập tốc độ', 'Kiểm tra thể lực'][index]}</td><td>{['2.400 m', '1.000 m', '1.200 m', '1.800 m'][index]}</td><td><div className="mgr-progress"><i style={{ width: `${[91, 75, 82, 64][index]}%` }} /></div></td></tr>)}</tbody></table></div></Panel>
  </>
}

function FinancePage() {
  const months = [['T7', 54], ['T8', 66], ['T9', 61], ['T10', 78], ['T11', 72], ['T12', 89]]
  return <><PageHeading page="finance" action={<button className="mgr-secondary-button" type="button" onClick={() => window.print()}>In báo cáo</button>} /><div className="mgr-stat-grid mgr-stat-grid-three"><StatCard icon="chart" label="Ngân sách tháng" value="128,5 tr" foot="Tháng 12 / 2026" /><StatCard icon="activity" label="Đã sử dụng" value="76,2 tr" foot="59% ngân sách tháng" tone="amber" /><StatCard icon="box" label="Còn lại" value="52,3 tr" foot="Trong giới hạn dự kiến" tone="green" /></div>
    <div className="mgr-report-grid"><Panel title="Chi phí vận hành" subtitle="Đơn vị: triệu đồng · 6 tháng gần nhất"><div className="mgr-finance-chart">{months.map(([month, height]) => <div key={month}><span style={{ height: `${height}%` }} /><small>{month}</small></div>)}</div><div className="mgr-chart-legend"><span><i />Chi phí thực tế</span><span><i />Ngân sách</span></div></Panel><Panel title="Phân bổ chi phí" subtitle="Theo nhóm vận hành"><div className="mgr-cost-list">{[['Thức ăn & chăm sóc', 38, 'brown'], ['Chăm sóc thú y', 24, 'green'], ['Nhân sự', 22, 'amber'], ['Cơ sở vật chất', 16, 'red']].map(([name, amount, tone]) => <div key={name}><span><i className={`mgr-status-dot ${tone}`} />{name}</span><b>{amount}%</b><div><i className={`tone-${tone}`} style={{ width: `${amount}%` }} /></div></div>)}</div></Panel></div>
    <Panel title="Khoản chi gần đây" subtitle="Dữ liệu minh họa cho báo cáo quản lý"><div className="mgr-table-wrap"><table className="mgr-table"><thead><tr><th>NGÀY</th><th>HẠNG MỤC</th><th>NHÓM</th><th>PHỤ TRÁCH</th><th>SỐ TIỀN</th></tr></thead><tbody>{[['03/12/2026', 'Thức ăn tháng 12', 'Thức ăn', 'Lê Quốc Bảo', '18.500.000 đ'], ['02/12/2026', 'Kiểm tra sức khỏe định kỳ', 'Thú y', 'Trần Ngọc Mai', '6.200.000 đ'], ['01/12/2026', 'Bảo trì khu chuồng B', 'Cơ sở vật chất', 'Nguyễn Minh Khôi', '12.000.000 đ']].map((row) => <tr key={row[1]}>{row.map((cell) => <td key={cell}>{cell}</td>)}</tr>)}</tbody></table></div></Panel>
  </>
}

function AuditPage() {
  const [query, setQuery] = useState('')
  const items = activitySeed.filter((item) => `${item.actor} ${item.action} ${item.target}`.toLowerCase().includes(query.toLowerCase()))
  return <><PageHeading page="audit" /><Panel title="Nhật ký hệ thống" subtitle="Ghi nhận thay đổi, cập nhật và hoạt động của nhân sự" action={<label className="mgr-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm hoạt động..." /></label>}><div className="mgr-table-wrap"><table className="mgr-table"><thead><tr><th>THỜI GIAN</th><th>NGƯỜI THỰC HIỆN</th><th>HOẠT ĐỘNG</th><th>ĐỐI TƯỢNG</th><th></th></tr></thead><tbody>{items.map((item) => <tr key={item.time}><td><b>{item.time}</b></td><td>{item.actor}</td><td><Status tone={item.tone}>{item.action}</Status></td><td>{item.target}</td><td><button className="mgr-icon-button" aria-label="Xem chi tiết" onClick={() => window.alert(`${item.actor}: ${item.action} — ${item.target}`)}>↗</button></td></tr>)}</tbody></table>{items.length === 0 && <p className="mgr-empty">Không có hoạt động phù hợp.</p>}</div></Panel></>
}

function AccessPage() {
  const [enabled, setEnabled] = useState(() => Object.fromEntries(roles.map((role) => [role.code, true])))
  return <><PageHeading page="access" /><div className="mgr-access-notice"><ManagerIcon name="shield" /><span><b>Quyền truy cập theo vai trò</b><small>Thay đổi ở đây áp dụng cho tài khoản cùng vai trò khi hệ thống được kết nối.</small></span></div><div className="mgr-role-grid">{roles.map((role) => <article className="mgr-role-card" key={role.code}><div className="mgr-role-top"><span className="mgr-role-icon"><ManagerIcon name="users" /></span><button className={`mgr-switch${enabled[role.code] ? ' is-on' : ''}`} type="button" role="switch" aria-checked={enabled[role.code]} aria-label={`Bật vai trò ${role.name}`} onClick={() => setEnabled((current) => ({ ...current, [role.code]: !current[role.code] }))}><i /></button></div><h2>{role.name}</h2><p>{role.people} tài khoản · {role.code}</p><div className="mgr-role-permissions"><b>Quyền chính</b>{role.permissions.map((permission) => <span key={permission}><i>✓</i>{permission}</span>)}</div><div className="mgr-role-footer"><span>Trạng thái vai trò</span><Status tone={enabled[role.code] ? 'green' : 'red'}>{enabled[role.code] ? 'Đang bật' : 'Đã tắt'}</Status></div></article>)}</div></>
}

export default function ManagerWorkspace({ page, user }) {
  const pageComponents = { dashboard: <Dashboard user={user} />, horses: <HorsesPage />, staff: <StaffPage />, inventory: <InventoryPage />, training: <TrainingPage />, finance: <FinancePage />, audit: <AuditPage />, access: <AccessPage /> }
  return pageComponents[page] || pageComponents.dashboard
}
