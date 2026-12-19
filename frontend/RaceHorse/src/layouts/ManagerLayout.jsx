import DashboardShell from './DashboardShell.jsx'
import { getStaffProfilePath } from '../routes/workspaceRoutes.js'
import AdmissionNotifications from '../components/common/AdmissionNotifications.jsx'
import './ManagerLayout.css'

const sections = [
  {
    title: 'Câu lạc bộ',
    links: [
      { id: 'dashboard', href: '/manager/dashboard', label: 'Tổng quan', icon: 'grid' },
      { id: 'horses', href: '/manager/horses', label: 'Đàn ngựa', icon: 'horse' },
      { id: 'stalls', href: '/manager/stalls', label: 'Chuồng trại', icon: 'box' },
      { id: 'grooms', href: '/manager/grooms', label: 'Phân công Groom', icon: 'users' },
      { id: 'training', href: '/manager/training', label: 'Huấn luyện', icon: 'activity' },
      { id: 'daily', href: '/manager/daily', label: 'Chăm sóc và dinh dưỡng', icon: 'list' },
      { id: 'races', href: '/manager/races', label: 'Giải đua', icon: 'horse' },
      { id: 'health', href: '/manager/health', label: 'Giám sát sức khỏe', icon: 'heart' },
      { id: 'incidents', href: '/manager/incidents', label: 'Sự cố chuồng trại', icon: 'list' },
      { id: 'routine', href: '/manager/routine', label: 'Kế hoạch khám', icon: 'calendar' },
      { id: 'vet-shifts', href: '/manager/vet-shifts', label: 'Lịch trực thú y', icon: 'calendar' },
      { id: 'groom-leaves', href: '/manager/groom-leaves', label: 'Groom nghỉ và trực thay', icon: 'users' },
    ],
  },
  {
    title: 'Quản trị',
    links: [
      { id: 'medical-care', href: '/manager/settings/medical-care', label: 'Cài đặt y tế', icon: 'heart' },
      { id: 'inventory', href: '/manager/inventory', label: 'Kho vật tư', icon: 'box' },
      { id: 'finance', href: '/manager/finance', label: 'Chi phí theo ngựa', icon: 'chart' },
      { id: 'package-fees', href: '/manager/package-fees', label: 'Phí gói', icon: 'list' },
      { id: 'staff', href: '/manager/staff', label: 'Nhân sự', icon: 'users' },
      { id: 'access', href: '/manager/access', label: 'Phân quyền', icon: 'shield' },
    ],
  },
]

function Icon({ name }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    horse: <><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></>,
    heart: <path d="M20.8 8.8c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10A4.8 4.8 0 0 1 12 6.3a4.8 4.8 0 0 1 8.8 2.5Z" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    box: <><path d="m21 8-9-5-9 5v8l9 5 9-5z" /><path d="m3.3 7.7 8.7 5 8.7-5M12 22V13" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
    chart: <><path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-5 5" /></>,
    list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

export { Icon as ManagerIcon }

const navigation = sections.flatMap(({ title, links }) => links.map(({ id, ...link }, index) => ({
  ...link, key: id, group: index === 0 ? title : undefined,
})))

export default function ManagerLayout({ user, token, page, children }) {
  const name = user.fullName?.trim() || user.roleName || 'Quản lý'
  const actions = (
    <div className="manager-account">
      {token && <AdmissionNotifications token={token} role={user.role} />}
      <a className="account-profile-link" href={getStaffProfilePath(user.role)} aria-label={`Hồ sơ cá nhân · ${name}`} aria-current={page === 'profile' ? 'page' : undefined}>
        <span className="manager-avatar" aria-hidden="true">{name.slice(0, 1).toLocaleUpperCase('vi')}</span>
        <span className="manager-account-copy"><b>{name}</b><small>{user.roleName}</small></span>
      </a>
    </div>
  )

  return <DashboardShell className="manager-app" role="Quản lý câu lạc bộ" home="/manager/dashboard"
    navigation={navigation} page={page} mainId="manager-main" actions={actions} iconComponent={Icon}>
    <div className="manager-content">{children}</div>
  </DashboardShell>
}
