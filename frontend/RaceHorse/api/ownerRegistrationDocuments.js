export const registrationDocumentType = 'REGISTRATION_PAPER'
export const registrationDocumentRequired = 'Lưu ít nhất một giấy tờ của ngựa trước khi nộp hồ sơ.'

export function isSubmissionDocument(file, admissionId) {
  return file.source !== 'ADMISSION' || (admissionId != null && file.admissionId === admissionId)
}

export function hasRegistrationDocument(documents, admissionId) {
  return documents.some((file) => Boolean(file.docType) && isSubmissionDocument(file, admissionId))
}
