import { horseDocumentTypes } from '../../../../api/horseService.js'
import { registrationDocumentType } from '../../../../api/ownerRegistrationDocuments.js'
import FilePreview from '../../../components/ui/FilePreview.jsx'
import { VetIcon } from '../../../components/ui/VetControls.jsx'

const mainTypes = [registrationDocumentType, 'OWNERSHIP_PROOF', 'VACCINATION_BOOK']

export function DocumentPicker({ file, label, inputRef, onChange, ...inputProps }) {
  return (
    <div className="owner-file-picker">
      <label>
        <input type="file" ref={inputRef} className="owner-sr-only"
          aria-label={`Chọn tệp ${label.toLocaleLowerCase('vi')}`}
          onChange={(event) => onChange(event.target.files[0] ?? null)}
          {...inputProps} />
        <VetIcon name={file ? 'edit' : 'plus'} />
        {file ? 'Đổi tệp' : 'Chọn tệp'}
      </label>
      {file && <div className="owner-file-selection">
        <FilePreview file={file} />
        <span>{file.name}</span>
      </div>}
    </div>
  )
}

export function HorseDocumentCards({ includeOther, children }) {
  return <>
    <div className="owner-document-cards">
      {mainTypes.map((type) => {
        const required = type === registrationDocumentType
        const label = required ? 'Giấy đăng ký ngựa' : horseDocumentTypes[type]
        return <section className="owner-document-card" data-required={required} key={type} aria-label={label}>
          <header className="owner-document-card-heading">
            <h4>{label}</h4>
            <span>{required ? 'Bắt buộc khi nộp' : 'Tùy chọn'}</span>
          </header>
          {children(type, label)}
        </section>
      })}
    </div>
    {includeOther && <details className="owner-document-disclosure">
      <summary>Giấy tờ khác <span>Tùy chọn</span></summary>
      {children('OTHER', horseDocumentTypes.OTHER)}
    </details>}
  </>
}
