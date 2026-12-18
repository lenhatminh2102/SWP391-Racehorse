import { useEffect, useId, useRef, useState } from 'react'

export function Tabs({ items, value, onChange }) {
  return <div className="op-tabs">{Object.entries(items).map(([key, text]) =>
    <button type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>)}</div>
}

export function Notice({ query, empty }) {
  if (query.loading) return <p role="status">Đang tải dữ liệu…</p>
  if (query.error) return <p role="alert">{query.error.message} <button type="button" onClick={query.reload}>Thử lại</button></p>
  if (empty) return <p className="op-muted">{empty}</p>
}

export function Records({ query, children, page, onPage, empty = 'Chưa có dữ liệu.', rows }) {
  const data = rows ?? query.data?.items ?? query.data
  const total = query.data?.totalPages
  return <div className="op-list">
    <Notice query={query} empty={data?.length === 0 && empty} />
    {data?.map(children)}
    {total > 1 && <div className="op-tools">
      <button disabled={!page} onClick={() => onPage(page - 1)}>Trước</button>
      <span>Trang {page + 1} / {total}</span>
      <button disabled={page + 1 >= total} onClick={() => onPage(page + 1)}>Sau</button>
    </div>}
  </div>
}

export function DateRange({ from, to, onChange }) {
  return <>
    <Field label="Từ ngày" type="date" required={false} value={from} onChange={e => onChange(e.target.value, to)} />
    <Field label="Đến ngày" type="date" required={false} value={to} onChange={e => onChange(from, e.target.value)} />
    {(from || to) && <button type="button" onClick={() => onChange('', '')}>Xóa mốc ngày</button>}
    {from && to && from > to && <p role="alert">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p>}
  </>
}

export function Select({ label, options, placeholder = 'Chọn…', ...props }) {
  return <label>{label}<select required {...props}>
    <option value="">{placeholder}</option>
    {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
  </select></label>
}

export function HorseSelect({ query, trainerId, ...props }) {
  const horses = (query.data ?? []).filter(h => !trainerId || h.trainerId === trainerId)
  return <>
    <Notice query={query} empty={query.data && !horses.length && 'Chưa có ngựa phù hợp.'} />
    <Select name="horseId" label="Ngựa" options={horses.map(h => [h.id, h.name + ' · ' + h.code])} {...props} />
  </>
}

export function Field({ label, ...props }) {
  return <label>{label}<input required {...props} /></label>
}

export function Text({ label = 'Ghi chú', name = 'note', ...props }) {
  return <label className="op-wide">{label}<textarea rows="3" maxLength={500} name={name} {...props} /></label>
}

function Editor({ title, submit, close, children, confirm, danger, renderError }) {
  const id = useId()
  const ref = useRef(null)
  const sending = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  async function save(event) {
    event.preventDefault()
    if (sending.current) return
    const fields = new FormData(event.currentTarget)
    for (const field of event.currentTarget.elements) {
      if (field.required && !field.value.trim()) {
        field.focus()
        setError('Điền đầy đủ các trường bắt buộc.')
        return
      }
    }
    sending.current = true
    setPending(true)
    setError('')
    try {
      const result = await submit(fields)
      close(true, result)
    } catch (err) {
      setError(renderError?.(err) ?? err.message)
      sending.current = false
      setPending(false)
    }
  }
  return <dialog aria-labelledby={id} className="op-dialog" ref={ref} onCancel={event => {
    event.preventDefault()
    if (!sending.current) close(false)
  }}>
    <form onSubmit={save} onChange={() => { if (renderError && error) setError('') }}>
      <h2 id={id}>{title}</h2>
      <fieldset disabled={pending}>{children}</fieldset>
      {error && (renderError ? <div role="alert">{error}</div> : <p role="alert">{error}</p>)}
      <footer>
        <button disabled={pending} type="button" onClick={() => close(false)}>Quay lại</button>
        <button className={danger ? 'op-danger' : 'op-primary'} disabled={pending}>{pending ? 'Đang lưu…' : confirm || 'Xác nhận'}</button>
      </footer>
    </form>
  </dialog>
}

export function Action({ label, title, onSaved, primary, disabled, ...props }) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" className={primary ? 'op-primary' : ''} disabled={disabled} onClick={() => setOpen(true)}>{label}</button>
    {open && <Editor title={title || label} close={(saved, result) => {
      setOpen(false)
      if (saved) onSaved(result)
    }} {...props} />}
  </>
}
