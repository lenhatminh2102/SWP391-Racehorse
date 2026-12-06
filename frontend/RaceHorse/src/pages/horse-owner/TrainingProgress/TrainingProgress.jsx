import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import OwnerLayout from '../OwnerLayout.jsx'

export default function TrainingProgress({ user }) {
  const { horses, loading, error } = useOwnerHorses()

  return (
    <OwnerLayout user={user} page="schedule" horseCount={horses.length}>
      <section className="owner-page-heading">
        <div>
          <p className="owner-eyebrow">KẾ HOẠCH HUẤN LUYỆN</p>
          <h1>Lịch huấn luyện</h1>
          <p className="owner-page-subtitle">Lịch tập và chăm sóc của những ngựa thuộc quyền sở hữu.</p>
        </div>
      </section>

      <section className="owner-section owner-empty-state" aria-live="polite">
        {loading ? <><h2>Đang tải hồ sơ ngựa</h2><p>Đang đồng bộ với câu lạc bộ.</p></>
          : error ? <><h2>Không tải được dữ liệu</h2><p>{error}</p></>
            : horses.length === 0 ? <><h2>Chưa có hồ sơ ngựa</h2><p>Thêm ngựa vào hồ sơ để bắt đầu theo dõi cùng câu lạc bộ.</p><a className="owner-primary-button" href="/owner/horses">Mở Ngựa của tôi</a></>
              : <><h2>BE chưa có API lịch huấn luyện cho chủ ngựa</h2><p>Hồ sơ ngựa của bạn đã được đồng bộ. Lịch tập sẽ hiển thị tại đây khi backend có endpoint tương ứng.</p></>}
      </section>
    </OwnerLayout>
  )
}
