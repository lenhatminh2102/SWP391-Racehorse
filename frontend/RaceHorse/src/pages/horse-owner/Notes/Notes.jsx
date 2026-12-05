import { useMemo, useState } from 'react'
import { getOwnerHorses, ownerNotes } from '../../../../demo/ownerData.js'
import OwnerLayout from '../OwnerLayout.jsx'

export default function Notes({ user }) {
  const horses = getOwnerHorses()
  const [horseFilter, setHorseFilter] = useState('all')
  const notes = useMemo(() => ownerNotes.filter((note) => horseFilter === 'all' || note.horse === horseFilter), [horseFilter])

  return (
    <OwnerLayout user={user} page="notes">
      <section className="owner-page-heading">
        <div><p className="owner-eyebrow">CẬP NHẬT TỪ CÂU LẠC BỘ</p><h1>Ghi chú</h1><p className="owner-page-subtitle">Nhận xét và thông tin được huấn luyện viên, bác sĩ thú y ghi lại.</p></div>
        <label className="owner-filter"><span className="owner-sr-only">Lọc ghi chú theo ngựa</span><select value={horseFilter} onChange={(event) => setHorseFilter(event.target.value)}><option value="all">Tất cả ngựa</option>{horses.map((horse) => <option value={horse.name} key={horse.id}>{horse.name}</option>)}</select></label>
      </section>

      <section className="owner-section owner-notes-page" aria-label="Danh sách ghi chú">
        {notes.length ? <div className="owner-note-list">{notes.map((note) => <article className="owner-note-card" key={note.id}><div className={`owner-update-avatar ${note.role === 'Thú y' ? 'is-vet' : ''}`} aria-hidden="true">{note.initials}</div><div className="owner-note-main"><div className="owner-note-heading"><div><span className="owner-note-role">{note.role}</span><h2>{note.name}</h2></div><time>{note.time}</time></div><p className="owner-note-horse">Liên quan đến <strong>{note.horse}</strong></p><p className="owner-note-text">{note.text}</p></div></article>)}</div> : <div className="owner-empty-state"><h3>Chưa có ghi chú</h3><p>Ghi chú mới từ đội ngũ sẽ xuất hiện ở đây.</p></div>}
      </section>
    </OwnerLayout>
  )
}
