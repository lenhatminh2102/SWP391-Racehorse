import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import { DashboardHeading } from '../../../layouts/DashboardShell.jsx'
import OwnerLayout from '../OwnerLayout.jsx'

export default function Notes({ user }) {
  const { horses, loading, error } = useOwnerHorses()

  return (
    <OwnerLayout user={user} page="notes" horseCount={horses.length}>
      <div className="dashboard-overview">
        <DashboardHeading title="Ghi chú" description="Nhận xét và thông tin liên quan đến hồ sơ ngựa của bạn." />

        <section className="owner-empty-state" aria-live="polite">
          {loading ? <p>Đang tải hồ sơ ngựa…</p>
            : error ? <p role="alert">{error}</p>
              : horses.length === 0 ? <><h2>Chưa có hồ sơ ngựa</h2><a className="owner-primary-button" href="/owner/horses">Mở Ngựa của tôi</a></>
                : <><h2>Chưa thể xem ghi chú tại đây</h2><a className="owner-secondary-button" href="/owner/health">Xem lịch sử khám</a></>}
        </section>
      </div>
    </OwnerLayout>
  )
}
