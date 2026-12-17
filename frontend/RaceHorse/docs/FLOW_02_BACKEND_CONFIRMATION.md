# Flow 2 — Xác nhận từ team FE cho phản hồi BE

Phản hồi cho các câu hỏi trong mục **3. Cần team xác nhận** và các lưu ý tích hợp của BE đối với [FLOW_02_BACKEND_FIX_REPORT.md](./FLOW_02_BACKEND_FIX_REPORT.md).

## 1. Bảng chốt 8 câu hỏi cần xác nhận

| # | Hạng mục | Quyết định chốt | Ghi chú triển khai |
|---|---|---|---|
| 1 | Thiếu file `FLOW_02_TRAINING_VIDEO_UPLOAD.md` (`F2-01`) | **Đã gửi kèm file** | File nằm tại `frontend/RaceHorse/docs/FLOW_02_TRAINING_VIDEO_UPLOAD.md` (gửi kèm cùng tài liệu này). |
| 2 | Quyền xem video (`F2-01`, `F2-10`) | **Đồng ý đề xuất BE** | Lưu tên file ngẫu nhiên (UUID), chỉ trả `videoUrls` cho `HORSE_OWNER` khi `evaluatedAt != null`. **Bắt buộc trả URL tuyệt đối `http://` hoặc `https://`** (không trả path tương đối `/uploads/...`) vì FE mở trực tiếp bằng `<a target="_blank">` và lọc giao thức `http:`/`https:`. |
| 3 | Ngựa `trainingLocked` với buổi `LIGHT` (`F2-03`) | **Đồng ý giữ nguyên** | Cho phép xếp, `start` và `complete` buổi `LIGHT` trên giáo án có sẵn; chặn `MEDIUM`/`HEAVY` và chặn tạo giáo án mới. FE hiện đã đồng bộ đúng quy tắc này. |
| 4 | Nhập sinh hiệu lần 2 (`F2-06`) | **Chặn `409`** | Trả HTTP `409` nếu buổi đã có `vitalsRecordedAt != null` (không cho `POST /vital-signs` ghi đè/trùng để tránh trùng cảnh báo và lịch sử cân nặng). FE sẽ ẩn nút theo `!session.vitalsRecordedAt`. |
| 5 | Quy tắc giáo án `ACTIVE` (`F2-08`) | **Giữ chặn theo trùng thời gian** | Chặn `409` khi khoảng `[startDate, endDate]` chồng lấn với giáo án `ACTIVE` khác của cùng ngựa; cho phép tạo trước giáo án `ACTIVE` tương lai không chồng ngày. |
| 6 | Cận trên sinh hiệu (`F2-07`) | **Chốt `90` và `1500`** | `0 < speedKmh <= 90` (km/h) và `0 < weightKg <= 1500` (kg). FE sẽ cập nhật `max` tương ứng. |
| 7 | Trùng Groom cùng ngày và ca (`F2-09`) | **Chặn cứng `409`** | Dùng mã `code: "GROOM_ALREADY_BOOKED"`, áp dụng trên `POST /training-plans/{planId}/sessions`, `PUT /training-sessions/{id}` và `PUT /training-sessions/{id}/groom` (bỏ qua buổi `CANCELED`, `MISSED` và chính buổi đang sửa). FE sẽ map thêm mã lỗi này. |
| 8 | Ngựa `MONITORING` khi buổi `MEDIUM`/`HEAVY` đang `IN_PROGRESS` (`F2-02`) | **Cho hủy và vẫn cho `complete`** | Cho phép HLV phụ trách dừng & hủy (`cancel` kèm lý do), đồng thời vẫn cho `complete` nếu buổi đã tập thực tế. Với `INJURED`, `QUARANTINE` hoặc `trainingLocked`, giữ nguyên chỉ cho dừng & hủy. FE sẽ cập nhật UI khớp quy tắc này. |

---

## 2. Xác nhận các mục "FE cần" từ BE

- **F2-04 (Đổi HLV tự hủy buổi `PLANNED`/`BLOCKED` từ hôm nay trở đi):** FE tải lại dữ liệu khi mở lại lịch/giáo án; sẽ lưu ý thêm thông báo cho Manager biết lịch sắp tới đã được hủy để HLV mới xếp lại.
- **F2-10 (`rating`, `trainerComment`, `videoUrls`, sinh hiệu có thể `null` trước khi đánh giá):** FE đã hỗ trợ sẵn và hiển thị `"Chờ HLV đánh giá"`.
- **Gói Cơ bản vượt giới hạn buổi/tuần (HTTP `400`, chưa có `code`):** FE đã hiển thị trực tiếp `message` tiếng Việt trả về từ BE.

---

## 3. Kế hoạch tiếp theo

BE triển khai theo đúng thứ tự đã đề xuất:
1. Nhóm vá nhanh: `F2-02`, `F2-05`, `F2-06`, `F2-07`, `F2-08`.
2. Chặn trùng Groom (`409` `GROOM_ALREADY_BOOKED`): `F2-09`.
3. Upload video `multipart/form-data`: `F2-01` (theo hợp đồng đính kèm [FLOW_02_TRAINING_VIDEO_UPLOAD.md](./FLOW_02_TRAINING_VIDEO_UPLOAD.md)).

Phía FE sẽ đồng bộ các điểm nhỏ còn lại (ẩn nút sinh hiệu theo `vitalsRecordedAt`, map `GROOM_ALREADY_BOOKED`, mở khóa hủy/hoàn thành cho `IN_PROGRESS` + `MONITORING`, bổ sung cận trên `speedKmh`/`weightKg` và `min` ngày bắt đầu giáo án) để sẵn sàng nghiệm thu tích hợp.
