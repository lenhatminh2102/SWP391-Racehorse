import { useEffect, useRef, useState } from 'react'
import { videoError, videoLimits } from './trainingRules.js'

function VideoPreview({ file, onRemove }) {
  const player = useRef(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    player.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  return (
    <li>
      <video ref={player} controls preload="metadata" aria-label={file.name} />
      <div><strong>{file.name}</strong><small>{(file.size / 1048576).toFixed(2)} MB</small></div>
      <button className="training-button" type="button" aria-label={`Gỡ ${file.name}`} onClick={onRemove}>Gỡ</button>
    </li>
  )
}

export default function EvaluationFields({ files, onFiles, limits }) {
  const { count, types, fileBytes, requestBytes } = videoLimits(limits)
  const picker = useRef(null)
  const [warning, setWarning] = useState('')
  function reportSelection(message) {
    picker.current.setCustomValidity(message)
    setWarning(message)
  }
  function chooseFiles(event) {
    const next = [...files]
    for (const file of event.target.files) {
      if (!next.some(f => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified)) next.push(file)
    }
    event.target.value = ''
    const message = videoError(next, limits)
    reportSelection(message)
    if (!message) onFiles(next)
  }
  return (
    <div className="training-session-fields">
      <label className="training-field">
        <span>Điểm đánh giá</span>
        <select name="rating" defaultValue="" required>
          <option value="" disabled>Chọn điểm từ 1 đến 5</option>
          {[1, 2, 3, 4, 5].map((value) => <option value={value} key={value}>{value} / 5</option>)}
        </select>
      </label>
      <label className="training-field training-session-wide">
        <span>Nhận xét</span>
        <textarea name="comment" rows="3" maxLength="1000" />
      </label>
      <details className="training-session-wide">
        <summary>Đính kèm video thực tế (tùy chọn)</summary>
        <label className="training-video-picker">
          <input ref={picker} type="file" accept={types.join(',')} disabled={!limits} multiple onChange={chooseFiles}
            aria-label="Chọn video buổi tập" aria-describedby="training-video-hint" />
          <span>{files.length ? 'Thêm video' : 'Chọn video từ máy'}</span>
          <small id="training-video-hint">MP4, WebM, MOV · Tối đa {count} video
            {Number.isFinite(fileBytes) && ` · ${fileBytes / 1048576} MB mỗi tệp`}
            {requestBytes > 0 && ` · ${requestBytes / 1048576} MB cho cả yêu cầu`}
          </small>
        </label>
        {warning && <p className="training-error" role="alert">{warning} Chưa thêm tệp mới.{' '}
          <button type="button" className="training-button" onClick={() => reportSelection('')}>Bỏ qua lần chọn này</button>
        </p>}
        {files.length > 0 && <ul className="training-video-files">
          {files.map(file => <VideoPreview key={JSON.stringify([file.name, file.size, file.lastModified])} file={file}
            onRemove={() => { reportSelection(''); onFiles(files.filter(item => item !== file)) }} />)}
        </ul>}
      </details>
    </div>
  )
}
