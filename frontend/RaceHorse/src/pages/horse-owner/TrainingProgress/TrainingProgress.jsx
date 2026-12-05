import { useMemo, useState } from 'react'
import { getOwnerHorses, ownerSessions } from '../../../../demo/ownerData.js'
import OwnerLayout from '../OwnerLayout.jsx'

export default function TrainingProgress({ user }) {
  const horses = getOwnerHorses()
  const [horseFilter, setHorseFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const filteredSessions = useMemo(() => ownerSessions.filter((session) => {
    return (horseFilter === 'all' || session.horse === horseFilter)
      && (typeFilter === 'all' || session.type === typeFilter)
  }), [horseFilter, typeFilter])

  return (
    <OwnerLayout user={user} page="schedule">
      <section className="owner-page-heading">
        <div><p className="owner-eyebrow">KẾ HOẠCH TUẦN NÀY</p><h1>Lịch huấn luyện</h1><p className="owner-page-subtitle">Lịch tập và chăm sóc sắp tới của các ngựa thuộc sở hữu của bạn.</p></div>
        <div className="owner-demo-chip"><span /> Lịch trình trình diễn</div>
      </section>

      <section className="owner-section owner-schedule-page" aria-labelledby="owner-schedule-page-title">
        <div className="owner-section-heading owner-horses-toolbar"><div><p className="owner-eyebrow">03–09 THÁNG 12, 2026</p><h2 id="owner-schedule-page-title">Lịch sắp tới</h2></div><div className="owner-horse-controls"><label className="owner-filter"><span className="owner-sr-only">Lọc theo ngựa</span><select value={horseFilter} onChange={(event) => setHorseFilter(event.target.value)}><option value="all">Tất cả ngựa</option>{horses.map((horse) => <option value={horse.name} key={horse.id}>{horse.name}</option>)}</select></label><label className="owner-filter"><span className="owner-sr-only">Lọc loại lịch</span><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="all">Tất cả hoạt động</option><option>Huấn luyện</option><option>Chăm sóc</option></select></label></div></div>
        {filteredSessions.length ? <div className="owner-schedule-list">{filteredSessions.map((session) => <article className="owner-schedule-row" key={`${session.day}-${session.time}-${session.horse}`}><div className="owner-session-date"><strong>{session.day}</strong><span>{session.month}</span></div><div className="owner-schedule-time">{session.time}</div><div className="owner-schedule-info"><span className={`owner-schedule-type ${session.type === 'Chăm sóc' ? 'is-care' : ''}`}>{session.type}</span><h3>{session.title}</h3><p>{session.horse} <span>·</span> {session.detail}</p></div></article>)}</div> : <div className="owner-empty-state"><h3>Không có lịch phù hợp</h3><p>Thử thay đổi bộ lọc để xem các hoạt động khác.</p></div>}
      </section>
    </OwnerLayout>
  )
}
