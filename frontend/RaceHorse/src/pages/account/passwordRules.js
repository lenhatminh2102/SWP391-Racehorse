export function passwordErrors({ currentPassword, newPassword, confirmPassword }) {
  const errors = {}
  if (!currentPassword) errors.currentPassword = 'Nhập mật khẩu hiện tại.'
  if (newPassword.length < 8) errors.newPassword = 'Mật khẩu mới cần ít nhất 8 ký tự.'
  else if (new TextEncoder().encode(newPassword).length > 72) errors.newPassword = 'Mật khẩu mới vượt quá 72 byte UTF-8. Hãy dùng mật khẩu ngắn hơn.'
  else if (newPassword === currentPassword) errors.newPassword = 'Hãy chọn mật khẩu khác mật khẩu hiện tại.'
  if (!confirmPassword || confirmPassword !== newPassword) errors.confirmPassword = 'Mật khẩu xác nhận chưa khớp.'
  return errors
}
