# Flow 2 — Báo cáo kiểm tra nghiệp vụ và yêu cầu sửa/bổ sung backend

**Phạm vi** · Manager phân công HLV → HLV lập/đóng giáo án → xếp lịch buổi tập theo ca → phân công Groom → bắt đầu/hoàn thành buổi tập → HLV đánh giá (kèm video) → Bác sĩ thú y nhập sinh hiệu & xử lý cảnh báo vượt ngưỡng → Chủ ngựa theo dõi tiến độ. Bao gồm liên thông khóa huấn luyện và trạng thái sức khỏe từ Flow 3.

**Căn cứ** · Đối chiếu mã nguồn FE (`api/trainingService.js`, `src/features/training/*`), tài liệu hợp đồng video ([FLOW_02_TRAINING_VIDEO_UPLOAD.md](./FLOW_02_TRAINING_VIDEO_UPLOAD.md)) và [API.md](../../../API.md). **P0** là hạng mục bắt buộc chốt/sửa trước khi nghiệm thu tích hợp; **P1** là hạng mục siết validate và xử lý nhánh biên.

---

## 1. Đánh giá buổi tập & Upload video (`HEAD_TRAINER`)

### F2-01 · P0 · Hỗ trợ `multipart/form-data` đính kèm video khi đánh giá

**Hiện trạng.** FE đã chuyển từ nhập link thủ công sang chọn file video từ máy (tối đa 10 file, MP4/WebM/MOV) và gửi `multipart/form-data` khi có file, hoặc `application/json` khi không có file tới `POST /api/training-sessions/{id}/evaluate`.

**Yêu cầu sửa.**
- Giữ endpoint `POST /api/training-sessions/{id}/evaluate`, phân biệt theo `Content-Type`:
  - `application/json`: giữ hợp đồng cũ (`rating`, `comment`, `videoUrls`).
  - `multipart/form-data`: nhận `rating` (bắt buộc, nguyên 1–5), `comment` (tùy chọn, tối đa 1.000 ký tự), `videos` (`List<MultipartFile>`, lặp cùng tên `videos`, không dùng `videos[]`, từ 1 đến 10 file).
- Kiểm tra quyền HLV phụ trách, trạng thái `DONE`, chưa đánh giá (`evaluatedAt == null`), trong cửa sổ **48 giờ** trước khi ghi file.
- Kiểm tra định dạng/nội dung thực (MP4, WebM, MOV), từ chối file rỗng, áp dụng giới hạn `maxFileBytes` và `maxRequestBytes` thống nhất với `GET /api/upload-limits`.
- Đảm bảo tính nguyên tử: nếu bất kỳ file nào lỗi thì dọn file đã ghi dở và không đánh dấu đã đánh giá. Trả HTTP `400` (dữ liệu sai), `401/403` (quyền), `413` (quá dung lượng), `415` (sai định dạng) với JSON có `message` rõ ràng.
- Cả phản hồi lưu và `GET /api/training-sessions/{id}` phải trả `videoUrls` là **URL HTTP/HTTPS tuyệt đối** theo đúng thứ tự upload và mở được trực tiếp trong tab mới (không trả đường dẫn tương đối như `/uploads/...` vì FE chỉ chấp nhận `http://` và `https://`).

**Chi tiết hợp đồng.** Xem [FLOW_02_TRAINING_VIDEO_UPLOAD.md](./FLOW_02_TRAINING_VIDEO_UPLOAD.md).

---

## 2. Liên thông sức khỏe & khóa huấn luyện (Flow 2 ↔ Flow 3)

### F2-02 · P0 · Xử lý buổi đang diễn ra (`IN_PROGRESS`) khi ngựa đổi sang `MONITORING`

**Hiện trạng.** Khi buổi tập cường độ `MEDIUM` hoặc `HEAVY` đang ở trạng thái `IN_PROGRESS` mà bác sĩ chuyển sức khỏe ngựa sang `MONITORING` (không đặt `trainingLocked`), buổi tập không còn đủ điều kiện hoàn thành bình thường nhưng quy tắc hủy khẩn cấp hiện chỉ xét `trainingLocked`, `INJURED`, `QUARANTINE` — dẫn tới trạng thái bị kẹt (không thể hoàn thành, cũng không thể dừng/hủy).

**Yêu cầu sửa.**
- Chốt rõ và đồng bộ phía BE cho `POST /api/training-sessions/{id}/cancel` và `POST /api/training-sessions/{id}/complete` khi buổi đang `IN_PROGRESS` với cường độ `MEDIUM`/`HEAVY` mà ngựa đổi sang `MONITORING`:
  - **Phương án đề xuất:** Cho phép HLV phụ trách dừng và hủy buổi (`cancel` kèm `reason`) khi ngựa bị hạn chế với cường độ của buổi đó (bao gồm `MONITORING` đối với `MEDIUM`/`HEAVY`, không chỉ `trainingLocked`/`INJURED`/`QUARANTINE`).

### F2-03 · P0 · Chốt quy tắc `trainingLocked` với buổi `LIGHT` và tạo giáo án

**Hiện trạng.** FE hiện chặn tạo giáo án mới khi `trainingLocked = true`, nhưng cho phép xếp và bắt đầu buổi cường độ `LIGHT` trên giáo án đã có nếu ngựa đang `trainingLocked = true` (chỉ chặn `MEDIUM`/`HEAVY`). Tài liệu nghiệp vụ gốc nêu mặc định an toàn là chặn lịch mới và chặn bắt đầu tập khi còn khóa (trừ khi có chính sách phục hồi).

**Yêu cầu sửa & xác nhận.**
- Xác nhận quy tắc BE hiện tại cho ngựa `trainingLocked = true`: cho phép buổi `LIGHT` hay chặn toàn bộ mọi cường độ? Phản hồi lại để FE đồng bộ.
- Đảm bảo BE luôn kiểm tra độc lập cả `trainingLocked` và `healthStatus` (`INJURED`, `QUARANTINE`, `MONITORING`) tại các điểm:
  - `POST /api/training-plans` (chặn khi `INJURED`, `QUARANTINE`, hoặc `trainingLocked = true`).
  - `POST /api/training-plans/{planId}/sessions`, `PUT /api/training-sessions/{id}`, `POST /api/training-sessions/{id}/start`, `POST /api/training-sessions/{id}/complete`.
- Đảm bảo **giáo án đầu tiên sau khi gỡ khóa** (`liftedAt` mới nhất chưa có giáo án nào tạo sau đó) bắt buộc phải chọn mẫu thuộc giai đoạn `RECOVERY` ở phía BE (không chỉ dựa vào kiểm tra phía FE).

---

## 3. Phân quyền & đồng bộ nhân sự (`CLUB_MANAGER`, `HEAD_TRAINER`, `GROOM`)

### F2-04 · P0 · Đồng bộ quyền khi Manager đổi HLV phụ trách ngựa đang có giáo án `ACTIVE`

**Hiện trạng.** Manager có thể đổi HLV phụ trách ngựa qua `PUT /api/horses/{id}/responsible-staff` trong khi ngựa vẫn còn giáo án `ACTIVE`. Hiện có nguy cơ lệch giữa `horse.trainerId` (HLV mới) và `plan.trainerId` (HLV cũ), khiến một số thao tác kiểm tra theo `horse.trainerId` (như đổi Groom) còn thao tác khác kiểm tra theo `plan.trainerId` (như sửa/hủy/bắt đầu/hoàn thành/đánh giá buổi tập).

**Yêu cầu sửa.**
- Chốt một nguồn chân lý duy nhất khi đổi HLV cho ngựa đang có giáo án `ACTIVE` (khuyến nghị: cập nhật `plan.trainerId` của giáo án `ACTIVE` sang HLV mới, hoặc chặn đổi HLV khi còn giáo án `ACTIVE` và trả lỗi rõ ràng yêu cầu đóng giáo án trước).
- Áp dụng đồng nhất quyền kiểm tra trên tất cả API: đóng giáo án, tạo/sửa/hủy/bắt đầu/hoàn thành/đánh giá buổi tập, đổi Groom và xử lý cảnh báo vượt ngưỡng.

### F2-05 · P0 · Xác nhận quyền `GROOM` và điều kiện ngày khi đổi Groom

**Hiện trạng.**
- FE hiển thị nút **Bắt đầu buổi tập** (`POST /start`) và **Xác nhận đã tập** (`POST /complete`) cho cả HLV phụ trách và Groom được phân công vào buổi tập đó.
- FE hiện chưa chặn gọi `PUT /api/training-sessions/{id}/groom` đối với các buổi `PLANNED` đã quá ngày (`sessionDate < today`).

**Yêu cầu sửa & xác nhận.**
- Xác nhận BE cấp quyền cho đúng Groom được gán (`session.groomId == currentUser.id`) gọi `POST /api/training-sessions/{id}/start` (vào đúng ngày tập) và `POST /api/training-sessions/{id}/complete` (vào hoặc sau ngày tập), đồng thời từ chối (`403`) nếu Groom không phải người được gán hoặc đã bị thay đổi.
- Với `PUT /api/training-sessions/{id}/groom`: chỉ cho phép khi buổi ở trạng thái `PLANNED`, `sessionDate >= today` (giờ Việt Nam), đúng HLV phụ trách, Groom đang hoạt động và không bị trùng ca trong cùng ngày.

---

## 4. Sinh hiệu sau buổi tập (`VETERINARIAN`)

### F2-06 · P0 · Chặn ghi trùng sinh hiệu & kiểm tra hạn 24 giờ

**Hiện trạng.** FE hiện chỉ ẩn nút "Nhập sinh hiệu" tạm thời trong state cục bộ sau khi lưu; khi tải lại trang, nút có thể xuất hiện lại nếu buổi vẫn trong hạn 24 giờ (hoặc bất cứ lúc nào với buổi `LIGHT`).

**Yêu cầu sửa.**
- Tại `POST /api/training-sessions/{sessionId}/vital-signs`:
  - Chỉ cho phép vai trò `VETERINARIAN` khi buổi ở trạng thái `DONE`.
  - Nếu buổi đã có sinh hiệu (`vitalsRecordedAt != null`), từ chối với HTTP `409` (hoặc xác nhận rõ nếu nghiệp vụ cho phép cập nhật lại).
  - Kiểm tra hạn **24 giờ** kể từ `completedAt` (fallback cuối ngày `sessionDate` theo giờ VN) đối với buổi `MEDIUM` và `HEAVY`; miễn hạn 24 giờ cho buổi `LIGHT`.
- Trả đầy đủ `vitalsRecordedAt`, các chỉ số đã lưu và danh sách `alerts` vừa sinh (nếu vượt ngưỡng) trong response.

### F2-07 · P1 · Validate đầy đủ cận trên/dưới cho chỉ số sinh hiệu

**Yêu cầu sửa.** Validate phía server cho `POST /api/training-sessions/{sessionId}/vital-signs`:
- `heartRateBpm`: bắt buộc, số nguyên từ `20` đến `250` (bpm).
- `temperatureC`: bắt buộc, số thực từ `35.0` đến `42.0` (°C).
- `respiratoryRate`: tùy chọn, nếu có phải là số nguyên từ `4` đến `150` (lần/phút).
- `speedKmh`: tùy chọn, nếu có phải `> 0` và `<= 90` (km/h) (hoặc cận trên theo quy chuẩn thú y/đua ngựa của hệ thống).
- `weightKg`: tùy chọn, nếu có phải `> 0` và `<= 1500` (kg).

---

## 5. Validate Giáo án, Lịch tập & Quyền xem của Chủ ngựa

### F2-08 · P1 · Siết validate tạo giáo án (`POST /api/training-plans`)

**Yêu cầu sửa.**
- `startDate`: không được nhỏ hơn ngày hiện tại theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`) (không cho tạo giáo án bắt đầu/kết thúc trong quá khứ).
- `endDate`: bắt buộc `>= startDate + 6 ngày` (tối thiểu 7 ngày lịch, tính cả ngày bắt đầu và ngày kết thúc).
- `goal`: tối đa `500` ký tự, cho phép rỗng/null.
- Kiểm tra tuổi tối thiểu của ngựa theo `template.minAgeYears` (nếu mẫu có quy định) và trả `400` với thông báo rõ ràng nếu không đạt.
- Không cho phép một ngựa có đồng thời 2 giáo án `ACTIVE` (trả `409`).

### F2-09 · P1 · Siết validate tạo/sửa buổi tập & chuẩn hóa mã lỗi

**Yêu cầu sửa** cho `POST /api/training-plans/{planId}/sessions` và `PUT /api/training-sessions/{id}`:
- `sessionDate`: phải lớn hơn ngày hôm nay theo giờ Việt Nam (`sessionDate > today`), không phải Chủ nhật, và nằm trong khoảng `[plan.startDate, plan.endDate]` của giáo án `ACTIVE`.
- `shift`: bắt buộc thuộc `{MORNING, AFTERNOON}`, từ chối giá trị khác hoặc giờ tự do.
- `distanceM`: bắt buộc, số nguyên trong khoảng `[200, 5000]`.
- `surface`: bắt buộc thuộc `{TURF, DIRT, SYNTHETIC, SAND}`.
- `intensity`: bắt buộc thuộc `{LIGHT, MEDIUM, HEAVY}`.
- `volume`: tối đa `100` ký tự (đã gồm tiền tố `[ENDURANCE]`/`[SPEED]`/`[TRIAL]` nếu có).
- Trùng lịch cùng ngày + cùng ca: chặn trùng ngựa và trùng Groom đối với mọi buổi không thuộc `{CANCELED, MISSED}` (giữ nguyên kiểm tra trùng với buổi `BLOCKED`).
- Khóa sửa và hủy từ ngày tập (`sessionDate <= today`), ngoại trừ hủy do khóa tập / chấn thương / cách ly (và `MONITORING` theo F2-02).
- Trả đúng mã `code` trong body lỗi JSON để FE map thông báo: `SHIFT_HELD`, `SHIFT_FULL`, `SHIFT_ALREADY_BOOKED_FOR_HORSE`, `TRAINING_DAY_LOCKED`.

### F2-10 · P1 · Bảo vệ dữ liệu hiển thị cho Chủ ngựa (`HORSE_OWNER`)

**Yêu cầu sửa.**
- Trên `GET /api/owner/horses/{horseId}/training-sessions` và `GET /api/training-sessions/{id}`:
  - Chặn `403/404` nếu ngựa không thuộc sở hữu của chủ ngựa đang đăng nhập (kể cả khi truy cập trực tiếp bằng ID buổi tập).
  - Khi buổi ở trạng thái `DONE` nhưng chưa được HLV đánh giá (`evaluatedAt == null`), không trả lộ `rating`, `trainerComment`, `videoUrls` và sinh hiệu cho `HORSE_OWNER`.

---

## 6. Nghiệm thu tích hợp Flow 2

1. **Giáo án & khóa tập:** Thử tạo giáo án ngày quá khứ (bị chặn), < 7 ngày (bị chặn), cho ngựa đang khóa/chấn thương/cách ly (bị chặn). Gỡ khóa xong tạo giáo án bằng mẫu không phải `RECOVERY` (bị chặn), chọn mẫu `RECOVERY` (thành công).
2. **Xếp lịch & ca tập:** Thử đặt lịch cho hôm nay, Chủ nhật, ngoài hạn giáo án, trùng ngựa cùng ca, trùng Groom cùng ca, quá giới hạn ca/HLV giữ ca → BE trả đúng mã lỗi.
3. **Đổi HLV khi có giáo án `ACTIVE`:** Manager đổi HLV phụ trách → kiểm tra quyền thao tác nhất quán trên giáo án và các buổi tập của ngựa đó.
4. **Thực hiện & hủy khẩn cấp:** Bắt đầu buổi tập đúng ngày (HLV và Groom được gán); kiểm tra trường hợp ngựa bị khóa hoặc chuyển `MONITORING` khi đang `IN_PROGRESS` (cường độ Vừa/Nặng) → không bị kẹt trạng thái.
5. **Đánh giá & video:** Gửi đánh giá không video (JSON), 1 video, nhiều video (multipart), file rỗng, sai định dạng (`415`), quá dung lượng (`413`), quá 48 giờ (`400`), lỗi ở file thứ 2 (rollback sạch). Mở lại link video sau khi F5 bằng tài khoản HLV và Chủ ngựa.
6. **Sinh hiệu & cảnh báo:** Bác sĩ nhập sinh hiệu hợp lệ (tạo cảnh báo khi vượt ngưỡng), thử nhập lại lần 2 (bị chặn `409`), thử nhập quá 24 giờ với buổi Vừa/Nặng (bị chặn) và buổi Nhẹ (cho phép), thử nhập `speedKmh`/`weightKg` âm hoặc quá lớn (bị chặn `400`).
