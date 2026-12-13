# Báo cáo giao diện HorseMaster

Ngày 13/12/2026. Trang chủ, đăng nhập và đăng ký đã được cập nhật theo yêu cầu bổ sung, dùng chung logo ngựa và bảng màu nâu. Không tạo đường dẫn mới, thay quyền, thêm dữ liệu mẫu vào ứng dụng hoặc thay hợp đồng API.

## Các màn hình đã cập nhật

| Nhóm | Đường dẫn | Nội dung |
| --- | --- | --- |
| Công khai | `/`, `/login`, `/register` | Đồng bộ màu thanh điều hướng, phần giới thiệu, bảng xem trước, chân trang, biểu mẫu, logo và biểu tượng tab. |
| Tài khoản | `/forgot-password`, `/verify-email`, `/change-password` | Màn hình khôi phục, xác minh và đổi mật khẩu lần đầu. Phân biệt các bước bằng email, mã xác nhận và mật khẩu. |
| Chủ ngựa | `/owner/dashboard`, `/owner/club-horses`, `/owner/horses`, `/owner/dossiers/:id` | Tổng quan, danh sách trong CLB, tìm và lọc, chi tiết, thêm và sửa, lý lịch, thành tích, giấy tờ, nộp và theo dõi nhập chuồng. Tổng quan hiển thị tối đa bốn ngựa mới vào CLB. |
| Chủ ngựa | `/owner/profile`, `/owner/health`, `/owner/training`, `/owner/training-sessions/:id` | Chỉnh hồ sơ và mật khẩu, bệnh án, khóa tập, chi phí y tế, giáo án, thể trạng và chi tiết buổi tập. |
| Quản lý | `/manager`, `/manager/dashboard`, `/manager/horses`, `/manager/admissions/:id`, `/manager/stalls`, `/manager/vet-shifts` | Tổng quan, hàng chờ, hồ sơ ngựa, sơ đồ chuồng, xếp ngựa và ca trực. |
| Quản lý | `/manager/staff`, `/manager/access`, `/manager/profile`, `/manager/training`, `/manager/health`, `/manager/incidents` | Nhân sự, lọc tài khoản, danh sách vai trò, hồ sơ, phân công huấn luyện viên, giáo án, lịch tập, sức khỏe và sự cố. |
| Quản lý | `/manager/inventory`, `/manager/finance`, `/manager/audit` | Mỗi trang giải thích giới hạn dữ liệu riêng. Chưa có dịch vụ cho ba màn hình này. |
| Thú y | `/medical`, `/medical/admissions`, `/vet/admission-exams/:id`, `/medical/health`, `/medical/care`, `/medical/training-locks`, `/medical/incidents`, `/medical/training`, `/medical/profile` | Hàng chờ, khám, điều trị, kê đơn, chấn thương, dự phòng, khóa tập, sự cố, sinh hiệu và hồ sơ. `/medical/prescriptions` chuyển tới khám và điều trị như cũ. |
| Huấn luyện viên trưởng | `/training`, `/training?view=plans`, `/training?view=schedule`, `/training?view=alerts`, `/training/health`, `/training/incidents`, `/training/profile` | Tổng quan, giáo án, lịch theo tuần, buổi tập, thể trạng, cảnh báo, sức khỏe, sự cố và hồ sơ. |
| Nhân viên chăm ngựa | `/groom/training`, `/groom/incidents`, `/groom/profile` | Lịch được giao, báo sự cố kèm nhiều ảnh và hồ sơ. |
| Dùng chung | `/race-entries/:id` | Chi tiết đăng ký đua dành cho chủ ngựa, quản lý và huấn luyện viên trưởng. |

Các lối tắt `/owner`, `/dashboard` và `/owner/horses?profile=1` giữ cách chuyển hướng cũ. Dự án không có trang giới thiệu hoặc đặt dịch vụ độc lập. Các thư mục chưa gắn route không được đưa vào menu.

## Màu chủ đạo

Toàn bộ ứng dụng dùng nâu espresso `#351b11`, nâu hạt dẻ `#67371f` và nâu đồng `#87431f`. Nền nâu kem `#efdfce` và bề mặt ngà `#fffaf3` giữ chữ dễ đọc. Bảng màu nằm trong `src/index.css`, khai báo tại `:root`. Các màu báo lỗi, cảnh báo và thành công giữ ý nghĩa ban đầu.

## Thành phần và hành vi

- `DashboardShell`, `DashboardHeading`, `DashboardMetrics`, `ManagerLayout`, `OwnerLayout` và phần giao diện `VetLayout` dùng chung bố cục, tiêu điểm bàn phím và màu nâu. Logo SVG mới nằm ở `src/assets/images/horse-mark.svg`, đi kèm chữ HorseMaster. Ảnh lấy từ bộ Pexels có trong dự án. Không tạo ảnh AI.
- `AccountProfile`, `OwnerProfile`, `PasswordForm` và `passwordRules` dùng GET/PUT `/api/owner/profile` cho địa chỉ, CCCD và mã số thuế. Email và điện thoại chỉ hiển thị theo tài khoản. POST `/api/auth/change-password` kiểm tra ba trường, cho hiện hoặc ẩn riêng, cần tối thiểu 8 ký tự và tối đa 72 byte UTF-8. Dịch vụ kiểm tra token, hạn phiên và người dùng trước khi báo thành công.
- `FilePreview`, `DocumentPicker`, `MyHorses`, `HorseRegistration`, `IncidentWorkspace` và `VetDialog` hiển thị ảnh cạnh ô chọn tệp, phóng to, đóng bằng Escape, thu hồi URL tạm khi đổi ảnh. PDF có ký hiệu riêng. Báo sự cố nhận 1–5 ảnh JPG hoặc PNG, tối đa 5 MiB mỗi ảnh.
- `TrainingWorkspace`, `TrainingSchedule`, `TrainingPlans`, `GroomTraining` dùng thanh chọn ngày từ thứ hai đến chủ nhật. Các biểu mẫu và danh sách trong `pages/club-manager`, `pages/veterinarian`, `pages/horse-owner` và `features/medical` giữ dịch vụ và cơ chế phân quyền cũ.
- Thư mục tiếp tục theo cấu trúc lớp và tính năng hiện có. Các tiện ích Tailwind dùng tiền tố `tw:`. Không di chuyển tệp hay cài thêm thư viện.

## Kết quả kiểm tra

- Trang chủ, đăng nhập và đăng ký đã được kiểm tra riêng tại 320, 390, 768, 820, 1024 và 1440 px. Đã thử điều hướng, đổi mục xem trước, hiện và ẩn mật khẩu, kiểm tra trường bắt buộc. Chưa gửi yêu cầu đăng nhập hoặc tạo tài khoản thật.
- Chrome mở 47 trường hợp còn lại trong bảng, gồm các tab và đường dẫn chuyển hướng. Không phát hiện trang tràn ngang tại 320, 390, 768, 1024 và 1440 px. Có thử đóng menu, truy cập sai vai trò, chuyển ngày, thay ảnh và PDF, xóa một ảnh sự cố, phóng to, Escape, mật khẩu không khớp, API từ chối và cấp phiên mới.
- Đã đọc Swagger trên backend cục bộ. Kiểm thử giao diện dùng phản hồi API cô lập trong trình duyệt. Chưa kiểm chứng toàn bộ thao tác ghi với tài khoản thật, gửi thư, tải tệp thật lên máy chủ hay mọi tổ hợp dữ liệu và quyền.
- ESLint, bản dựng Vite và `git diff --check` đạt. Vite cảnh báo gói JavaScript chính khoảng 569 kB sau rút gọn. Bốn test mới cho mật khẩu, ảnh và lịch tuần đều đạt.
- `npm test` đạt 56/59. Khi chạy lại `tests/trainingRules.test.js` từ HEAD trước thay đổi, cùng ba test bị lỗi. Một test mong giờ tập tùy chọn trong khi Swagger yêu cầu cả hai giờ. Hai test kiểm tra thứ tự và trùng giờ gọi hàm `checkSchedule` đã thiếu ở bản gốc. Giữ nguyên quy tắc và test cũ.
- Design Taste Frontend báo `GATE: FAIL 20 (round 1 of 3)` khi kiểm tra `/forgot-password`. Các mục gồm hero-fill, text-only, cta, copy-headline, off-grid, focus-ring, moment-none, hero-screen (2), section-height, one-section (2), container-edges (6), cut-text và container. Bộ kiểm tra kỳ vọng cấu trúc trang giới thiệu gồm hero, hành động chính và các phần toàn màn hình. Giữ bố cục form tài khoản. Đã xem riêng ảnh chụp di động, kiểm tra tràn ngang và xác nhận ô lọc ngựa hiển thị viền trên phần bao khi có focus. Không miễn trừ tiêu chí.
