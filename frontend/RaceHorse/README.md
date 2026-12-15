# Frontend RaceHorse

Đây là ứng dụng frontend React + Vite của hệ thống quản lý huấn luyện ngựa đua. Yêu cầu nghiệp vụ, năm vai trò, mức ưu tiên các flow, quy tắc phân quyền và bộ prompt hướng dẫn AI được mô tả trong [README gốc](../../README.md). Đọc tài liệu đó trước khi thay đổi giao diện hoặc nghiệp vụ.

Chạy các lệnh sau tại thư mục `frontend/RaceHorse`:

```bash
npm install
npm run dev
npm run build
npm run preview
npm run lint
npm test
```

`npm test` kiểm tra dữ liệu tạo/sửa hồ sơ: giữ nguyên định danh và cha/mẹ khi sửa, xóa trường tùy chọn, kiểm tra microchip, cân nặng và ngày sinh.

Trong Flow 1, nút **Thêm ngựa** mặc định tạo hồ sơ nhập chuồng nháp. Chủ ngựa có thể chọn chỉ lưu lý lịch, hoặc bổ sung ảnh, giấy tờ và nộp hồ sơ nhập chuồng. Quản lý hẹn lịch, xử lý hàng chờ và xếp chuồng sau khi thú y kết luận. Danh sách chủ ngựa và quản lý tìm kiếm, lọc sức khỏe và trạng thái trên dữ liệu đã tải từ BE.

Form giữ nguyên microchip, số đăng ký và cha/mẹ của hồ sơ khi sửa. Cha/mẹ dùng ID ngựa đã có, với gợi ý từ danh sách được phép xem. Chi tiết hiển thị lịch sử khám, cân nặng và khóa tập từ BE.

## Kết nối Swagger API

Tra cứu [endpoint nằm ở file nào, danh sách method/URL và quy ước thêm API](./api/README.md) trước khi sửa code gọi backend.

Phần còn thiếu của Flow 1 được ghi trong [ghi chú FE bàn giao cho BE](./docs/FLOW_1_ENDPOINT_GAPS.md#việc-cần-sửa-ở-be).

Khởi động backend tại `http://localhost:8080`. Vite chuyển tiếp các request `/api` và `/uploads` đến backend khi chạy `dev` hoặc `preview`. Có thể xem hợp đồng API trong [Swagger UI](http://localhost:8080/swagger-ui/index.html).

- `api/apiConfig.js` chứa địa chỉ backend mặc định và cấu hình proxy.
- `api/apiClient.js` gửi request, gắn Bearer token khi cần và chuẩn hóa lỗi.
- Các file `api/*Service.js` chứa endpoint theo nghiệp vụ để màn hình React gọi qua service.

Đăng nhập bằng tài khoản có sẵn trên backend. Các màn hình nghiệp vụ hiển thị dữ liệu API, kể cả trạng thái danh sách rỗng hoặc lỗi tải. Các màn hình chỉ có dữ liệu mẫu đã được bỏ khỏi điều hướng.

Backend dùng BCrypt để kiểm tra và lưu mật khẩu. Frontend gửi mật khẩu đã nhập theo hợp đồng Swagger, kiểm tra giới hạn 72 byte UTF-8 khi đổi mật khẩu và chỉ lưu token cùng thời điểm hết hạn của phiên. Khi triển khai ngoài localhost, dùng HTTPS cho trang đăng nhập và các request xác thực.

Nếu frontend gọi backend ở origin khác, đặt `VITE_API_BASE_URL` thành origin của backend trước khi build. Backend cần cho phép origin của frontend qua CORS.
