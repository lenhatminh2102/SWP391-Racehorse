# Giấy tờ nhập chuồng của chủ ngựa

Đối chiếu mã nguồn `SWP391-Racehorse-BE` nhánh `main`, commit `5b2670c467da42043ac03c3e5a50e29a750cc2c3`, ngày 07/12/2026. Phạm vi gồm trạng thái hồ sơ, tải tệp và đăng ký lại. Kết luận về backend dựa trên controller, service, DTO và SQL mẫu. Luồng FE được kiểm tra bằng API giả lập.

## Trạng thái và thao tác

| Hồ sơ nhập chuồng | Thao tác của chủ ngựa | Mã nguồn backend |
| --- | --- | --- |
| Nháp (`DRAFT`) hoặc Bị trả lại (`RETURNED`) | Tải hoặc bỏ giấy tờ của lần nộp hiện tại với `POST /api/admissions/{id}/documents` hoặc `DELETE /api/admissions/{id}/documents/{docId}`. Gọi `POST /api/admissions/{id}/submit` để nộp hồ sơ. API kiểm tra quyền sở hữu và ngựa chưa được xếp chuồng. | `AdmissionController.java:64`, `AdmissionService.java:96`, `:134`, `:658`, `:679` |
| Đã nộp (`SUBMITTED`) | Chủ ngựa xem giấy tờ. Quản lý có thể dùng `POST /api/admissions/{id}/return` để trả hồ sơ kèm lý do. Chủ ngựa có thể bổ sung sau khi hồ sơ chuyển sang `RETURNED`. | `AdmissionController.java:132`, `AdmissionService.java:215` |
| Bị từ chối (`REJECTED`) | Lần nộp cũ giữ quyết định và lý do trong `decisionReason`. Nếu lý lịch ngựa có quyền ghi (`DRAFT` hoặc `REJECTED` và đúng chủ sở hữu), chủ ngựa có thể bổ sung giấy tờ bằng `POST /api/horses/{horseId}/documents` rồi gửi lượt đăng ký mới bằng `POST /api/horses/{horseId}/submit`. Lượt mới dùng cùng ID ngựa và yêu cầu có ảnh đại diện. | `AdmissionService.java:531`, `HorseServiceImpl.java:131`, `:238`, `:326`, `:511` |

API đọc tệp theo quyền truy cập hồ sơ. Tệp mới lưu trên Cloudinary. Với bản ghi cũ trên ổ đĩa, API trả `404` nếu máy chủ thiếu tệp. Hai tên tệp trong ảnh xuất hiện trong SQL mẫu, ở đường dẫn `sample/giay-dang-ky.png` và `sample/so-tiem-phong.pdf`. Mã nguồn liên quan ở `AdmissionController.java:104`, `AdmissionService.java:96`, `:177`, `:184` và `db/sample-data.sql:154`.

## Trường hợp dữ liệu mẫu

SQL mẫu tạo hồ sơ nhập chuồng `REJECTED` cho Lục Bảo nhưng câu lệnh tạo ngựa bỏ trống `registration_status`. API lý lịch trả `APPROVED` khi trường đó là `null`. Với tổ hợp này, giao diện hiển thị lý do từ chối và trạng thái lý lịch. API ghi giấy tờ và gửi đăng ký mới đều bị chặn cho đến khi dữ liệu lý lịch đủ điều kiện. Mã nguồn liên quan ở `db/sample-data.sql:98`, `:151`, `HorseResponse.java:81` và `HorseServiceImpl.java:131`.

## Giao diện

Trong **Ngựa của tôi → Giấy tờ**, thẻ trạng thái hiển thị lý do do câu lạc bộ nhập. Với lượt bị từ chối, giấy tờ của lượt cũ nằm trong nhóm riêng. Nếu API cho phép đăng ký lại, biểu mẫu **Giấy tờ cho lần đăng ký mới** và nút **Gửi đăng ký mới** xuất hiện. Nút **Kiểm tra lại trạng thái** xuất hiện ở các trạng thái đang xử lý.
