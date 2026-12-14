# Kiểm thử Flow 4 và 5

Dùng cơ sở dữ liệu thử nghiệm riêng. Chuẩn bị ngựa 5 tuổi đã nhập chuồng, có chủ, HLV, bác sĩ và người chăm. Ngựa đủ sức khỏe và không bị khóa tập.

## Flow 4 · Chăm sóc, vật tư và sự cố

| Người thực hiện | Thao tác | Kết quả cần kiểm tra |
| --- | --- | --- |
| Quản lý | Tạo vật tư thức ăn 30.000 đ/kg rồi nhập 500 kg cho khu có ngựa | Tồn đầu là 500 kg |
| HLV và bác sĩ | HLV mở mục Đề xuất khẩu phần riêng để đề xuất hai bữa. Bác sĩ trả lại có lý do, HLV sửa rồi bác sĩ duyệt áp dụng hôm nay | Hiện đủ các món theo thứ tự bữa. Buổi sáng 3 kg, buổi tối 3,5 kg |
| Hệ thống | Chuẩn bị công việc bằng lịch tự động của BE hoặc dữ liệu thử | Có hai việc cho ăn và một việc dọn chuồng |
| Người chăm | Mở khẩu phần từ công việc rồi thử chọn mã ngựa ngoài phạm vi phụ trách | Chỉ xem được khẩu phần đang áp dụng của ngựa được giao |
| Bác sĩ | Thêm việc tắm ngựa | Việc mới xuất hiện trong danh sách của ngày đã chọn |
| Người chăm | Nhập 2,5 kg cho bữa sáng, thử gửi thiếu lý do, sau đó thêm lý do và đánh dấu bất thường kèm ghi chú | Lần đầu bị chặn với ngưỡng 10%. Lần sau tạo một sự cố, kho còn 497,5 kg và phí thức ăn là 75.000 đ |
| Người chăm và bác sĩ | Từ công việc, chọn Báo sự cố, đính kèm một ảnh rồi gửi. Bác sĩ tiếp nhận và đóng hai sự cố kèm ghi chú | Form chọn sẵn đúng ngựa, thấy ảnh trước khi gửi và có ảnh trong chi tiết báo cáo |
| Quản lý | Lọc công việc, mở nhật ký, mở chi tiết khẩu phần qua danh sách và liên kết trực tiếp | Không có thao tác thêm, sửa, giao lại, xác nhận hoặc duyệt. Không gửi yêu cầu ghi dữ liệu chăm sóc |
| Người chăm và quản lý | Yêu cầu thêm 100 kg, duyệt, xác nhận nhập, tạo và mở lại phiếu kiểm kê | Sổ kho và thực tế đều là 597,5 kg |
| HLV và chủ ngựa | Thử truy cập đường dẫn Chăm sóc và dinh dưỡng, kể cả đường dẫn cũ | Chuyển về trang làm việc của vai trò, không gọi API chăm sóc |
| Chủ ngựa | Mở Chi phí và chọn ngựa | Thấy phí thức ăn đúng ngựa |

## Flow 5 · Giải đua

1. Quản lý tạo hai giải hợp lệ với lệ phí 250.000 đ mỗi giải và một giải giới hạn tuổi từ 6. Sửa cự ly rồi lọc lịch theo ngày.
2. HLV kiểm tra ngựa ở cả ba giải. Giải giới hạn tuổi phải nêu lý do và ẩn nút gửi. Đăng ký hai giải còn lại.
3. Chủ ngựa từ chối giải thứ nhất và duyệt giải thứ hai. HLV gửi lại giải thứ nhất và chủ ngựa duyệt. Tổng chi phí tháng có cả tiền ăn là 575.000 đ.
4. Quản lý hủy lượt thứ hai trước khi đua và trước khi lập hóa đơn. Chi phí còn 325.000 đ. Cả quản lý và chủ ngựa mở được đúng tháng từ lượt đăng ký đã duyệt. HLV không thấy liên kết chi phí.
5. Khi giải thứ nhất đã diễn ra, quản lý nhập hạng 2 rồi sửa thành hạng 1, thời gian 1:23.45 và thưởng 1.500.000 đ. Kiểm tra tab Thành tích của quản lý, chủ ngựa, HLV và bác sĩ. Với ngựa chưa từng thi đấu, tổng là một lần đua và một lần về nhất.

## Phạm vi chạy thử

Ngày 14/12/2026, Chrome chạy bản build FE với Spring Boot tại `6ae1659` và H2 riêng. Dịch vụ lưu ảnh dùng bản thay thế cục bộ. Thời điểm giải đua được điều chỉnh trong dữ liệu thử sau khi duyệt để kiểm tra nhập kết quả. Chưa kiểm tra lưu ảnh trên Cloudinary thật hoặc tác vụ tự hủy theo lịch.

Chạy `npm test`, `npm run lint` và `npm run build` trong `frontend/RaceHorse` để kiểm tra FE. Các bước trên trình duyệt cần chạy riêng với BE.
