import { useState } from 'react'
import { canDeleteOwnerHorse } from '../../../../client-api/horseForm.js'
import { deleteHorse } from '../../../../client-api/horseService.js'
import { getEditableOwnerHorse } from '../../../../client-api/ownerService.js'

export default function DraftDelete({ id, name, token, user, onDeleted }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [pending, setPending] = useState(false)
  async function removeHorse() {
    if (pending) return
    setPending(true)
    setDeleteError('')
    try {
      const { horse, admission } = await getEditableOwnerHorse(id, token, user)
      if (!canDeleteOwnerHorse(horse, user, admission)) throw new Error('Chỉ có thể xóa bản nháp hoặc hồ sơ bị từ chối.')
      await deleteHorse({ id, token })
      onDeleted(name)
    } catch (error) {
      setDeleteError(error.message)
    } finally {
      setPending(false)
    }
  }

  if (!confirmDelete) {
    return <button type="button" className="owner-secondary-button owner-delete-button" onClick={() => setConfirmDelete(true)}>Xóa hồ sơ</button>
  }

  return (
    <div className="owner-delete-confirm" role="group" aria-label="Xác nhận xóa hồ sơ">
      <p>Xóa hồ sơ <strong>{name}</strong> khỏi danh sách?</p>
      <div className="owner-horse-controls">
        <button type="button" className="owner-secondary-button" disabled={pending} onClick={() => { setConfirmDelete(false); setDeleteError('') }}>Giữ hồ sơ</button>
        <button type="button" className="owner-primary-button owner-delete-button" disabled={pending} onClick={removeHorse}>{pending ? 'Đang xóa…' : 'Xác nhận xóa'}</button>
      </div>
      {deleteError && <p className="owner-form-error" role="alert">{deleteError}</p>}
    </div>
  )
}
