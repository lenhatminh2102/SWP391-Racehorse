import { useEffect, useRef, useState } from 'react'
import { VetDialog } from './VetControls.jsx'
import './FilePreview.css'

function Photo({ file }) {
  const thumbnail = useRef(null)
  const [expanded, setExpanded] = useState(false)
  const [failed, setFailed] = useState(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    thumbnail.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  return <>
    <button type="button" className="file-preview" aria-label={`Xem ảnh ${file.name}`}
      disabled={failed === file} onClick={() => setExpanded(thumbnail.current.src)}>
      <img ref={thumbnail} alt="" hidden={failed === file} onError={() => setFailed(file)} />
      {failed === file && 'Lỗi ảnh'}
    </button>
    {expanded && <VetDialog title={file.name} onClose={() => setExpanded(false)}>
      <img className="file-expanded" src={expanded} alt={file.name} />
    </VetDialog>}
  </>
}

export default function FilePreview({ file }) {
  if (!file) return null
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    return <span className="file-preview" title={file.name}>PDF</span>
  }
  return <Photo file={file} />
}
