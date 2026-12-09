export const registrationDocumentType = 'REGISTRATION_PAPER'
export const registrationDocumentRequired = 'Lưu giấy đăng ký ngựa trước khi nộp hồ sơ.'

export function isSubmissionDocument(file, admissionId) {
  return file.source !== 'ADMISSION' || (admissionId != null && file.admissionId === admissionId)
}

export function hasRegistrationDocument(documents, admissionId) {
  return documents.some((file) => file.docType === registrationDocumentType && isSubmissionDocument(file, admissionId))
}
