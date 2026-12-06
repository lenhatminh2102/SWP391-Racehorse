import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import OwnerLayout from '../OwnerLayout.jsx'

export default function Notes({ user }) {
  const { horses, loading, error } = useOwnerHorses()

  return (
    <OwnerLayout user={user} page="notes" horseCount={horses.length}>
      <section className="owner-page-heading">
        <div>
          <p className="owner-eyebrow">CẬP NHẬT TỪ CÂU LẠC BỘ</p>
          <h1>Ghi chú</h1>
          <p className="owner-page-subtitle">Nhận xét và thông tin liên quan đến hồ sơ ngựa của bạn.</p>
        </div>
      </section>

      <section className="owner-section owner-empty-state" aria-live="polite">
        {loading ? <><h2>Đang tải hồ sơ ngựa</h2><p>Đang đồng bộ với câu lạc bộ.</p></>
          : error ? <><h2>Không tải được dữ liệu</h2><p>{error}</p></>
            : horses.length === 0 ? <><h2>Chưa có hồ sơ ngựa</h2><p>Thêm ngựa vào hồ sơ để bắt đầu theo dõi với câu lạc bộ.</p><a className="owner-primary-button" href="/owner/horses">Mở Ngựa của tôi</a></>
              : <><h2>BE chưa có API ghi chú dành cho chủ ngựa</h2><p>Hồ sơ ngựa đã được đồng bộ. Ghi chú của huấn luyện viên và bác sĩ thú y sẽ hiển thị tại đây khi backend cung cấp endpoint tương ứng.</p></>}
      </section>
    </OwnerLayout>
  )
}
