# RTMS Backend

Racehorse Training Management System – Spring Boot 3.4 (Java 21) + MySQL 8 + JWT.

Cấu trúc thư mục, phân công module và quy ước làm việc: xem [CONTRIBUTING.md](CONTRIBUTING.md).

## Chạy

1. Copy `application-local.yml.example` thành `application-local.yml`, điền user/mật khẩu MySQL
   (hoặc đặt biến môi trường `DB_USERNAME` / `DB_PASSWORD`). Database `rtms` tự tạo khi chạy lần đầu.
2. Chạy `RtmsApplication` trong IntelliJ (hoặc `mvn spring-boot:run`).
3. Swagger UI: http://localhost:8080/swagger-ui.html

Tài khoản seed (phải đổi mật khẩu ở lần đăng nhập đầu): `admin@rtms.local` / `Admin@123`
(đổi bằng `ADMIN_EMAIL` / `ADMIN_PASSWORD`).

## Auth API

| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | `/api/auth/login` | – | `{ email, password }` → JWT + thông tin user + `mustChangePassword` |
| GET | `/api/auth/me` | Bearer | Tài khoản đang đăng nhập |
| POST | `/api/auth/change-password` | Bearer | `{ currentPassword, newPassword, confirmPassword }` → JWT mới |
| POST | `/api/auth/logout` | Bearer | Huỷ token |

Luật (SRS): sai email hay sai mật khẩu báo cùng một câu; sai 5 lần khoá 5 phút; tài khoản bị vô hiệu hoá
và chủ ngựa chưa xác minh email không đăng nhập được; khi `mustChangePassword = true` chỉ gọi được
`/me`, `/change-password`, `/logout`.

## Flow 01 – Đăng ký chủ ngựa và nhập chuồng

Tài khoản demo (khi `SEED_DEMO_DATA=true`, mặc định bật): `vet@rtms.local`, `trainer@rtms.local`, `groom@rtms.local`,
mật khẩu `Demo@123`; kèm khu chuồng A, B (mỗi khu 5 ô) và kho thuốc. Chưa cấu hình SMTP thì mã xác minh email in ra log.

| Ai | Method | Path | Việc |
|---|---|---|---|
| Khách | POST | `/api/auth/register` | Đăng ký chủ ngựa, gửi mã 6 số |
| Khách | POST | `/api/auth/verify-email` | Xác minh email |
| Khách | POST | `/api/auth/resend-code` | Gửi lại mã (sau 60 giây, tối đa 5 lần/ngày) |
| Chủ ngựa | GET/PUT | `/api/owner/profile` | Địa chỉ, CCCD hoặc mã số thuế (bắt buộc trước khi nộp) |
| Chủ ngựa | POST | `/api/admissions` | Tạo hồ sơ ngựa (Nháp) |
| Chủ ngựa | PUT | `/api/admissions/{id}` | Sửa khi Nháp / Bị trả lại |
| Chủ ngựa | POST / DELETE | `/api/admissions/{id}/documents[/{docId}]` | Tải lên / xoá giấy tờ (PDF, JPG, PNG ≤ 10 MB) |
| Chủ ngựa | POST | `/api/admissions/{id}/submit` | Nộp hồ sơ |
| Chủ ngựa | GET | `/api/admissions/my` | Hồ sơ của tôi |
| Chung | GET | `/api/admissions/{id}`, `/api/admissions/{id}/documents/{docId}/file` | Chi tiết, xem file |
| Quản lý | GET | `/api/admissions?status=SUBMITTED&status=SCHEDULED` | Hàng chờ duyệt |
| Quản lý | POST | `/api/admissions/{id}/return` | Trả lại kèm lý do |
| Quản lý | POST | `/api/admissions/{id}/schedule` | Hẹn ngày ngựa đến |
| Quản lý | POST | `/api/admissions/{id}/papers-check` | Đối chiếu giấy tờ gốc + quét microchip |
| Quản lý | POST | `/api/admissions/{id}/admit` | Nhận ngựa, xếp ô chuồng |
| Quản lý | POST | `/api/admissions/{id}/reject` | Từ chối kèm lý do |
| Quản lý | GET | `/api/stalls/available` | Ô chuồng còn trống |
| Bác sĩ thú y | GET | `/api/admissions/exam-queue` | Ngựa chờ khám nhập chuồng |
| Bác sĩ thú y | POST | `/api/admissions/{id}/exam` | Ghi kết quả khám |
| Mọi người | GET / POST | `/api/notifications`, `/api/notifications/unread-count`, `/api/notifications/{id}/read` | Thông báo |

Trạng thái hồ sơ: Nháp → Đã nộp → (Bị trả lại → Đã nộp) → Đã hẹn ngày đến → Đã nhận vào chuồng / Bị từ chối.

## Biến môi trường

`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (Base64, ≥ 256 bit), `JWT_EXPIRATION_MINUTES`,
`CORS_ORIGINS`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `PORT`, `SEED_DEMO_DATA`, `UPLOAD_DIR`,
`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`.

## Test

`mvn test` (dùng H2 trong bộ nhớ, không cần MySQL).
