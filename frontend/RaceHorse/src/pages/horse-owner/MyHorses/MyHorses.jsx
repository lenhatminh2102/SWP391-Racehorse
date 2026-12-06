import { useEffect, useMemo, useRef, useState } from 'react'
import { calculateHorseAge, getOwnerToday } from '../../../../demo/ownerData.js'
import { createOwnerHorse, mapOwnerHorse, submitOwnerHorse, updateOwnerHorse, uploadOwnerHorsePhoto } from '../../../../api/ownerService.js'
import useOwnerHorses from '../../../hooks/useOwnerHorses.js'
import OwnerLayout, { HealthBadge } from '../OwnerLayout.jsx'
import './MyHorses.css'

const emptyForm = { name: '', photo: '', breed: 'THOROUGHBRED', dateOfBirth: '', gender: 'FEMALE', color: '', weight: '', medicalHistory: '' }
const birthDateFormatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' })

function HorseIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9" /><path d="M8 9 5 7l1-3 4 2M14 8l2-3 3 1-1 4M10 11h.01" /></svg>
}

export default function MyHorses({ user }) {
  const { horses, setHorses, loading: horsesLoading, error: horsesError, setError: setHorsesError, refresh } = useOwnerHorses()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [isAddingHorse, setIsAddingHorse] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [isReadingPhoto, setIsReadingPhoto] = useState(false)
  const [notice, setNotice] = useState('')
  const [isSavingHorse, setIsSavingHorse] = useState(false)
  const [pendingHorse, setPendingHorse] = useState(null)
  const dialogRef = useRef(null)
  const photoRequest = useRef(0)
  const age = calculateHorseAge(form.dateOfBirth)

  useEffect(() => {
    if (!isAddingHorse) return undefined

    const dialog = dialogRef.current
    dialog.showModal()
    dialog.querySelector('input[name="name"]').focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      photoRequest.current += 1
      dialog.close()
      document.body.style.overflow = previousOverflow
    }
  }, [isAddingHorse])

  function openAddHorse() {
    setPendingHorse(null)
    setForm(emptyForm)
    setFormError('')
    setPhotoError('')
    setIsReadingPhoto(false)
    setNotice('')
    setIsAddingHorse(true)
  }

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const request = ++photoRequest.current
    setPhotoError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setPhotoError('Chọn ảnh JPEG, PNG hoặc WebP có dung lượng tối đa 5 MB.')
      return
    }

    setIsReadingPhoto(true)
    try {
      const image = await createImageBitmap(file)
      const scale = Math.min(1, 960 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const context = canvas.getContext('2d')
      if (!context) {
        image.close()
        throw new Error('Không thể xử lý ảnh.')
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      image.close()
      const photo = canvas.toDataURL('image/webp', 0.82)
      if (request === photoRequest.current) setForm((current) => ({ ...current, photo }))
    } catch {
      if (request === photoRequest.current) setPhotoError('Không đọc được ảnh. Vui lòng chọn một ảnh khác.')
    } finally {
      if (request === photoRequest.current) setIsReadingPhoto(false)
    }
  }

  const visibleHorses = useMemo(() => horses.filter((horse) => {
    const matchesSearch = `${horse.name} ${horse.id} ${horse.breed}`.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi'))
    const matchesFilter = filter === 'all'
      || (filter === 'ready' && horse.tone === 'ready')
      || (filter === 'watch' && horse.tone === 'watch')
      || (filter === 'pending' && horse.tone === 'pending')
    return matchesSearch && matchesFilter
  }), [filter, horses, search])

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setNotice('')

    if (isReadingPhoto || photoError || isSavingHorse) return
    if (!form.name.trim() || !form.color.trim()) {
      setFormError('Vui lòng nhập tên ngựa và màu lông.')
      return
    }
    if (age === null) {
      setFormError('Vui lòng chọn ngày sinh hợp lệ, không sau hôm nay.')
      return
    }
    const weight = Number(form.weight)
    if (!Number.isFinite(weight) || weight <= 0) {
      setFormError('Cân nặng phải là số lớn hơn 0.')
      return
    }
    if (!form.photo) {
      setFormError('BE yêu cầu tải ảnh ngựa lên trước khi gửi hồ sơ duyệt.')
      return
    }

    setIsSavingHorse(true)
    try {
      let draft = pendingHorse
      if (draft) {
        draft = await updateOwnerHorse(draft.id, form)
        setPendingHorse(draft)
      } else {
        draft = await createOwnerHorse(form)
        setPendingHorse(draft)
      }

      const photoBlob = await fetch(form.photo).then((response) => response.blob())
      const photoFile = new File([photoBlob], 'horse-photo.webp', { type: photoBlob.type || 'image/webp' })
      await uploadOwnerHorsePhoto(draft.id, photoFile)
      const submitted = await submitOwnerHorse(draft.id)
      const savedHorse = mapOwnerHorse(submitted)
      setHorses((current) => [savedHorse, ...current.filter((horse) => horse.apiId !== savedHorse.apiId)])
      setPendingHorse(null)
      setForm(emptyForm)
      setIsAddingHorse(false)
      setNotice('Đã gửi hồ sơ ngựa đến câu lạc bộ để duyệt.')
      refresh().catch(() => {})
    } catch (submitError) {
      setFormError(submitError instanceof Error ? submitError.message : 'Không lưu được hồ sơ. Vui lòng thử lại.')
      if (pendingHorse) setHorsesError(submitError.message)
    } finally {
      setIsSavingHorse(false)
    }
  }

  return (
    <OwnerLayout user={user} page="horses" horseCount={horses.length}>
      <section className="owner-page-heading">
        <div>
          <p className="owner-eyebrow">HỒ SƠ SỞ HỮU</p>
          <h1>Ngựa của tôi</h1>
          <p className="owner-page-subtitle">Xem hồ sơ, cân nặng và trạng thái mới nhất của các chiến mã.</p>
        </div>
        <button className="owner-primary-button" type="button" onClick={openAddHorse}>
          <span aria-hidden="true">＋</span> Thêm ngựa
        </button>
      </section>

      {notice && <p className="owner-inline-notice" role="status">{notice}</p>}
      {horsesError && <p className="owner-inline-notice" role="alert">{horsesError}</p>}
      {horsesLoading && <p className="owner-inline-notice" role="status">Đang tải hồ sơ từ BE…</p>}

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
                <div className={`owner-horse-page-art owner-horse-avatar-${(index % 3) + 1}${horse.photo ? ' owner-horse-page-art-photo' : ''}`}>
                  {horse.photo ? <img src={horse.photo} alt={`Ảnh đại diện của ${horse.name}`} loading="lazy" /> : <HorseIcon />}
                  <span>{horse.id}</span>
                </div>
                <div className="owner-horse-page-body">
                  <div className="owner-horse-page-title"><div><h3>{horse.name}</h3><p>{horse.breed} <span>·</span> {horse.age} <span>·</span> {horse.gender}</p></div><HealthBadge tone={horse.tone}>{horse.status}</HealthBadge></div>
                  <dl className="owner-horse-basic-info">
                    <div><dt>Ngày sinh</dt><dd>{calculateHorseAge(horse.dateOfBirth) === null ? 'Chưa cập nhật' : birthDateFormatter.format(new Date(`${horse.dateOfBirth}T00:00:00Z`))}</dd></div>
                    <div><dt>Màu lông</dt><dd>{horse.color || 'Chưa cập nhật'}</dd></div>
                    <div><dt>Hồ sơ đăng ký</dt><dd>{horse.registrationStatus}</dd></div>
                  </dl>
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
          <dialog ref={dialogRef} className="owner-modal owner-add-horse-modal" aria-labelledby="owner-add-horse-title" aria-describedby="owner-add-horse-intro" onCancel={() => setIsAddingHorse(false)}>
            <div className="owner-modal-heading"><div><p className="owner-eyebrow">HỒ SƠ MỚI</p><h2 id="owner-add-horse-title">Thêm ngựa</h2></div><button type="button" className="owner-modal-close" onClick={() => setIsAddingHorse(false)} aria-label="Đóng">×</button></div>
            <p className="owner-modal-intro" id="owner-add-horse-intro">Nhập thông tin cơ bản. Tuổi được tính tự động từ ngày sinh.</p>
            <form className="owner-horse-form" onSubmit={handleSubmit}>
              <div className="owner-photo-upload owner-form-field-wide">
                <div className="owner-photo-preview">{form.photo ? <img src={form.photo} alt="Ảnh ngựa đã chọn" /> : <HorseIcon />}</div>
                <div>
                  <label className="owner-form-field"><span>Ảnh đại diện</span><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} disabled={isReadingPhoto} aria-describedby="owner-photo-help owner-photo-error" aria-invalid={Boolean(photoError)} /></label>
                  <p id="owner-photo-help" className="owner-photo-help">JPEG, PNG hoặc WebP, tối đa 5 MB.</p>
                  {isReadingPhoto && <p className="owner-photo-help" role="status">Đang xử lý ảnh…</p>}
                  {(form.photo || photoError) && <button className="owner-photo-remove" type="button" onClick={() => { photoRequest.current += 1; setForm((current) => ({ ...current, photo: '' })); setPhotoError(''); setIsReadingPhoto(false) }}>Bỏ ảnh</button>}
                  <p id="owner-photo-error" className="owner-form-error" role={photoError ? 'alert' : undefined}>{photoError}</p>
                </div>
              </div>
              <label className="owner-form-field owner-form-field-wide"><span>Tên ngựa</span><input autoFocus name="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Nhập tên ngựa" required maxLength={60} /></label>
              <label className="owner-form-field"><span>Giống</span><select value={form.breed} onChange={(event) => setForm({ ...form, breed: event.target.value })}><option value="THOROUGHBRED">Thoroughbred</option><option value="ARABIAN">Arabian</option><option value="QUARTER_HORSE">Quarter Horse</option><option value="OTHER">Khác</option></select></label>
              <label className="owner-form-field"><span>Giới tính</span><select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })}><option value="FEMALE">Ngựa cái</option><option value="MALE">Ngựa đực</option><option value="GELDING">Ngựa thiến</option></select></label>
              <label className="owner-form-field"><span>Ngày sinh</span><input type="date" name="dateOfBirth" max={getOwnerToday()} value={form.dateOfBirth} onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })} required /></label>
              <label className="owner-form-field"><span>Tuổi (tự tính)</span><input value={age === null ? '' : `${age} tuổi`} placeholder="Chọn ngày sinh để tính tuổi" readOnly /></label>
              <label className="owner-form-field owner-form-field-wide"><span>Màu lông</span><input name="color" value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} placeholder="Ví dụ: Nâu hạt dẻ" required maxLength={60} /></label>
              <label className="owner-form-field"><span>Cân nặng (kg)</span><input type="number" name="weight" min="0.1" step="0.1" value={form.weight} onChange={(event) => setForm({ ...form, weight: event.target.value })} placeholder="Ví dụ: 500" required /></label>
              <label className="owner-form-field owner-form-field-wide"><span>Tiền sử sức khỏe (không bắt buộc)</span><textarea name="medicalHistory" value={form.medicalHistory} onChange={(event) => setForm({ ...form, medicalHistory: event.target.value })} maxLength={1000} rows={3} /></label>
              {formError && <p className="owner-form-error" role="alert">{formError}</p>}
              <div className="owner-modal-actions"><button className="owner-secondary-button" type="button" onClick={() => setIsAddingHorse(false)}>Hủy</button><button className="owner-primary-button" type="submit" disabled={isReadingPhoto || Boolean(photoError) || isSavingHorse}>{isSavingHorse ? 'Đang gửi…' : 'Gửi hồ sơ duyệt'}</button></div>
            </form>
            <p className="owner-modal-footnote">Ảnh và hồ sơ sẽ được gửi lên hệ thống để câu lạc bộ xét duyệt.</p>
          </dialog>
      )}
    </OwnerLayout>
  )
}
