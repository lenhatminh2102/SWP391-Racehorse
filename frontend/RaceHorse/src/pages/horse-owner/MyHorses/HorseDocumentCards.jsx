import { horseDocumentTypes } from '../../../../api/horseService.js'
import { registrationDocumentType } from '../../../../api/ownerRegistrationDocuments.js'

const mainTypes = [registrationDocumentType, 'OWNERSHIP_PROOF', 'VACCINATION_BOOK']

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
