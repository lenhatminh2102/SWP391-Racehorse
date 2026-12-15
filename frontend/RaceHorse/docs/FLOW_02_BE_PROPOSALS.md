# Flow 2 · Tổng hợp lỗi và đề xuất gửi BE (bản dễ hiểu)

Tài liệu này tóm tắt **những gì BE cần sửa hoặc kiểm tra thêm** sau khi FE đã hoàn thiện Flow 2, được viết theo ngôn ngữ dễ hiểu để cả bạn và team BE đều nắm nhanh vấn đề.

---

## 1. Lỗi quan trọng nhất cần BE sửa: Chủ ngựa xem lọt sinh hiệu chưa đánh giá

### Hiểu nôm na vấn đề là gì?
- **Quy tắc nghiệp vụ:** Sau khi ngựa tập xong (`DONE`), bác sĩ có thể đo sinh hiệu trước (nhịp tim, thân nhiệt, cân nặng…), nhưng **Chủ ngựa (Owner) chỉ được thấy kết quả của buổi tập sau khi HLV đã đánh giá** (`evaluatedAt != null`).
- **Chuyện gì đang xảy ra trên BE `8f8d418`?**
  - Khi Chủ ngựa bấm xem **chi tiết buổi tập** (`GET /api/training-sessions/{id}`), BE đã che đúng — không lộ gì.
  - **Nhưng** khi gọi API **Thể trạng ngựa** (`GET /api/horses/{id}/fitness`), BE **quên lọc** buổi chưa đánh giá, nên Chủ ngựa vẫn nhìn thấy hết nhịp tim, thân nhiệt, cân nặng và cảnh báo của buổi chưa đánh giá!
- **FE đang phải làm gì tạm?** FE đang tạm né lỗi bằng cách không gọi `/fitness` cho Chủ ngựa nữa, lấy cân nặng từ hồ sơ và tạm ẩn lịch sử cân nặng + số cảnh báo. Nhưng đây chỉ là cách che giao diện — ai gọi thẳng API `/fitness` vẫn thấy dữ liệu bị lộ, nên **bắt buộc BE phải sửa**.

### Ví dụ tái hiện dễ hình dung
Giả sử ngựa đang có cân nặng trong hồ sơ là **480 kg**, chưa có cảnh báo nào. Sau đó ngựa tập xong 2 buổi A và B, bác sĩ nhập sinh hiệu cho cả 2 buổi, nhưng **HLV mới đánh giá buổi A, chưa đánh giá buổi B**:

| Buổi | Trạng thái đánh giá | Nhịp tim | Thân nhiệt | Cân nặng | Cảnh báo mở |
| --- | --- | ---: | ---: | ---: | ---: |
| **A** | Đã đánh giá (4/5) | 88 bpm | 38,2 °C | 491,7 kg | 0 |
| **B** | **Chưa đánh giá** (`evaluatedAt = null`) | 224 bpm | 40,3 °C | 502,4 kg | 2 |

Khi dùng tài khoản **Chủ ngựa** gọi `GET /api/horses/{id}/fitness`:

| Trường trả về | BE đang trả (SAI — bị lộ buổi B) | BE cần trả (ĐÚNG — chỉ tính đến buổi A) |
| --- | --- | --- |
| `recentSessions` | Có cả B (224 bpm, 40,3 °C) và A | Chỉ có A |
| `currentWeightKg` | `502,4 kg` (lấy từ buổi B) | `491,7 kg` (lấy từ buổi A) |
| `weightHistory` | Có cả `502,4 kg` và `491,7 kg` | Chỉ có `491,7 kg` |
| `openAlertCount` | `2` (cảnh báo của buổi B) | `0` |

### BE cần sửa những gì?
*(Gợi ý chỗ kiểm tra trong BE: `TrainingDashboardService.fitness()`, `HorseWeightService.summary()` và câu query đếm cảnh báo mở)*

- [ ] **Lọc `recentSessions` cho Owner:** Chỉ lấy các buổi `DONE` đã có `evaluatedAt != null`, **lọc xong rồi mới lấy 10 buổi gần nhất** (tránh lấy 10 buổi rồi mới bỏ đi sẽ bị thiếu).
- [ ] **Lọc cân nặng cho Owner:** Bỏ cân nặng từ buổi chưa đánh giá trước khi tính `currentWeightKg`, ngày cân, nguồn cân, `weightHistory`, `weightChangeKg` và `weightChangePct`. Vẫn giữ cân nặng từ các nguồn hợp lệ khác (như hồ sơ nhập trại, khám sức khỏe mà Owner được xem).
- [ ] **Lọc `openAlertCount` cho Owner:** Không đếm các cảnh báo sinh ra từ buổi chưa đánh giá.
- [ ] **Kiểm tra đủ 3 mốc thời gian:**
  1. Cả A và B đều chưa đánh giá → `recentSessions = []`, `currentWeightKg = 480 kg` (cân hồ sơ), `openAlertCount = 0`.
  2. Chỉ A đã đánh giá → chỉ thấy số liệu của A (`491,7 kg`, `openAlertCount = 0`).
  3. Cả A và B đều đã đánh giá → mới thấy B (`502,4 kg`, 224 bpm, 40,3 °C và `openAlertCount = 2` nếu chưa xử lý).
- [ ] **Kiểm tra 2 đường "lọt cửa sau" khác cho Owner:**
  - `GET /api/horses` và `GET /api/horses/{id}`: Đảm bảo việc bác sĩ nhập sinh hiệu cho buổi chưa đánh giá **không ghi đè** làm lộ `weightKg = 502,4 kg` ra hồ sơ ngựa của Owner trước khi HLV đánh giá.
  - `GET /api/threshold-alerts?horseId={id}`: Đảm bảo Chủ ngựa gọi trực tiếp bị chặn **HTTP 403** (không đọc vòng được danh sách cảnh báo).
- [ ] **Giữ nguyên quyền hiện tại:** Chủ ngựa khác vẫn nhận **403**; HLV, Bác sĩ, Manager, Groom vẫn xem đầy đủ như cũ.

> Sau khi BE sửa và merge, nhờ BE gửi lại mã commit để FE kiểm tra và bật lại lịch sử cân nặng + số cảnh báo trên màn Thể trạng của Chủ ngựa.

---

## 2. Ba điểm nhỏ đề xuất BE kiểm tra/xác nhận thêm

Những điểm này không phải lỗi lớn như mục 1, nhưng rất nên kiểm tra cùng đợt để hệ thống chạy ổn định khi chấm/demo:

### 2.1. Lỗi thỉnh thoảng trả `HTTP 500` khi Manager đổi HLV (`PUT /api/horses/{id}/responsible-staff`)
- **Giải thích dễ hiểu:** Trước đây có trường hợp Manager bấm đổi HLV phụ trách, **trong database đã lưu đổi HLV thành công rồi**, nhưng lúc BE tạo JSON trả về thì bị văng lỗi `500` (thường do lỗi Hibernate/JPA lazy loading). FE đang phải viết code "chữa cháy" bằng cách gọi lại `GET /api/horses/{id}` để tự kiểm tra xem đã lưu chưa.
- **Đề xuất BE:** Kiểm tra xem lỗi 500 này đã dứt điểm chưa. Vì ở Flow 2, đổi HLV còn kèm việc hủy các buổi tập sắp tới của HLV cũ nên API này cần trả `200` ổn định, không để FE phải đoán.

### 2.2. Xác nhận khớp 100% tên trường & mã lỗi giữa BE và FE
- **Giải thích dễ hiểu:** FE đang "nghe" đúng tên trường và đúng mã lỗi chữ in hoa từ BE để hiện câu tiếng Việt thân thiện cho người dùng. Nếu BE đặt lệch 1 chữ (ví dụ thừa/thiếu chữ `s`), FE sẽ không bắt đúng được.
- **Đề xuất BE kiểm tra khớp các tên sau:**
  - Trong `GET /api/upload-limits`: `videoTypes`, `maxVideoFiles`, `maxVideoFileBytes`, `maxFileBytes`, `maxRequestBytes`.
  - Khi nhập sinh hiệu lần 2 (`POST /api/training-sessions/{id}/vital-signs`): HTTP `409` với `code: "VITALS_ALREADY_RECORDED"`.
  - Khi trùng Groom cùng ngày/ca: HTTP `409` với `code: "GROOM_ALREADY_BOOKED"`.

### 2.3. Kiểm tra định dạng video `.mov` bằng nội dung file thật
- **Giải thích dễ hiểu:** Khi người dùng dùng máy Windows chọn file `.mov`, trình duyệt đôi khi không biết kiểu file là gì nên gửi nhãn trống hoặc `application/octet-stream`.
- **Đề xuất BE:** Khi kiểm tra file video upload, BE kiểm tra **nội dung thật của file (magic bytes)** chứ không chỉ tin cái nhãn `Content-Type` do trình duyệt gửi lên, tránh từ chối oan video `.mov` thật (và cũng chặn được file ảnh/exe đổi đuôi thành `.mp4`).

---

## 3. Tóm tắt nhanh cho bạn: Tình trạng bên FE hiện tại

- **Đã xong và khớp BE (51/51 unit test đều pass):**
  - Tạo giáo án từ hôm nay trở đi, tối thiểu 7 ngày, bắt buộc mẫu Hồi phục sau gỡ khóa.
  - Xếp lịch theo ca Sáng/Chiều (bỏ Chủ nhật), chặn trùng ngựa & trùng Groom (`GROOM_ALREADY_BOOKED`), chỉ đổi Groom từ hôm nay trở đi.
  - Xử lý buổi đang tập khi ngựa chuyển `MONITORING` (vừa cho dừng/hủy vừa cho xác nhận hoàn thành nếu đã tập xong).
  - Upload video đánh giá qua `multipart/form-data` (kèm thanh tiến trình, timeout 5 phút, báo lỗi 413/415/502/503).
  - Nhập sinh hiệu 1 lần (ẩn nút sau khi nhập, bắt `409 VITALS_ALREADY_RECORDED`), kiểm tra vận tốc ≤ 90 km/h và cân nặng ≤ 1.500 kg.
- **Chỉ còn 2 lỗi vặt bên FE (nên sửa trước ngày nghiệm thu):**
  1. Ở [TrainingSchedule.jsx](file:///c:/SWP391/SWP391-Racehorse/frontend/RaceHorse/src/features/training/TrainingSchedule.jsx#L75): `session.sessionDate < today` thiếu dấu `?.` (có thể văng lỗi trắng trang nếu Groom đang mở buổi tập thì bị đổi sang Groom khác đúng lúc quay lại tab).
  2. Ở [trainingRules.js](file:///c:/SWP391/SWP391-Racehorse/frontend/RaceHorse/src/features/training/trainingRules.js#L181-L184): kiểm tra video hiện đòi `file.type` phải có trong danh sách `video/mp4`, `video/webm`, `video/quicktime` — nếu test trên máy Windows mà trình duyệt báo `file.type` rỗng cho file `.mov`, FE có thể chặn nhầm ngay từ bước chọn file.
