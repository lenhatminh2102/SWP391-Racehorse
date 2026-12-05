import { useState } from 'react'
import { calculateHorseAge } from '../../../../demo/ownerData.js'
import { formatVetDate, healthStatuses } from '../../../../demo/vetData.js'
import { VetDialog, VetIcon, VetPagination } from '../../../components/ui/VetControls.jsx'
import { HorseSelect, RecordActions, RecordDeleteDialog, RecordDialog } from '../../../features/health/ClinicalRecordControls.jsx'
import { getRecordPage, orderByDate, recordPageSize, saveRecord, useHorseFilter } from '../../../features/health/clinicalRecords.js'
import { paginateVet } from '../../../utils/vetPagination.js'
import HorseAnatomy from '../InjuryMap/HorseAnatomy.jsx'
import { injuryRegions } from '../InjuryMap/horseAnatomy.js'
import TrainingLocks from '../TrainingLocks/TrainingLocks.jsx'
import './HealthRecords.css'

const examFields = [
  { name: 'diagnosis', label: 'Chẩn đoán chi tiết', type: 'textarea' },
  { name: 'treatment', label: 'Phác đồ điều trị', type: 'textarea' },
]

const injuryFields = [{ name: 'notes', label: 'Ghi chú và diễn biến hồi phục', type: 'textarea' }]

function HorseBasics({ horse, today }) {
  const age = calculateHorseAge(horse.dateOfBirth, today)
  const fields = [
    ['Giống', horse.breed],
    ['Giới tính', horse.gender],
    ['Ngày sinh', age !== null && <time dateTime={horse.dateOfBirth}>{formatVetDate(horse.dateOfBirth)}</time>],
    ['Tuổi', age === null ? horse.age : `${age} tuổi`],
    ['Màu lông', horse.color],
    ['Chiều cao', horse.height > 0 && `${horse.height} cm`],
    ['Cân nặng', horse.weight > 0 && `${horse.weight} kg`],
    ['Khu chuồng', horse.stable],
  ]

  return (
    <section className="vet-record-basics" aria-labelledby="vet-horse-basics-title">
      <h3 id="vet-horse-basics-title">Thông tin cơ bản</h3>
      <dl>
        {fields.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value || 'Chưa cập nhật'}</dd></div>
        ))}
      </dl>
    </section>
  )
}

function StatusDialog({ horse, update, onClose }) {
  const [failedToSave, setFailedToSave] = useState(false)

  function submit(event) {
    event.preventDefault()
    const status = new FormData(event.currentTarget).get('status')
    if (update((current) => ({ ...current, statuses: { ...current.statuses, [horse.id]: status } }))) {
      onClose()
    } else {
      setFailedToSave(true)
    }
  }

  return (
    <VetDialog title="Cập nhật trạng thái sức khỏe" onClose={onClose}>
      <form className="vet-record-form" onSubmit={submit}>
        <p>{horse.name} / {horse.id}</p>
        <label className="vet-field">
          <span>Trạng thái sức khỏe</span>
          <select name="status" defaultValue={horse.status} required>
            {Object.entries(healthStatuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {failedToSave && <p className="vet-record-error" role="alert">Không lưu được trạng thái. Hãy bật lưu trữ trong trình duyệt và thử lại.</p>}
        <div className="vet-actions vet-record-form-actions">
          <button className="vet-button" type="button" onClick={onClose}>Hủy</button>
          <button className="vet-button vet-primary" type="submit">Lưu trạng thái</button>
        </div>
      </form>
    </VetDialog>
  )
}

export default function HealthRecords({ data, horses, update, today }) {
  const preferredHorse = horses.find((horse) => horse.status === 'injured') || horses[0]
  const [horseId, changeHorse] = useHorseFilter(horses, preferredHorse?.id || '')
  const [editor, setEditor] = useState(null)
  const [removal, setRemoval] = useState(null)
  const [statusHorseId, setStatusHorseId] = useState('')
  const [examPage, setExamPage] = useState(1)
  const [injuryPage, setInjuryPage] = useState(1)
  const horse = horses.find((item) => item.id === horseId) || preferredHorse
  const statusHorse = horses.find((item) => item.id === statusHorseId)
  const exams = orderByDate(data.exams.filter((exam) => exam.horseId === horse?.id))
  const injuries = orderByDate(data.injuries.filter((injury) => injury.horseId === horse?.id))
  const examPagination = paginateVet(exams, examPage, recordPageSize)
  const injuryPagination = paginateVet(injuries, injuryPage, recordPageSize)
  const isInjury = editor?.collection === 'injuries'

  function selectHorse(nextHorseId) {
    changeHorse(nextHorseId)
    setExamPage(1)
    setInjuryPage(1)
  }

  function openExam(record) {
    setEditor({ collection: 'exams', record })
  }

  function openInjury(region) {
    setEditor({ collection: 'injuries', record: { horseId: horse.id, region } })
  }

  return (
    <>
      <section className="vet-heading">
        <div>
          <h1>Hồ sơ sức khỏe</h1>
          <p>Ghi nhận lần khám, phác đồ điều trị và diễn biến chấn thương của từng ngựa.</p>
        </div>
        <button className="vet-button vet-primary" type="button" disabled={!horse} onClick={() => openExam({ horseId: horse.id })}>
          <VetIcon name="plus" /> Ghi nhận lần khám
        </button>
      </section>

      {horse ? (
        <>
          <section className="vet-panel vet-record-identity" aria-label="Hồ sơ ngựa">
            <div className="vet-record-identity-name">
              {horse.photo
                ? <img className="vet-record-horse-photo" src={horse.photo} alt={`Ảnh của ${horse.name}`} width="54" height="54" />
                : <div className="vet-record-horse-icon"><VetIcon name="horse" /></div>}
              <div>
                <h2>{horse.name}</h2>
                <p>{horse.id} / {horse.stall ? `Ô ${horse.stall}` : horse.stable}</p>
              </div>
              <span className="vet-badge" data-tone={horse.status}>{healthStatuses[horse.status]}</span>
            </div>
            <div className="vet-actions vet-record-identity-actions">
              <HorseSelect horses={horses} selected={horse.id} onChange={selectHorse} />
              <button className="vet-button" type="button" onClick={() => setStatusHorseId(horse.id)}>Cập nhật trạng thái</button>
            </div>
            <HorseBasics horse={horse} today={today} />
          </section>

          <TrainingLocks key={horse.id} data={data} horse={horse} update={update} today={today} />

          <div className="vet-record-grid">
            <section className="vet-panel vet-record-panel" aria-labelledby="vet-exam-title">
              <div className="vet-record-panel-head">
                <h2 id="vet-exam-title">Lịch sử khám</h2>
                <a className="vet-button" href={`/medical/prescriptions?horse=${encodeURIComponent(horse.id)}`}>Xem đơn thuốc <VetIcon name="arrowRight" /></a>
              </div>
              {exams.length ? (
                <>
                  <ol className="vet-record-list">
                    {examPagination.items.map((exam) => (
                      <li key={exam.id}>
                        <div className="vet-record-row-head">
                          <time dateTime={exam.date}>{formatVetDate(exam.date)}</time>
                          <RecordActions collection="exams" onEdit={() => openExam(exam)} onDelete={() => setRemoval({ collection: 'exams', record: exam })} />
                        </div>
                        <dl className="vet-exam-detail">
                          <div><dt>Chẩn đoán</dt><dd>{exam.diagnosis}</dd></div>
                          <div><dt>Phác đồ điều trị</dt><dd>{exam.treatment}</dd></div>
                          <div><dt>Ngày hẹn tái khám</dt><dd>{exam.followUpDate ? <time dateTime={exam.followUpDate}>{formatVetDate(exam.followUpDate)}</time> : 'Chưa đặt'}</dd></div>
                        </dl>
                      </li>
                    ))}
                  </ol>
                  <VetPagination page={examPagination.page} totalPages={examPagination.totalPages} onPage={setExamPage} label="Phân trang lần khám" />
                </>
              ) : <p className="vet-empty">Chưa có lần khám nào cho {horse.name}.</p>}
            </section>

            <section className="vet-panel vet-record-panel" aria-labelledby="vet-injury-title">
              <div className="vet-record-panel-head"><h2 id="vet-injury-title">Vị trí chấn thương</h2></div>
              <HorseAnatomy key={horse.id} injuries={injuries} onMark={openInjury} />
              <div className="vet-injury-history">
                <h3>Diễn biến hồi phục</h3>
                {injuries.length ? (
                  <>
                    <ol className="vet-record-list">
                      {injuryPagination.items.map((injury) => (
                        <li key={injury.id}>
                          <div className="vet-injury-row-head">
                            <strong>{injuryRegions[injury.region]?.label || injury.region}</strong>
                            <time dateTime={injury.date}>{formatVetDate(injury.date)}</time>
                            <RecordActions
                              collection="injuries"
                              onEdit={() => setEditor({ collection: 'injuries', record: injury })}
                              onDelete={() => setRemoval({ collection: 'injuries', record: injury })}
                            />
                          </div>
                          <p>{injury.notes}</p>
                        </li>
                      ))}
                    </ol>
                    <VetPagination page={injuryPagination.page} totalPages={injuryPagination.totalPages} onPage={setInjuryPage} label="Phân trang chấn thương" />
                  </>
                ) : <p className="vet-record-muted">Chọn vị trí trên mô hình để ghi nhận chấn thương.</p>}
              </div>
            </section>
          </div>
        </>
      ) : <p className="vet-panel vet-empty">Chưa có ngựa trong danh sách chăm sóc.</p>}

      {statusHorse && (
        <StatusDialog horse={statusHorse} update={update} onClose={() => setStatusHorseId('')} />
      )}
      {editor && (
        <RecordDialog
          title={`${editor.record.id ? 'Chỉnh sửa' : 'Ghi nhận'} ${isInjury ? 'chấn thương' : 'lần khám'}`}
          fields={isInjury ? injuryFields : examFields}
          record={editor.record}
          horses={horses}
          today={today}
          followUp={!isInjury}
          regions={isInjury ? injuryRegions : undefined}
          onClose={() => setEditor(null)}
          onSave={(record) => {
            if (!saveRecord(update, editor.collection, record, editor.record)) return false
            if (horse?.id !== record.horseId) selectHorse(record.horseId)
            const nextPage = getRecordPage(data[editor.collection], record, record.horseId)
            if (isInjury) setInjuryPage(nextPage)
            else setExamPage(nextPage)
            setEditor(null)
            return true
          }}
        />
      )}
      {removal && <RecordDeleteDialog {...removal} update={update} onClose={() => setRemoval(null)} />}
    </>
  )
}
