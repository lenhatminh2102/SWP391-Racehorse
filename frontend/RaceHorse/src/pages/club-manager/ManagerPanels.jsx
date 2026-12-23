import { VetIcon } from '../../components/ui/VetControls.jsx'
import { ManagerIcon } from '../../layouts/ManagerLayout.jsx'

const titleByPage = {
  'medical-care': ['Cài đặt chăm sóc y tế', 'Điều chỉnh chu kỳ chăm sóc, thời gian nghỉ tập và lịch nhắc của câu lạc bộ.'],
  commitment: ['Cam kết nhập chuồng', 'Quản lý nội dung chủ ngựa cần xác nhận khi nộp hồ sơ nhập chuồng.'],
  horses: ['Quản lý đàn ngựa', 'Tra cứu hồ sơ, theo dõi sức khỏe và duyệt ngựa nhập chuồng.'],
  staff: ['Đội ngũ nhân sự', 'Quản lý thông tin liên hệ, vai trò và trạng thái tài khoản.'],
  inventory: ['Kho vật tư', 'Thức ăn, vật tư y tế và dụng cụ chăm sóc ngựa.'],
  finance: ['Báo cáo tài chính', 'Chi phí vận hành và ngân sách câu lạc bộ theo tháng.'],
  audit: ['Nhật ký hoạt động', 'Các thay đổi trong hệ thống theo thời gian.'],
  access: ['Vai trò và quyền hạn', 'Chọn vai trò khi tạo tài khoản trong mục Nhân sự.'],
  stalls: ['Chuồng trại', 'Nhận ngựa đã khám, chuyển ô và theo dõi từng khu chuồng.'],
  grooms: ['Phân công Groom', 'Theo dõi số ngựa từng Groom chăm sóc và chọn người phụ trách cho từng ô chuồng.'],
  'vet-shifts': ['Lịch trực thú y', 'Xếp ca sáng, ca chiều và quản lý ngày nghỉ trong tuần.'],
}

export function PageHeading({ page, action }) {
  const [title, description] = titleByPage[page]
  return (
    <header className="mgr-page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  )
}

export function StatCard({ icon, label, value, foot, tone = 'brown' }) {
  return (
    <article className="mgr-stat">
      <span className={`mgr-stat-icon tone-${tone}`}><ManagerIcon name={icon} /></span>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{foot}</small>
    </article>
  )
}

export function Panel({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`mgr-panel ${className}`}>
      <div className="mgr-panel-heading">
        <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Initials({ name }) {
  const words = name?.trim().split(/\s+/) ?? []
  const initials = words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0]?.[0]
  return <span className="mgr-initials" aria-hidden="true">{initials?.toLocaleUpperCase('vi') || <ManagerIcon name="users" />}</span>
}

export function Status({ children, tone = 'green' }) {
  return <span className={`mgr-status tone-${tone}`}><i />{children}</span>
}

export function QueryFeedback({ query, loadingLabel }) {
  if (query.loading) return <p className="mgr-empty mgr-loading" role="status">{loadingLabel}</p>
  if (!query.error) return null
  return (
    <div className="mgr-empty mgr-error" role="alert">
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
    <form className="mgr-list-tools mgr-search" role="search" onSubmit={search}>
      <VetIcon name="search" />
      <input key={value} name="search" type="search" defaultValue={value} aria-label={label} placeholder={label} />
      <button className="mgr-secondary-button" type="submit">Tìm</button>
    </form>
  )
}

export function PageControls({ data, page, onPage }) {
  if (data.totalPages < 2) return null
  return (
    <nav className="mgr-list-tools mgr-pagination" aria-label="Phân trang">
      <button className="mgr-secondary-button" type="button" disabled={page === 0} onClick={() => onPage(page - 1)}><VetIcon name="chevronLeft" />Trước</button>
      <span aria-live="polite">Trang {page + 1} / {data.totalPages}</span>
      <button className="mgr-secondary-button" type="button" disabled={page + 1 >= data.totalPages} onClick={() => onPage(page + 1)}>Sau<VetIcon name="chevronRight" /></button>
    </nav>
  )
}
