# Hệ thống Quản lý Huấn luyện Ngựa đua (HorseMaster · SWP391)

Ứng dụng web **Frontend (ReactJS + Vite)** của Hệ thống Quản lý và Huấn luyện Ngựa đua (**Racehorse Training & Management System**), kết nối trực tiếp với Backend REST API (Spring Boot).

Tài liệu tra cứu chi tiết:
- Hướng dẫn chạy và cấu hình frontend: [frontend/RaceHorse/README.md](./frontend/RaceHorse/README.md)
- Danh sách endpoint API & service: [frontend/RaceHorse/api/README.md](./frontend/RaceHorse/api/README.md)
- Hợp đồng vị trí chấn thương 3D: [BE_INJURY_LOCATIONS_3D.md](./BE_INJURY_LOCATIONS_3D.md)
- Tài liệu tích hợp & kiểm thử theo flow: [Flow 1 Gaps](./frontend/RaceHorse/docs/FLOW_1_ENDPOINT_GAPS.md), [Flow 2 Video Upload](./frontend/RaceHorse/docs/FLOW_02_TRAINING_VIDEO_UPLOAD.md), [Flow 2 BE Proposals](./frontend/RaceHorse/docs/FLOW_02_BE_PROPOSALS.md), [Flow 4 & 5 QA](./frontend/RaceHorse/docs/FLOW_04_05_QA.md).

---

## 1. Phạm vi repo và công nghệ

- **Phạm vi repo:** Chỉ chứa mã nguồn **Frontend** tại `frontend/RaceHorse/`. Không tạo server backend, cơ sở dữ liệu hay kết nối IoT trong repo này; toàn bộ nghiệp vụ dữ liệu, xác thực JWT và phân quyền thật do dự án Backend riêng (`http://localhost:8080`) đảm nhiệm.
- **Công nghệ thực tế (`frontend/RaceHorse/package.json`):**
  - React `^19.3.1`, Vite `^8.4.0`, Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), CSS thông thường.
  - **Three.js `^0.187.0`** cho mô hình chấn thương 3D (Flow 3) và mô phỏng trường đua 3D (Flow 2).
  - ESLint `^10.15.0` cho lint; Node test runner (`node --test tests/*.test.js`) cho unit test.
- **Lệnh chạy tại `frontend/RaceHorse`:**

```bash
npm install
npm run dev      # Khởi động dev server (proxy /api và /uploads tới http://localhost:8080)
npm run build    # Build production (tách chunk Three.js và lazy-load workspace)
npm run preview  # Xem trước bản build
npm run lint     # Kiểm tra ESLint
npm test         # Chạy toàn bộ unit test (node --test tests/*.test.js)
```

---

## 2. Tổng quan 5 vai trò & quyền hạn

RBAC phía frontend được áp dụng đồng thời ở điều hướng, route (`src/App.jsx`, `src/routes/workspaceRoutes.js`) và nút thao tác; backend kiểm tra xác thực và quyền độc lập qua Bearer token.

| Vai trò (`role`) | Phạm vi chính trong hệ thống |
| --- | --- |
| **Horse Owner** (`HORSE_OWNER`) | Đăng ký tài khoản & xác minh email; tạo/sửa/xóa/nộp hồ sơ ngựa & hồ sơ nhập chuồng kèm ảnh, giấy tờ; chọn gói dịch vụ (`BASIC`/`ADVANCED`) và thanh toán phí tháng qua QR PayOS; xem sức khỏe, giáo án, lịch & kết quả buổi tập (chỉ hiện sau khi HLV đánh giá), thành tích đua và chi phí tháng của **ngựa thuộc sở hữu**; quyết định tham gia giải đua. |
| **Club Manager** (`CLUB_MANAGER`) | Quản lý danh sách ngựa, duyệt hồ sơ nhập chuồng, hẹn lịch khám theo ca trực thú y, quản lý hàng chờ, đối chiếu giấy tờ, xếp ô chuồng, phân công HLV/Bác sĩ/Groom phụ trách, xác nhận ngựa rời trung tâm; quản lý ô chuồng & khu chuồng, ca trực bác sĩ, kế hoạch khám định kỳ; quản lý nhân sự/tài khoản, duyệt đơn nghỉ & phân công Groom trực thay; lập/sửa lịch buổi tập; tạo giải đua & nhập kết quả; quản lý kho vật tư, duyệt yêu cầu, kiểm kê, phân bổ chi phí dùng chung và phí gói tháng. |
| **Head Trainer** (`HEAD_TRAINER`) | Xem tổng quan huấn luyện & thể trạng ngựa (phạm vi cá nhân hoặc toàn CLB); lập/đóng giáo án (tối thiểu 7 ngày, mẫu Hồi phục sau khi gỡ khóa); xếp/sửa/hủy lịch buổi tập theo ca; phân công/đổi Groom; bắt đầu, xác nhận hoàn thành và đánh giá buổi tập (kèm upload video); xử lý cảnh báo sinh hiệu vượt ngưỡng; đề xuất/sửa khẩu phần ăn; đăng ký ngựa tham gia giải đua; xem bản đồ sức khỏe và báo sự cố chuồng trại. |
| **Veterinarian** (`VETERINARIAN`) | Khám nhập chuồng theo hàng đợi được giao và ra kết luận đủ điều kiện; xem bản đồ sức khỏe toàn trại; khám định kỳ, khám điều trị & khám sự cố kèm đánh dấu vị trí chấn thương trên **mô hình 3D**, kê đơn thuốc (tự động trừ kho) và ghi chú bệnh án; chủ động đặt và gỡ **khóa huấn luyện**; nhập sinh hiệu sau buổi tập & xử lý cảnh báo vượt ngưỡng; quản lý chăm sóc dự phòng (mẫu chung, theo dõi theo khu, tiêm phòng/tẩy giun/móng); duyệt/trả lại khẩu phần ăn; xem và yêu cầu vật tư y tế. |
| **Groom / Stable Hand** (`GROOM`) | Xem danh sách ngựa đang phụ trách hoặc trực thay; thực hiện và xác nhận chăm sóc hằng ngày (cho ăn, vệ sinh, cho thuốc theo từng liều) và xem khẩu phần đang áp dụng; xem lịch tập được giao, bắt đầu/xác nhận hoàn thành buổi tập đúng ngày; báo sự cố chuồng trại kèm ảnh; gửi yêu cầu vật tư và ghi nhận sử dụng dụng cụ dùng chung; gửi đơn xin nghỉ phép và theo dõi trực thay. |

---

## 3. Luồng công khai & Xác thực

- **Trang chủ công khai (`/`):** Giới thiệu dịch vụ chăm sóc, bảng giá gói dịch vụ (Cơ bản / Nâng cao), danh sách ngựa nổi bật trong CLB và bản đồ vị trí HorseMaster.
- **Xác thực (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/change-password`):**
  - Chủ ngựa tự đăng ký và xác minh email bằng mã xác thực; hỗ trợ gửi lại mã và quên/đặt lại mật khẩu.
  - Tài khoản nhân viên do Club Manager tạo; hỗ trợ ép đổi mật khẩu lần đầu (`mustChangePassword`) và kiểm tra giới hạn 72 byte UTF-8 (BCrypt).
  - Phiên đăng nhập lưu token và `expiresAt` từ BE trong `localStorage` (tự hết hạn, không gia hạn ngầm phía client; tự đăng xuất khi gặp `401`).
- **Thông báo & Hồ sơ cá nhân:** Trung tâm thông báo có đếm chưa đọc, đánh dấu đã đọc và điều hướng đúng màn hình đích theo từng vai trò; mỗi vai trò có trang xem hồ sơ cá nhân và đổi mật khẩu riêng.

---

## 4. Chi tiết 5 luồng nghiệp vụ chính

Toàn bộ 5 luồng đã được triển khai trên frontend và liên thông chung một bộ dữ liệu ngựa, ô chuồng, trạng thái sức khỏe, khóa tập, kho vật tư và chi phí từ Backend.

### Flow 1 — Quản lý Hồ sơ, Tiếp nhận Nhập chuồng & Rời trung tâm
- **Luồng nhập chuồng:** Chủ ngựa hoàn thiện hồ sơ cá nhân (địa chỉ, CCCD/MST) → tạo hồ sơ ngựa & hồ sơ nhập chuồng nháp (kèm ảnh, phả hệ cha/mẹ, chọn gói dịch vụ và tải giấy tờ bắt buộc) → nộp hồ sơ → Manager tiếp nhận, hẹn lịch khám theo ca trực bác sĩ (`vet-shifts`) hoặc đưa vào hàng chờ khi hết ô (`WAITING_STALL`, chủ ngựa xác nhận tiếp tục chờ) → Manager đối chiếu giấy tờ gốc → Bác sĩ được giao khám và ra kết luận → Manager duyệt nhập chuồng (`admit`), chọn ô chuồng trống và phân công nhân sự phụ trách.
- **Vòng đời hồ sơ:** Bản nháp chỉ hiển thị cho chủ sở hữu; hồ sơ đã nộp ở chế độ chỉ xem; hồ sơ bị trả lại được bổ sung và nộp lại cùng hồ sơ; hồ sơ bị từ chối được xóa hoặc chỉnh sửa nộp lượt mới.
- **Quản lý sau nhập chuồng & Rời trung tâm:** Tìm kiếm/lọc ngựa theo tên, mã, trạng thái sức khỏe và tình trạng khóa; quản lý chuyển trạng thái ô chuồng (bảo trì/đóng/mở lại); xác nhận ngựa rời trung tâm (`departure`) tự động trả ô chuồng và hủy lịch tập/chăm sóc chưa diễn ra.

### Flow 2 — Lập & Thực hiện Giáo án Huấn luyện
- Manager phân công HLV phụ trách. HLV tạo hoặc sao chép mẫu, áp dụng cho ngựa và tùy chỉnh giáo án riêng. Khi xếp buổi, hệ thống xác định Groom theo ngày tập. HLV hoặc Groom được giao bắt đầu và xác nhận hoàn thành, có thể thêm ghi chú nội bộ. HLV đánh giá và bác sĩ nhập sinh hiệu độc lập. Chủ ngựa xem kết quả sau khi HLV đánh giá.
- **Quy tắc nghiệp vụ & Validate cốt lõi:**
  - **Giáo án:** Bắt đầu từ hôm nay trở đi (giờ Việt Nam), kéo dài tối thiểu **7 ngày** tính cả hai đầu, mục tiêu tối đa 500 ký tự, không chồng khoảng thời gian giữa các giáo án `ACTIVE` của cùng ngựa. Giáo án đầu tiên sau khi gỡ khóa **bắt buộc dùng mẫu `RECOVERY`**.
  - **Buổi tập và ca tập** được xếp trong thời hạn giáo án, kể cả Chủ nhật và hôm nay nếu ca chưa bắt đầu. Ca sáng từ 08:00 đến 12:00, ca chiều từ 13:00 đến 17:00 theo giờ Việt Nam. BE kiểm tra sức chứa từng ca, HLV giữ ca, lịch trùng của ngựa và giới hạn của gói. FE dùng thông báo của BE khi ca đầy. Cự ly từ 200 đến 5.000 m. Khối lượng gồm cả tiền tố loại bài tối đa 100 ký tự. Khi ca bắt đầu, buổi bị khóa sửa, dời và hủy thông thường.
  - **Trạng thái & Liên thông y tế:** Gồm `PLANNED`, `BLOCKED`, `IN_PROGRESS`, `DONE`, `CANCELED`, `MISSED`. Ngựa `INJURED` hoặc `QUARANTINE` bị chặn mọi cường độ; ngựa đang `trainingLocked` bị chặn tạo giáo án mới và chặn buổi `MEDIUM`/`HEAVY` (giữ buổi `LIGHT` trên giáo án có sẵn); ngựa `MONITORING` chặn bắt đầu buổi `MEDIUM`/`HEAVY` nhưng buổi đang `IN_PROGRESS` cho phép dừng/hủy hoặc xác nhận hoàn thành nếu đã tập xong.
  - **Đánh giá & Video:** Thực hiện trong **48 giờ** sau khi hoàn thành; gửi `application/json` khi không có video và `multipart/form-data` khi có video (tối đa 10 file MP4/WebM/MOV, đọc giới hạn động từ `/api/upload-limits`, timeout 5 phút). Chủ ngựa **chỉ thấy điểm, nhận xét, video và sinh hiệu sau khi HLV đánh giá**.
  - **Sinh hiệu** được ghi một lần. BE trả trạng thái và hạn nhập theo gói lúc hoàn thành. Gói Cơ bản tập Nhẹ cho phép nhập tự nguyện. Gói Cơ bản tập Vừa và gói Nâng cao ở mọi cường độ yêu cầu nhập trong 24 giờ. Nhập trùng trả `409 VITALS_ALREADY_RECORDED`.
  - **Mô phỏng 3D** dùng cự ly, cường độ và loại bài tại lúc mở lượt. BE lưu các mốc theo `runId` và `elapsedMs` để tiếp tục hoặc phát lại. Các thông số mô phỏng tách riêng với số đo của bác sĩ.

### Flow 3 — Quản lý Y tế, Chấn thương, Khóa huấn luyện & Chăm sóc dự phòng
- **Sơ đồ sức khỏe & Khám bệnh:** Bác sĩ xem bản đồ sức khỏe theo 4 trạng thái (`ELIGIBLE`, `MONITORING`, `INJURED`, `QUARANTINE`), xử lý hàng đợi khám nhập chuồng, khám định kỳ theo khu (`routine-exams`), khám điều trị và khám sự cố; bổ sung ghi chú bệnh án và xem lịch sử khám/cân nặng.
- **Mô hình chấn thương 3D & Đơn thuốc:** Đánh dấu một hoặc nhiều vị trí chấn thương trực tiếp trên **mô hình ngựa 3D tương tác (Three.js)** xoay 360° (xem [BE_INJURY_LOCATIONS_3D.md](./BE_INJURY_LOCATIONS_3D.md)); kê đơn thuốc kèm số liều/ngày và định lượng từng liều, tự động trừ kho và ghi nhận chi phí khi lưu phiếu khám.
- **Sự cố chuồng trại (`incidents`):** Groom (ngựa phụ trách/trực thay), HLV và Manager báo cáo sự cố kèm ảnh; Bác sĩ tiếp nhận (`acknowledge`), khám (`exam`) và đóng sự cố (`close`).
- **Khóa huấn luyện (`training-locks`):** Chỉ Bác sĩ thú y có quyền đặt khóa (bắt buộc lý do) và chủ động gỡ khóa riêng sau khi xác nhận hồi phục — đổi trạng thái sức khỏe sang `ELIGIBLE` **không** tự gỡ khóa. Đặt khóa cập nhật ngay trạng thái, báo số buổi bị hủy/tạm chặn và hủy các lượt đăng ký giải đua bị ảnh hưởng.
- **Chăm sóc dự phòng (`preventive-care`):** Quản lý lịch tiêm phòng, tẩy giun và kiểm tra móng (tạo, sửa, hoàn thành tự động sinh lịch kế tiếp, hủy); hỗ trợ cấu hình mẫu chung toàn CLB (`/template`) và bảng theo dõi theo khu chuồng (`/monitoring`).

### Flow 4 — Chăm sóc Chuồng trại, Dinh dưỡng, Kho vật tư & Groom trực thay
- **Chăm sóc hằng ngày (`care-tasks`, `care-log`):** Bác sĩ thêm việc phụ; Groom xác nhận hoàn thành, xác nhận lượng thực tế từng lượt cho thuốc (`MEDICATION`) và báo bất thường; Manager chỉ xem, lọc và tra cứu.
- **Khẩu phần ăn (`diet-plans`):** HLV đề xuất và chỉnh sửa tại `/training/diet-plans`; Bác sĩ duyệt hoặc trả lại kèm lý do; Groom xem khẩu phần đang áp dụng.
- **Kho vật tư & Phân bổ (`supplies`, `supply-requests`, `stock-counts`):** Bác sĩ và Groom tạo yêu cầu vật tư; Manager duyệt, nhập kho và kiểm kê theo từng mặt hàng; Groom/Manager ghi nhận dụng cụ dùng chung (`shared-usage`) và Manager chạy phân bổ chi phí theo tháng cho từng khu (`allocate`).
- **Groom nghỉ phép & Trực thay (`groom-leaves`):** Groom gửi đơn xin nghỉ; Manager duyệt và chỉ định Groom trực thay cho từng ngựa (kiểm tra giới hạn tối đa 2 ngựa/Groom, hỗ trợ chế độ trong ngày / đến ngày cụ thể / đến khi quay lại) và xác nhận khi Groom chính trở lại.

### Flow 5 — Đăng ký Thi đấu, Thành tích & Chi phí / Thanh toán PayOS
- **Giải đua & Thành tích (`races`, `race-entries`, `race-history`):** Manager tạo giải và nhập kết quả thi đấu; HLV kiểm tra điều kiện tham gia (`eligibility`, yêu cầu gói Nâng cao và sức khỏe/khóa hợp lệ) và đăng ký ngựa; Chủ ngựa xác nhận đồng ý hoặc từ chối tham gia trước hạn; tất cả vai trò có quyền đều xem được lịch sử thành tích của ngựa.
- **Chi phí tháng & Gói dịch vụ PayOS (`costs`, `package-fees`, `package-payments`):**
  - Manager và Chủ ngựa tra cứu bảng chi phí theo từng ngựa và từng tháng.
  - Gói dịch vụ gồm **Gói cơ bản (`BASIC`)** (tối đa 3 buổi tập/tuần, không đăng ký đua) và **Gói nâng cao (`ADVANCED`)** (huấn luyện đầy đủ, được đăng ký đua); Chủ ngựa có thể đổi gói và thanh toán phí gói hằng tháng trực tiếp qua **QR PayOS** kèm đồng bộ trạng thái đơn hàng (`sync`).

---

## 5. Bản đồ Route giao diện theo vai trò

| Vai trò | Các đường dẫn chính (`src/App.jsx`, `src/routes/workspaceRoutes.js`) |
| --- | --- |
| **Công khai / Auth** | `/`, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/change-password` |
| **Horse Owner** | `/owner/dashboard`, `/owner/horses`, `/owner/club-horses`, `/owner/dossiers/:id`, `/owner/health`, `/owner/training`, `/owner/training-sessions/:id`, `/owner/races`, `/owner/finance`, `/owner/package-fees`, `/owner/profile` |
| **Club Manager** | `/manager/dashboard`, `/manager/horses`, `/manager/admissions/:id`, `/manager/stalls`, `/manager/staff`, `/manager/vet-shifts`, `/manager/training`, `/manager/daily`, `/manager/routine`, `/manager/health`, `/manager/incidents`, `/manager/races`, `/manager/inventory`, `/manager/finance`, `/manager/package-fees`, `/manager/groom-leaves`, `/manager/access`, `/manager/audit`, `/manager/profile` |
| **Head Trainer** | `/training` (`?view=overview\|plans\|schedule\|alerts\|fitness`), `/training/diet-plans`, `/training/races`, `/training/health`, `/training/incidents`, `/training/profile` |
| **Veterinarian** | `/medical`, `/medical/admissions`, `/vet/admission-exams/:id`, `/medical/health`, `/medical/incidents`, `/medical/training-locks`, `/medical/training` (`?view=pending\|alerts`), `/medical/care`, `/medical/daily`, `/medical/inventory`, `/medical/races`, `/medical/profile` |
| **Groom** | `/groom/horses`, `/groom/daily`, `/groom/training`, `/groom/incidents`, `/groom/inventory`, `/groom/groom-leaves`, `/groom/profile` |
| **Dùng chung theo quyền** | `/race-entries/:id` (`HORSE_OWNER`, `HEAD_TRAINER`, `CLUB_MANAGER`) |

---

## 6. Cấu trúc thư mục chính

```text
frontend/RaceHorse/
├── api/                    # Lớp gọi HTTP (apiClient, httpClient, sessionStore) và các *Service.js theo nghiệp vụ
├── docs/                   # Tài liệu hợp đồng API, báo cáo lỗi BE và kịch bản QA các flow
├── src/
│   ├── App.jsx             # Định tuyến và bảo vệ route theo vai trò
│   ├── routes/             # workspaceRoutes.js — ánh xạ route và link thông báo
│   ├── layouts/            # DashboardShell, ManagerLayout, VetLayout
│   ├── components/         # Thông báo, preview file, control dùng chung
│   ├── features/
│   │   ├── training/       # Flow 2: giáo án, lịch tập, đánh giá/video, mô phỏng 3D Three.js
│   │   ├── medical/        # Flow 3: khám bệnh, mô hình chấn thương 3D Three.js, sự cố, bệnh án
│   │   ├── groom/          # Flow 4: phân công và đơn nghỉ/trực thay của Groom
│   │   └── operations/     # Flow 4 & 5: chăm sóc hằng ngày, khẩu phần, giải đua, kho, chi phí, PayOS
│   └── pages/              # Trang công khai, Auth, Account, Horse Owner, Club Manager, Veterinarian, Groom
└── tests/                  # Unit test cho nghiệp vụ, validation, route và API service
```

---

## 7. Hạng mục giới hạn / đang chờ đồng bộ Backend

- **Audit Log (`/manager/audit`) & Báo cáo doanh thu tổng hợp:** Backend chưa có controller tra cứu; màn hình `/manager/audit` hiển thị rõ trạng thái chưa kết nối thay vì dữ liệu giả.
- **Mô phỏng realtime Flow 2:** Trường đua 3D và biểu đồ nhịp tim/vận tốc trong lúc đang tập là dữ liệu mô phỏng phía frontend (có nhãn rõ ràng và tự dọn timer/WebGL khi rời màn hình), không nối cảm biến IoT thật.
- **Các mục tích hợp đang theo dõi với BE:**
  - Flow 2 (`GET /api/horses/{id}/fitness` cho `HORSE_OWNER`): đang chờ BE lọc sinh hiệu/cân nặng/cảnh báo của buổi chưa đánh giá (xem [FLOW_02_BE_PROPOSALS.md](./frontend/RaceHorse/docs/FLOW_02_BE_PROPOSALS.md)).
  - Flow 3 Chăm sóc dự phòng: kiểm tra BE đã triển khai đủ 3 API `GET/PUT /api/preventive-care/template` và `GET /api/preventive-care/monitoring` mà FE đang gọi.

---

## 8. Quy ước dành cho thành viên và AI khi bảo trì mã nguồn

1. Đọc README này, [frontend/RaceHorse/README.md](./frontend/RaceHorse/README.md) và [frontend/RaceHorse/api/README.md](./frontend/RaceHorse/api/README.md) trước khi sửa mã.
2. Mọi request HTTP phải đi qua `frontend/RaceHorse/api/*Service.js` và `apiClient.js`; cập nhật `api/README.md` mỗi khi thêm/đổi endpoint.
3. Không tự tạo backend/mock server mới, không lưu bí mật/mật khẩu thật trong mã nguồn, không sửa ngoài phạm vi yêu cầu.
4. Giữ đồng nhất kiểm tra quyền ở menu, route và hành động; không bỏ qua kiểm tra khóa huấn luyện hoặc trạng thái `INJURED`/`QUARANTINE` tại điểm thực thi.
5. Sau khi sửa, chạy thực tế `npm test`, `npm run lint` và `npm run build` tại `frontend/RaceHorse` và báo đúng kết quả đã chạy.
