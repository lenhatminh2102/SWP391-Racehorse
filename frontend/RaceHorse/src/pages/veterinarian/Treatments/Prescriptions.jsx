import { useState } from 'react'
import { getOwnerToday } from '../../../../demo/ownerData.js'
import { formatVetDate } from '../../../../demo/vetData.js'
import { VetIcon, VetPagination } from '../../../components/ui/VetControls.jsx'
import { HorseSelect, RecordActions, RecordDeleteDialog, RecordDialog } from '../../../features/health/ClinicalRecordControls.jsx'
import { getRecordPage, orderByDate, recordPageSize, saveRecord, useHorseFilter } from '../../../features/health/clinicalRecords.js'
import { paginateVet } from '../../../utils/vetPagination.js'
import './Prescriptions.css'

const prescriptionFields = [
  { name: 'medication', label: 'Tên thuốc' },
  { name: 'directions', label: 'Liều lượng, cách dùng và thời gian điều trị', type: 'textarea' },
]

export default function Prescriptions({ data, horses, update, today }) {
  const [horseId, changeHorse] = useHorseFilter(horses, '')
  const [editor, setEditor] = useState(null)
  const [removal, setRemoval] = useState(null)
  const [page, setPage] = useState(1)
  const prescriptions = orderByDate(data.prescriptions.filter((record) => !horseId || record.horseId === horseId))
  const pagination = paginateVet(prescriptions, page, recordPageSize)

  return (
    <>
      <section className="vet-heading">
        <div>
          <h1>Đơn thuốc</h1>
          <p>Quản lý đơn thuốc và hướng dẫn điều trị đã ghi nhận cho từng ngựa.</p>
        </div>
        <button className="vet-button vet-primary" type="button" disabled={!horses.length} onClick={() => setEditor({ horseId })}>
          <VetIcon name="plus" /> Thêm đơn thuốc
        </button>
      </section>
      <section className="vet-panel vet-record-panel" aria-labelledby="vet-prescription-title">
        <div className="vet-record-panel-head">
          <h2 id="vet-prescription-title">Danh sách đơn thuốc</h2>
          <HorseSelect horses={horses} selected={horseId} onChange={(nextHorseId) => {
            changeHorse(nextHorseId)
            setPage(1)
          }} allowAll />
        </div>
        {prescriptions.length ? (
          <>
            <div className="vet-table-wrap">
              <table className="vet-table vet-prescription-table" role="table">
                <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Ngựa</th><th scope="col" role="columnheader">Thuốc</th><th scope="col" role="columnheader">Hướng dẫn</th><th scope="col" role="columnheader">Ngày ghi nhận</th><th scope="col" role="columnheader">Ngày chỉnh sửa</th><th scope="col" role="columnheader">Thao tác</th></tr></thead>
                <tbody role="rowgroup">
                  {pagination.items.map((record) => {
                    const horse = horses.find((item) => item.id === record.horseId)
                    return (
                      <tr key={record.id} role="row">
                        <td role="cell"><strong>{horse?.name || record.horseId}</strong>{horse && <span className="vet-record-muted">{horse.id} / {horse.stall ? `Ô ${horse.stall}` : horse.stable}</span>}</td>
                        <td role="cell" data-label="Thuốc">{record.medication}</td>
                        <td role="cell" data-label="Hướng dẫn" className="vet-prescription-directions">{record.directions}</td>
                        <td role="cell" data-label="Ngày ghi nhận"><time dateTime={record.date}>{formatVetDate(record.date)}</time></td>
                        <td role="cell" data-label="Ngày chỉnh sửa">{record.updatedOn ? <time dateTime={record.updatedOn}>{formatVetDate(record.updatedOn)}</time> : '—'}</td>
                        <td role="cell">
                          <RecordActions collection="prescriptions" onEdit={() => setEditor(record)} onDelete={() => setRemoval(record)} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <VetPagination page={pagination.page} totalPages={pagination.totalPages} onPage={setPage} label="Phân trang đơn thuốc" />
          </>
        ) : <p className="vet-empty">{horseId ? 'Ngựa này chưa có đơn thuốc.' : 'Chưa có đơn thuốc nào được ghi nhận.'}</p>}
      </section>

      {editor && (
        <RecordDialog
          title={editor.id ? 'Chỉnh sửa đơn thuốc' : 'Thêm đơn thuốc'}
          fields={prescriptionFields}
          record={editor}
          horses={horses}
          today={today}
          onClose={() => setEditor(null)}
          onSave={(values) => {
            const record = editor.id ? { ...values, updatedOn: getOwnerToday() } : values
            if (!saveRecord(update, 'prescriptions', record, editor)) return false
            const nextHorse = horseId ? record.horseId : ''
            if (horseId !== nextHorse) changeHorse(nextHorse)
            setPage(getRecordPage(data.prescriptions, record, nextHorse))
            setEditor(null)
            return true
          }}
        />
      )}
      {removal && <RecordDeleteDialog collection="prescriptions" record={removal} update={update} onClose={() => setRemoval(null)} />}
    </>
  )
}
