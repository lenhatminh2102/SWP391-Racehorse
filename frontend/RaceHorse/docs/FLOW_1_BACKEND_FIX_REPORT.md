# Flow 1 — Báo cáo lỗi và yêu cầu sửa backend

**Phạm vi** · Chủ ngựa nộp hồ sơ → Manager hẹn và phân công khám → bác sĩ khám và kết luận → Manager duyệt và xếp chuồng. Bao gồm các nhánh trả hồ sơ, chờ, từ chối và hủy trong quá trình tiếp nhận.

**Mục tiêu** · Manager chọn ngựa và giao ca khám nhập chuồng cho một bác sĩ cụ thể. Bác sĩ được giao xử lý ca, sau đó Manager duyệt và xếp chuồng dựa trên kết luận khám.

**Căn cứ** · Đối chiếu mã nguồn FE và BE. Các ca nghiệm thu dưới đây đang chờ chạy trên môi trường tích hợp. P0 là hạng mục ưu tiên trước khi FE tích hợp. P1 là hạng mục xử lý nhánh ngoại lệ.

## 1. Chủ ngựa (`HORSE_OWNER`)

### F1-01 · P0 · Đồng nhất điều kiện nộp và nộp lại

**Hiện trạng.** `POST /api/admissions/{id}/submit` yêu cầu hồ sơ cá nhân đầy đủ, ảnh ngựa và ít nhất một giấy tờ. `POST /api/horses/{id}/submit` kiểm tra ảnh và thông tin chủ sở hữu nhưng thiếu hai điều kiện về hồ sơ cá nhân và giấy tờ. FE hiện gọi cả hai API tùy hồ sơ đang có.

**Yêu cầu sửa.** Dùng cùng quy tắc nộp cho cả hai API. Kiểm tra quyền sở hữu, trạng thái được phép nộp, địa chỉ và CCCD hoặc mã số thuế, ảnh ngựa và giấy tờ hợp lệ. Đồng bộ trạng thái đăng ký ngựa và hồ sơ nhập chuồng, đồng thời gửi thông báo cho Manager sau khi nộp thành công.

**Nghiệm thu.** Lần lượt thiếu ảnh, thiếu giấy tờ hoặc thiếu thông tin chủ ngựa thì cả hai API đều từ chối và giữ nguyên trạng thái. Hồ sơ bị trả lại có thể bổ sung rồi nộp lại. Chủ ngựa chỉ được xem, sửa, nộp và hủy hồ sơ của mình. Gửi lại cùng yêu cầu chỉ để lại một hồ sơ đang xử lý.

*Mã BE* · `HorseServiceImpl.submit()`, `AdmissionService.submit()`.

### F1-02 · P1 · Xác nhận tiếp tục chờ

**Hiện trạng.** `stay-in-queue` kiểm tra chủ sở hữu và trạng thái `WAITING_STALL`. API vẫn ghi thời điểm xác nhận khi hệ thống chưa gửi yêu cầu xác nhận, làm thay đổi mốc của lần nhắc tiếp theo.

**Yêu cầu và nghiệm thu.** Chỉ ghi nhận khi có yêu cầu xác nhận còn hiệu lực. Xác nhận sớm, xác nhận lại hoặc xác nhận sau khi hồ sơ đã bị hủy đều giữ nguyên dữ liệu. Chủ ngựa đang được hỏi xác nhận thành công và vẫn giữ vị trí trong hàng chờ.

*Mã BE* · `AdmissionService.stayInQueue()`, `runQueueChecks()`.

## 2. Quản lý câu lạc bộ (`CLUB_MANAGER`)

### F1-03 · P0 · Giao ngựa cho bác sĩ khi hẹn khám

**Hiện trạng.** Hai API `/api/horses/{id}/refer-to-vet` và `/api/admissions/{id}/schedule` dùng `ScheduleArrivalRequest`, hiện thiếu mã bác sĩ khám. Hệ thống thông báo cho cả nhóm thú y.

**Yêu cầu sửa.** Manager chọn ngày và một bác sĩ đang hoạt động, có vai trò `VETERINARIAN`. Áp dụng cùng quy tắc cho cả hai API, kể cả khi đặt hẹn từ hàng chờ. Lưu bác sĩ được giao trên hồ sơ nhập chuồng và gửi thông báo cho người đó khi hẹn thành công. Trả thông tin bác sĩ khám nhập chuồng cho FE.

**Nghiệm thu.** Chọn bác sĩ A thì hồ sơ lưu đúng A và chỉ A nhận thông báo ca khám. Mã bác sĩ thiếu, sai vai trò, không tồn tại hoặc đã vô hiệu hóa đều bị từ chối trước khi giữ ô. Khi hết ô và hồ sơ vào hàng chờ, hệ thống chưa gửi thông báo ca khám.

**Đề xuất cần chốt.** Cho Manager đổi bác sĩ trước khi có kết quả khám, kể cả khi người được giao đã ngừng hoạt động. Bác sĩ cũ mất quyền xử lý và bác sĩ mới nhận thông báo. Với ca cũ chưa có phân công, đưa về danh sách Manager cần gán.

*Mã BE* · `ScheduleArrivalRequest`, `HorseServiceImpl.referToVet()`, `AdmissionService.scheduleArrival()`, `reschedule()`.

### F1-04 · P1 · Xử lý thiếu nhân sự ở bước nhận ngựa

**Hiện trạng.** Bước `admit` có thể trả lỗi do thiếu năng lực bố trí nhân sự và hướng dẫn đưa hồ sơ vào hàng chờ. API `wait` hiện chỉ nhận `SUBMITTED`, trong khi hồ sơ lúc duyệt nhập chuồng là `SCHEDULED`.

**Yêu cầu và nghiệm thu.** Chốt cách Manager xử lý ca đã khám nhưng bị chặn vì thiếu nhân sự. Backend cần trả lý do và thao tác tiếp theo hợp lệ. Ca đủ điều kiện phải có thể tiếp tục khi đã bố trí được nhân sự. Chốt rõ cách giữ kết quả khám và xử lý ô đã giữ nếu chọn chuyển hồ sơ về hàng chờ.

*Mã BE* · `AdmissionService.admit()`, `waitInQueue()`, `ResponsibleStaffService.assignOnAdmission()`.

## 3. Bác sĩ thú y (`VETERINARIAN`)

### F1-05 · P0 · Giới hạn quyền theo người được giao

**Hiện trạng.** `exam-queue` lọc theo trạng thái hồ sơ, giấy tờ đã đối chiếu và kết luận khám. Hàng chờ chưa lọc theo bác sĩ. Mở chi tiết, đọc giấy tờ ngựa trước nhập chuồng, ghi kết quả và lưu kết luận cũng chưa kiểm tra bác sĩ được giao.

**Yêu cầu sửa.** Trong nhóm thú y, chỉ bác sĩ được phân công mới được xem ca, tải giấy tờ và xử lý ca. Áp dụng ở `exam-queue`, chi tiết và file hồ sơ nhập chuồng, nguồn giấy tờ hoặc bệnh án qua API ngựa trước nhập chuồng, `exam` và `exam-decision`. Phản hồi từ chối cả khi dùng liên kết thông báo cũ. Khi lưu lần khám đầu tiên, kiểm tra hồ sơ `SCHEDULED`, đã đến ngày hẹn, Manager đã đối chiếu giấy tờ gốc và hồ sơ chưa có kết quả.

**Nghiệm thu.** Giao ngựa cho bác sĩ A. A mở được hồ sơ từ thông báo, ghi kết quả khi hồ sơ đủ điều kiện và lưu được kết luận nếu đã chọn kết luận sau. Bác sĩ B không thấy ca và bị từ chối ở từng thao tác kể cả khi có ID hồ sơ. Hai yêu cầu ghi khám đồng thời chỉ tạo một kết quả. Sau khi hủy hoặc từ chối hồ sơ, API chặn ghi kết quả và kết luận.

*Mã BE* · `HorseAdmissionRepository.waitingForVet()`, `AdmissionService.canRead()`, `recordExam()`, `decideExam()`, `HorseServiceImpl.requireRecordAccess()`.

## 4. Nghiệm thu Flow 1 và hợp đồng API

- Chạy trọn luồng bằng tài khoản chủ ngựa, Manager và hai bác sĩ. Chủ ngựa nộp → Manager giao bác sĩ A và giữ ô → Manager đối chiếu giấy tờ → A khám và kết luận → Manager duyệt → hồ sơ là `ADMITTED`, ngựa là `ACTIVE` và ô là `OCCUPIED`.
- Chạy lại với kết luận không đủ điều kiện, chủ ngựa hủy và Manager hủy. Xác minh hồ sơ đóng đúng trạng thái và ô đã giữ được trả lại. Hai hồ sơ được duyệt đồng thời chỉ có thể ghi nhận một ngựa vào cùng một ô.
- Gửi lại cho FE hợp đồng API sau khi sửa, gồm trường chọn bác sĩ, dữ liệu phân công trả về, quy tắc cho hồ sơ cũ, lỗi sai quyền hoặc sai trạng thái và một bộ dữ liệu thử có hai tài khoản bác sĩ.
