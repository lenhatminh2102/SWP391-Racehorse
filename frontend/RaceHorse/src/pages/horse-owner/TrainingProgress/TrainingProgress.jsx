import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import OwnerLayout from '../OwnerLayout.jsx'

export default function TrainingProgress({ user }) {
  const { horses, loading, error } = useOwnerHorses()

  return (
    <OwnerLayout user={user} page="training" horseCount={horses.length}>
      <div className="dashboard-overview">
        <DashboardHeading title="Lịch huấn luyện" description="Theo dõi lịch tập và chăm sóc ngựa của bạn." />

        <section className="owner-empty-state" aria-live="polite">
          {loading ? <p>Đang tải hồ sơ ngựa…</p>
            : error ? <p role="alert">{error}</p>
              : horses.length === 0 ? <><h2>Chưa có hồ sơ ngựa</h2><a className="owner-primary-button" href="/owner/horses">Mở Ngựa của tôi</a></>
                : <><h2>Kế hoạch huấn luyện</h2><a className="owner-secondary-button" href="/owner/training?view=plans">Xem kế hoạch</a></>}
        </section>
      </div>
    </OwnerLayout>
  )
}
