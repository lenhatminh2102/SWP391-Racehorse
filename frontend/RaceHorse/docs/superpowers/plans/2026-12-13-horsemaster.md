# Kế hoạch triển khai HorseMaster

Ứng dụng quản lý ngựa đua bằng React 19, Vite và Tailwind 4 với tiền tố `tw:`. Theo yêu cầu bổ sung, đồng bộ màu nâu và logo cả trên trang chủ, đăng nhập và đăng ký. Giữ các quyền và địa chỉ hiện có.

## Thiết kế

Dùng chung khung điều hướng để các vai trò có cùng cách tìm hồ sơ và thông báo. Tách phần công việc theo vai trò để chủ ngựa thấy tiến độ hồ sơ, quản lý thấy chuồng và nhân sự, bác sĩ thấy ca khám, huấn luyện viên và nhân viên thấy lịch. Trên điện thoại, thu menu và xếp nội dung theo chiều dọc.

```
Biểu tượng HorseMaster  | Vai trò / Màn hình       Thông báo  Tài khoản
Điều hướng chính        | Tiêu đề                  Thao tác chính
Các mục con             | Danh sách công việc      Chi tiết
```

Giữ màu espresso #351b11, nâu #67371f, đồng #87431f, cát #f4bf83, xanh #315947 và bề mặt màu ngà. Tiêu đề dùng Bricolage Grotesque, nội dung dùng Be Vietnam Pro. Lời hướng dẫn ngắn, gọi đúng tên hồ sơ và thao tác. Dùng ảnh Pexels sẵn có và biểu tượng ngựa SVG tự vẽ.

## Các bước và kiểm tra

- [x] Dùng `src/layouts/DashboardShell.jsx` cho cả năm vai trò. Kiểm tra menu nhỏ bằng Tab và Escape, mục đang chọn và đường dẫn lồng nhau.
- [x] Dùng `src/components/ui/FilePreview.jsx` cạnh từng ô tệp. Kiểm tra thay ảnh cùng tên, PDF, nhiều ảnh, giải phóng URL và đóng xem lớn.
- [x] Làm mới từng phần trong `src/pages` và `src/features`. Giữ trạng thái chờ, rỗng và lỗi khi máy chủ chưa trả dữ liệu.
- [x] Tại `OwnerProfile.jsx`, dùng PUT hồ sơ hiện có và POST đổi mật khẩu. Kiểm tra xác nhận, giới hạn 72 byte, phản hồi lỗi và thay phiên khi thành công.
- [x] Kiểm tra các trang xác minh, quên mật khẩu và đổi lần đầu, kiểm tra ba trang công khai. Chạy `npm test`, `npm run lint`, `npm run build` cùng kiểm thử trình duyệt trên điện thoại, tablet và máy tính.
