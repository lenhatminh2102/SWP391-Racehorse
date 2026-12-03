import { useEffect, useMemo, useState } from 'react'
import { createOwnerHorseId, getOwnerHorses, saveOwnerHorses } from '../../../../demo/ownerData.js'
import OwnerLayout, { HealthBadge } from '../OwnerLayout.jsx'

const emptyForm = { name: '', breed: 'Thoroughbred', age: '', gender: 'Ngựa cái', weight: '' }

function HorseIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></svg>
}

export default function MyHorses({ user }) {
  const [horses, setHorses] = useState(getOwnerHorses)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [isAddingHorse, setIsAddingHorse] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!isAddingHorse) return undefined

    function closeOnEscape(event) {
      if (event.key === 'Escape') setIsAddingHorse(false)
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isAddingHorse])

  const visibleHorses = useMemo(() => horses.filter((horse) => {
    const matchesSearch = `${horse.name} ${horse.id} ${horse.breed}`.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi'))
    const matchesFilter = filter === 'all'
      || (filter === 'ready' && horse.tone === 'ready')
      || (filter === 'watch' && horse.tone === 'watch')
      || (filter === 'pending' && horse.tone === 'pending')
    return matchesSearch && matchesFilter
  }), [filter, horses, search])

  function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setNotice('')

    const age = Number(form.age)
    const weight = Number(form.weight)
    if (!Number.isFinite(age) || age < 1 || age > 30 || !Number.isFinite(weight) || weight <= 0) {
      setFormError('Vui lòng nhập tuổi từ 1–30 và cân nặng lớn hơn 0.')
      return
    }

    const nextHorses = [
      ...horses,
      {
        id: createOwnerHorseId(horses),
        name: form.name.trim(),
        breed: form.breed,
        age: `${age} tuổi`,
        gender: form.gender,
        status: 'Chờ đánh giá',
        tone: 'pending',
        weight,
        change: 'Mới cập nhật',
        note: 'Chờ câu lạc bộ đánh giá sức khỏe',
      },
    ]

    const saved = saveOwnerHorses(nextHorses)
    setHorses(nextHorses)
    setForm(emptyForm)
    setIsAddingHorse(false)
    setNotice(saved ? 'Đã thêm ngựa vào danh sách trình diễn.' : 'Đã thêm ngựa tạm thời. Trình duyệt hiện không cho phép lưu dữ liệu.')
  }

  return (
    <OwnerLayout user={user} page="horses">
      <section className="owner-page-heading">
        <div>
          <p className="owner-eyebrow">HỒ SƠ SỞ HỮU</p>
          <h1>Ngựa của tôi</h1>
          <p className="owner-page-subtitle">Xem hồ sơ, cân nặng và trạng thái mới nhất của các chiến mã.</p>
        </div>
        <button className="owner-primary-button" type="button" onClick={() => { setIsAddingHorse(true); setNotice('') }}>
          <span aria-hidden="true">＋</span> Thêm ngựa
        </button>
      </section>

      {notice && <p className="owner-inline-notice" role="status">{notice}</p>}

      <section className="owner-section owner-horses-page" aria-labelledby="owner-horses-heading">
        <div className="owner-section-heading owner-horses-toolbar">
          <div><p className="owner-eyebrow">DANH SÁCH NGỰA</p><h2 id="owner-horses-heading">{horses.length} hồ sơ</h2></div>
          <div className="owner-horse-controls">
            <label className="owner-search"><span className="owner-sr-only">Tìm ngựa</span><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm theo tên, mã, giống..." /></label>
            <label className="owner-filter"><span className="owner-sr-only">Lọc trạng thái</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">Tất cả trạng thái</option><option value="ready">Sẵn sàng</option><option value="watch">Cần theo dõi</option><option value="pending">Chờ đánh giá</option></select></label>
          </div>
        </div>

        {visibleHorses.length ? (
          <div className="owner-horses-grid">
            {visibleHorses.map((horse, index) => (
              <article className="owner-horse-page-card" key={horse.id}>
                <div className={`owner-horse-page-art owner-horse-avatar-${(index % 3) + 1}`}><HorseIcon /><span>{horse.id}</span></div>
                <div className="owner-horse-page-body">
                  <div className="owner-horse-page-title"><div><h3>{horse.name}</h3><p>{horse.breed} <span>·</span> {horse.age} <span>·</span> {horse.gender}</p></div><HealthBadge tone={horse.tone}>{horse.status}</HealthBadge></div>
                  <div className="owner-horse-page-stats"><div><span>Cân nặng gần nhất</span><strong>{horse.weight} <small>kg</small></strong></div><div><span>Cập nhật</span><strong>{horse.change}</strong></div></div>
                  <p className="owner-horse-page-note">{horse.note}</p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="owner-empty-state"><span aria-hidden="true"><HorseIcon /></span><h3>Không tìm thấy hồ sơ phù hợp</h3><p>Thử từ khóa khác hoặc đổi bộ lọc trạng thái.</p></div>
        )}
      </section>

      {isAddingHorse && (
        <div className="owner-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsAddingHorse(false) }}>
          <section className="owner-modal" role="dialog" aria-modal="true" aria-labelledby="owner-add-horse-title">
            <div className="owner-modal-heading"><div><p className="owner-eyebrow">HỒ SƠ MỚI</p><h2 id="owner-add-horse-title">Thêm ngựa</h2></div><button type="button" className="owner-modal-close" onClick={() => setIsAddingHorse(false)} aria-label="Đóng">×</button></div>
            <p className="owner-modal-intro">Nhập thông tin cơ bản. Câu lạc bộ sẽ đánh giá trạng thái sức khỏe sau khi tiếp nhận hồ sơ.</p>
            <form className="owner-horse-form" onSubmit={handleSubmit}>
              <label className="owner-form-field owner-form-field-wide"><span>Tên ngựa</span><input autoFocus name="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Nhập tên ngựa" required maxLength={60} /></label>
              <label className="owner-form-field"><span>Giống</span><select value={form.breed} onChange={(event) => setForm({ ...form, breed: event.target.value })}><option>Thoroughbred</option><option>Arabian</option><option>Quarter Horse</option><option>Khác</option></select></label>
              <label className="owner-form-field"><span>Tuổi</span><input type="number" min="1" max="30" step="1" value={form.age} onChange={(event) => setForm({ ...form, age: event.target.value })} placeholder="Ví dụ: 5" required /></label>
              <label className="owner-form-field"><span>Giới tính</span><select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })}><option>Ngựa cái</option><option>Ngựa đực</option></select></label>
              <label className="owner-form-field"><span>Cân nặng (kg)</span><input type="number" min="1" max="1200" step="0.1" value={form.weight} onChange={(event) => setForm({ ...form, weight: event.target.value })} placeholder="Ví dụ: 500" required /></label>
              {formError && <p className="owner-form-error" role="alert">{formError}</p>}
              <div className="owner-modal-actions"><button className="owner-secondary-button" type="button" onClick={() => setIsAddingHorse(false)}>Hủy</button><button className="owner-primary-button" type="submit">Lưu hồ sơ</button></div>
            </form>
            <p className="owner-modal-footnote">Đây là thao tác trên dữ liệu demo của trình duyệt, chưa gửi hồ sơ đến câu lạc bộ.</p>
          </section>
        </div>
      )}
    </OwnerLayout>
  )
}
