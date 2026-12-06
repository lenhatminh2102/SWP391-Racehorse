import { ManagerIcon } from '../../layouts/ManagerLayout.jsx'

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

export function PageHeading({ page, user, action }) {
  const [title, description] = titleByPage[page]
  return (
    <header className="mgr-page-heading">
      <div>
        <p className="mgr-eyebrow">KHÔNG GIAN QUẢN LÝ</p>
        <h1>{page === 'dashboard' ? `Xin chào, ${user?.fullName?.split(' ').at(-1) || 'Quản lý'}` : title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  )
}

export function StatCard({ icon, label, value, foot, tone = 'brown' }) {
  return <article className="mgr-stat"><span className={`mgr-stat-icon tone-${tone}`}><ManagerIcon name={icon} /></span><div className="mgr-stat-value"><span>{label}</span><strong>{value}</strong></div><small>{foot}</small></article>
}

export function Panel({ title, subtitle, action, children, className = '' }) {
  return <section className={`mgr-panel ${className}`}><div className="mgr-panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>
}

export function Status({ children, tone = 'green' }) {
  return <span className={`mgr-status tone-${tone}`}><i />{children}</span>
}

export function QueryFeedback({ query, loadingLabel }) {
  if (query.loading) return <p className="mgr-empty" role="status">{loadingLabel}</p>
  if (!query.error) return null
  return (
    <div className="mgr-empty" role="alert">
      <p>{query.error.message}</p>
      <button type="button" className="mgr-secondary-button" onClick={query.reload}>Thử lại</button>
    </div>
  )
}

export function ListSearch({ label, value, onSearch }) {
  function search(event) {
    event.preventDefault()
    onSearch(new FormData(event.currentTarget).get('search').trim())
  }
  return (
    <form className="mgr-list-tools" role="search" onSubmit={search}>
      <input name="search" type="search" defaultValue={value} aria-label={label} placeholder={label} />
      <button className="mgr-secondary-button" type="submit">Tìm</button>
    </form>
  )
}

export function PageControls({ data, page, onPage }) {
  if (data.totalPages < 2) return null
  return (
    <nav className="mgr-list-tools mgr-pagination" aria-label="Phân trang">
      <button className="mgr-secondary-button" type="button" disabled={page === 0} onClick={() => onPage(page - 1)}>Trước</button>
      <span>Trang {page + 1} / {data.totalPages}</span>
      <button className="mgr-secondary-button" type="button" disabled={page + 1 >= data.totalPages} onClick={() => onPage(page + 1)}>Sau</button>
    </nav>
  )
}
