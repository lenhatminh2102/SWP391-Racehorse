import { useRef, useState } from 'react'
import './TrainerCrud.css'

export default function DeleteTrainerRecord({ label, subject, token, id, remove, onDeleted, disabled, explanation }) {
  const dialog = useRef(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    if (pending) return
    setPending(true)
    setError('')
    try {
      await remove({ token, id })
      dialog.current?.close()
      onDeleted()
    } catch (reason) {
      setError(reason.message)
    } finally {
      setPending(false)
    }
  }

  return <>
    <button type="button" className="training-button trainer-delete" disabled={disabled || pending}
      onClick={() => { setError(''); dialog.current.showModal() }}>{label}</button>
    <dialog ref={dialog} className="trainer-confirm" aria-label={label} onCancel={event => { if (pending) event.preventDefault() }}>
      <h3>{label}?</h3>
      <p>{subject}. Thao tác này không thể hoàn tác.</p>
      {explanation && <p>{explanation}</p>}
      {error && <p role="alert" className="training-error">{error}</p>}
      <div className="training-row-actions">
        <button type="button" className="training-button" disabled={pending} onClick={() => dialog.current.close()}>Quay lại</button>
        <button type="button" className="training-button trainer-delete" disabled={pending} onClick={confirm}>
          {pending ? 'Đang xóa…' : 'Xác nhận xóa'}
        </button>
      </div>
    </dialog>
  </>
}
