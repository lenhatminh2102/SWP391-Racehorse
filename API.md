# Endpoint nằm ở đâu?

**Toàn bộ code gọi API backend nằm trong `frontend/RaceHorse/api/`.** Tìm theo nghiệp vụ trong bảng bên dưới, rồi mở file service tương ứng. Màn hình React import hàm từ service để lấy hoặc lưu dữ liệu.

Repo này chứa frontend; controller triển khai endpoint nằm ở dự án backend riêng. Danh sách dưới đây phản ánh các request trong code frontend hiện tại. Khi cần kiểm tra request/response hoặc quyền truy cập, đối chiếu Swagger của backend đang chạy.

Xem thêm [endpoint còn thiếu hoặc chưa tích hợp](#endpoint-còn-thiếu-hoặc-chưa-tích-hợp) để biết phần cần bổ sung.

Riêng Flow 1, xem [ghi chú endpoint còn thiếu và vị trí cần tích hợp](./frontend/RaceHorse/docs/FLOW_1_ENDPOINT_GAPS.md).

## Tích hợp với BE `1a557bb`

Các màn hình trong `src/features/operations` dùng `operationsService.js` và `operationFields.js`. Các đường dẫn API bên dưới có tiền tố `/api`.

| Màn hình | API | Quyền thao tác |
| --- | --- | --- |
| Chăm sóc hằng ngày | `care-tasks`, `horses/{id}/care-log` | Bác sĩ thêm việc phụ, Groom xác nhận và báo bất thường. Quản lý chỉ xem, lọc và tra cứu |
| Khẩu phần | `diet-plans`, `horses/{id}/diet-plans`, `horses/{id}/diet` | HLV đề xuất và sửa tại `/training/diet-plans`, bác sĩ duyệt hoặc trả lại, Groom xem khẩu phần đang áp dụng |
| Giải đua | `races`, `races/{id}/eligibility`, `race-entries` | Quản lý tạo giải và nhập kết quả, HLV đăng ký, chủ ngựa quyết định tham gia |
| Thành tích | `horses/{id}/race-history` | Quản lý, HLV, bác sĩ và chủ ngựa xem kết quả theo ngựa được phép truy cập |
| Kho vật tư | `supplies`, `supply-requests`, `stock-counts` | Bác sĩ và Groom yêu cầu vật tư, quản lý duyệt, nhập kho và kiểm kê |
| Dụng cụ dùng chung | `POST supplies/shared-usage` | Groom ghi tại khu mình phụ trách, quản lý ghi tại các khu có tồn kho |
| Phân bổ theo tháng | `POST supplies/shared-usage/allocate?month=YYYY-MM` | Quản lý chạy cho mọi khu chưa phân bổ trong tháng, kết quả trả về `areas` và `entries` |
| Ngựa rời trung tâm | `POST horses/{id}/departure` | Quản lý xác nhận trên hồ sơ ngựa đang hoạt động |
| Cho thuốc | `POST care-tasks/{id}/confirm` | Groom xác nhận lượng thực tế của từng việc `MEDICATION` |
| Chi phí | `horses/{id}/costs` | Quản lý và chủ ngựa xem theo tháng |
| Khám định kỳ | `routine-exams/plans` | Quản lý thiết lập chu kỳ khám và ca theo khu |

Màn hình Chăm sóc và dinh dưỡng chỉ có tại `/groom/daily`, `/medical/daily` và `/manager/daily`. FE không gọi API tạo việc theo lịch hoặc giao lại việc cho quản lý. BE `1a557bb` vẫn cấp hai quyền này cho quản lý ở cấp API.

Khi khám sự cố và tái khám, mỗi dòng `medicines[]` gửi `dosesPerDay` và `doseQuantity`. Bỏ trống lượng mỗi liều để BE chia đều tổng cấp theo số ngày và số liều. Thuốc được trừ kho lúc kê đơn. FE không gọi API xuất kho khi Groom xác nhận.

Với cơ sở dữ liệu MySQL tạo từ bản cũ, kiểm tra bốn cột mới của `prescriptions` và giá trị `SHARED_USE` trong ràng buộc của `supply_transactions` trước khi chạy.

Khi sửa hoặc duyệt, lấy riêng `diet-plans/{id}` để có đủ các món. Phiếu kiểm kê cũng cần gọi `stock-counts/{id}` để xem từng vật tư. Xem [kịch bản kiểm thử Flow 4 và 5](./frontend/RaceHorse/docs/FLOW_04_05_QA.md).

BE chưa có controller để tra cứu Audit Log hoặc báo cáo doanh thu. API danh sách công việc cung cấp gợi ý người chăm theo ngày, không xác nhận được nhân viên đang phụ trách ô chuồng khi phân công buổi tập.

## Tìm nhanh theo công việc

| Cần sửa/thêm gì? | File cần mở |
| --- | --- |
| Đăng ký chủ ngựa, đăng nhập, đăng xuất | [authService.js](./frontend/RaceHorse/api/authService.js) |
| Đổi mật khẩu, lấy tài khoản hiện tại | [accountSessionService.js](./frontend/RaceHorse/api/accountSessionService.js) |
| Danh sách, tạo/sửa/nộp hồ sơ ngựa, tải ảnh, hồ sơ chủ ngựa | [ownerService.js](./frontend/RaceHorse/api/ownerService.js) |
| Chi tiết ngựa, xóa ảnh, giấy tờ, kết quả xét duyệt, giới hạn upload | [horseService.js](./frontend/RaceHorse/api/horseService.js) |
| Nhân sự, chuồng trống, chuyển thú y, duyệt/từ chối ngựa | [managerService.js](./frontend/RaceHorse/api/managerService.js) |
| Hồ sơ tiếp nhận, đối chiếu giấy tờ, hàng đợi, kết quả khám, tải giấy tờ | [admissionService.js](./frontend/RaceHorse/api/admissionService.js) |
| Thông báo, số chưa đọc, đánh dấu đã đọc | [notificationService.js](./frontend/RaceHorse/api/notificationService.js) |
| Gửi HTTP cho service của nhánh và các thao tác bổ sung | [httpClient.js](./frontend/RaceHorse/api/httpClient.js), [apiClient.js](./frontend/RaceHorse/api/apiClient.js) |
| Đổi backend URL hoặc cấu hình proxy | [apiConfig.js](./frontend/RaceHorse/api/apiConfig.js) và [vite.config.js](./frontend/RaceHorse/vite.config.js) |
| Lưu/xóa token và kiểm tra hạn phiên | [sessionStore.js](./frontend/RaceHorse/api/sessionStore.js) |

`managerService.js` nhóm các tác vụ quản lý ở `/api/staff-accounts`, `/api/stalls` và `/api/horses`. Danh sách ngựa ở các vai trò dùng `listOwnerHorses()`. Backend xác định phạm vi dữ liệu từ phiên đăng nhập.

## Cấu trúc và trách nhiệm

```text
frontend/RaceHorse/
├── api/
│   ├── README.md               ← tài liệu tra cứu này
│   ├── apiConfig.js            ← base URL và proxy
│   ├── httpClient.js           ← HTTP client của nhánh
│   ├── apiClient.js            ← apiRequest(), apiAssetUrl(), fetch dùng chung
│   ├── sessionStore.js         ← phiên đăng nhập
│   ├── authService.js          ← xác thực
│   ├── accountSessionService.js ← đổi mật khẩu và xác minh phiên
│   ├── ownerService.js         ← API hồ sơ của nhánh
│   ├── horseService.js         ← API bổ sung cho hồ sơ ngựa
│   ├── managerService.js       ← công việc quản lý
│   ├── admissionService.js     ← tiếp nhận và khám nhập trại
│   └── notificationService.js  ← thông báo
├── src/
│   ├── pages/                 ← màn hình gọi các hàm service
│   ├── layouts/               ← khung trang, đăng xuất, thông báo
│   ├── routes/workspaceRoutes.js ← đường dẫn màn hình theo vai trò
│   └── App.jsx                ← chọn màn hình theo URL
└── vite.config.js             ← dùng proxy từ apiConfig.js
```

Màn hình danh sách gọi `listOwnerHorses()` trong `ownerService.js`, gửi `GET /api/horses` qua `httpClient.js`.

Các URL như `/owner/horses`, `/manager/staff`, `/medical` là route giao diện, tra ở `src/App.jsx` và `src/routes/workspaceRoutes.js`. Endpoint HTTP như `GET /api/horses` được tra trong `api/*Service.js`. Dữ liệu mẫu còn lại ở `demo/`; `src/services/` hiện chỉ có `.gitkeep`.

## Danh sách endpoint đang được frontend gọi

`{id}` và `{documentId}` là tham số đường dẫn.

### Xác thực — [authService.js](./frontend/RaceHorse/api/authService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| POST | `/api/auth/login` | `login` |
| POST | `/api/auth/register` | `registerOwner` |
| POST | `/api/auth/{verify-email,resend-code,forgot-password,verify-reset-code,reset-password}` | `requestAuthCode` |
| POST | `/api/auth/change-password` | `changePassword` trong `accountSessionService.js` |
| GET | `/api/auth/me` | `restoreSession` trong `accountSessionService.js` |
| POST | `/api/auth/logout` | `logout` |

### API của nhánh cho hồ sơ ngựa/chủ ngựa — [ownerService.js](./frontend/RaceHorse/api/ownerService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| GET | `/api/horses` | `listOwnerHorses` |
| POST | `/api/horses` | `createOwnerHorse` |
| PUT | `/api/horses/{id}` | `updateOwnerHorse` |
| PUT | `/api/horses/{id}/photo` | `uploadOwnerHorsePhoto` |
| POST | `/api/horses/{id}/submit` | `submitOwnerHorse` |
| GET | `/api/owner/profile` | `getOwnerProfile` |
| PUT | `/api/owner/profile` | `updateOwnerProfile` |

### API hồ sơ ngựa bổ sung — [horseService.js](./frontend/RaceHorse/api/horseService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| GET | `/api/horses/{id}` | `getHorse` |
| GET | `/api/horses/{id}/medical-history` | `getHorseMedicalHistory` |
| GET | `/api/horses/{id}/race-history` | `getHorseRaceHistory` |
| PUT | `/api/horses/{id}/responsible-staff` | `assignHorseStaff` |
| DELETE | `/api/horses/{id}` | `deleteHorse`: chủ ngựa xác nhận xóa hồ sơ nháp/bị từ chối, BE kiểm tra điều kiện vòng đời và phả hệ |
| DELETE | `/api/horses/{id}/photo` | `deleteHorsePhoto` |
| GET | `/api/horses/{id}/documents` | `listHorseDocuments` |
| POST | `/api/horses/{id}/documents?docType={docType}` | `saveHorseDocument` |
| GET | `/api/horses/{id}/review` | `getHorseReview` |
| PUT | `/api/horses/{id}/documents/{documentId}?docType={docType}` | `saveHorseDocument` |
| DELETE | `/api/horses/{id}/documents/{documentId}` | `deleteHorseDocument` |
| GET | `/api/upload-limits` | `getUploadLimits` |

Upload ảnh và giấy tờ dùng `FormData` với trường `file`.

### Công việc quản lý — [managerService.js](./frontend/RaceHorse/api/managerService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| GET | `/api/staff-accounts` | `listStaff` |
| GET | `/api/staff-accounts/{id}` | `getStaffAccount` |
| GET | `/api/staff-accounts/roles` | `listStaffRoles` |
| GET | `/api/staff-accounts/workload` | `listStaffWorkload` |
| POST / PUT | `/api/staff-accounts[/{id}]` | `saveStaff` |
| POST | `/api/staff-accounts/{id}/{deactivate,reactivate}` | `updateStaffStatus` |
| GET | `/api/staff-accounts/{id}/handover` | `getStaffHandover` |
| POST | `/api/staff-accounts/{id}/reset-password` | `resetStaffPassword` |
| GET | `/api/stalls/available` | `listHorseStalls` |
| GET | `/api/stalls` | `listManagedStalls` đối chiếu danh sách ô trống để loại ô còn lượt xếp chưa kết thúc |
| GET / PUT | `/api/stalls?areaId=…` và `/api/stalls/{id}` | `assignStallGroom` kiểm tra lại ô trước khi gửi `code`, `areaId` và `groomId` mới. Danh sách Groom đang hoạt động lấy từ `listStaffWorkload().grooms`. |
| GET | `/api/stable-areas` | `listStableAreas` |
| PATCH | `/api/stalls/{id}/status` | `updateStallStatus` chuyển ô trống sang bảo trì, đóng hoặc mở lại |
| GET / POST | `/api/horses/{id}/stall-assignments` | `listStallAssignments` và `assignHorseToStall` cho ngựa đã nhập CLB |
| GET | `/api/admissions?status=SCHEDULED&status=WAITING_STALL` | `listCheckedAdmissions` tải thêm chi tiết hồ sơ đã đối chiếu giấy tờ để kiểm tra kết luận của bác sĩ |
| POST | `/api/horses/{id}/{refer-to-vet,reject}` | `reviewHorse` cho ngựa chưa có hồ sơ nhập chuồng |

`listStaff()` chuyển tham số `search` thành query `q` của backend. Có thể gửi thêm `role`, `active`, `page`, `size`. `reviewHorse()` nhận ID ngựa.

### Tiếp nhận/khám nhập trại — [admissionService.js](./frontend/RaceHorse/api/admissionService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| POST / PUT | `/api/admissions[/{id}]` | `saveAdmission` |
| POST | `/api/admissions/{id}/documents?docType={docType}` | `uploadAdmissionDocument` |
| DELETE | `/api/admissions/{id}/documents/{documentId}` | `deleteAdmissionDocument` |
| GET | `/api/admissions/my` | `listOwnerAdmissions` dùng trong danh sách hồ sơ của Chủ ngựa |
| GET | `/api/horses/{id}/review` | `getHorseReview` dùng trong chi tiết hồ sơ của Chủ ngựa và xét duyệt của Manager |
| GET | `/api/admissions/waiting` | `listWaitingAdmissions` |
| POST | `/api/admissions/{id}/{submit,return,schedule,reschedule,wait,cancel,stay-in-queue,admit,reject}` | `changeAdmission` |
| POST | `/api/admissions/{id}/reschedule-request` | Chủ ngựa gửi `{ reason }` tối đa 500 ký tự qua `changeAdmission`. Nếu chọn ngày mong muốn, FE ghi ngày vào lý do. Lịch hiện tại vẫn có hiệu lực. |
| POST | `/api/admissions/{id}/reschedule-request/decline` | Quản lý gửi `{ reason }` để giữ lịch. Để chấp thuận, dùng `reschedule` với ngày hoặc buổi mới. Hồ sơ trả về `rescheduleRequest` cho chủ ngựa và quản lý. |
| GET | `/api/admissions/exam-queue?page={page}&size=100` | `listAdmissionExamQueue` tải các ca được giao, xếp theo cập nhật mới nhất rồi lọc và phân trang tại FE |
| GET | `/api/admissions/{id}` | `getAdmission` |
| GET | `/api/vet-shifts?weekOf={date}` | `listVetShifts`, lọc bác sĩ theo ngày và buổi khi đặt lịch |
| PUT | `/api/admissions/{id}/assigned-vet` | `assignAdmissionVet` |
| POST | `/api/admissions/{id}/papers-check` | `checkAdmissionPapers` |
| POST | `/api/admissions/{id}/exam` | `recordAdmissionExam` |
| POST | `/api/admissions/{id}/exam-decision` | `decideAdmissionExam` |
| GET | `/api/admissions/{id}/documents/{documentId}/file` | `downloadAdmissionDocument` |

ID trong nhóm này là ID hồ sơ tiếp nhận. `downloadAdmissionDocument()` trả về `Blob` để màn hình tạo link tải file.

Nút yêu cầu đổi ngày dành cho chủ ngựa có hồ sơ `SCHEDULED` đã hẹn, chưa có kết quả khám và chưa có yêu cầu `PENDING`. API hiện từ chối đổi lịch sau khi đối chiếu giấy tờ (`papersChecked: true`). Nếu nhận HTTP 409, giao diện hiển thị lý do và tải lại hồ sơ để kiểm tra trạng thái thực tế.

### Thông báo — [notificationService.js](./frontend/RaceHorse/api/notificationService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| GET | `/api/notifications/unread-count` | `getUnreadNotificationCount` |
| GET | `/api/notifications?page={page}&size={size}` | `listNotifications` |
| POST | `/api/notifications/{id}/read` | `markNotificationRead` |

### Flow 2 — [Swagger đang chạy](http://localhost:8080/swagger-ui/index.html) và [trainingService.js](./frontend/RaceHorse/api/trainingService.js)

| Nhóm | Endpoint Swagger | Điểm vào giao diện |
| --- | --- | --- |
| Tổng quan | `GET /api/training/dashboard`, `GET /api/horses/{id}/fitness` | Dashboard Trainer và thể trạng từng ngựa |
| Mẫu giáo án | `GET/POST /api/training-templates`, `PUT /api/training-templates/{id}` | HLV trưởng tạo, nhân bản và sửa theo `editable`. PUT gửi `version` của bản đã mở. |
| Giáo án | `GET/POST /api/training-plans`, `GET/PUT /api/training-plans/{id}`, `PUT /api/training-plans/{id}/close`, `PUT /api/training-plans/{id}/restore` (startDate, endDate, version), `DELETE /api/training-plans/{id}`, `GET /api/training-plans/uncovered-horses` | Giáo án giữ bộ thông số riêng khi áp dụng. HLV phụ trách sửa theo `version`. Khi nhận `PLAN_SESSIONS_OUT_OF_RANGE`, FE hiện từng buổi trong `details` và giữ bản nháp. |
| Mô phỏng | `POST /api/training-sessions/{id}/simulation/runs`, `GET/PUT /api/training-sessions/{id}/simulation`, `GET /api/horses/{horseId}/training-simulations` | HLV phụ trách hoặc Groom được giao ghi một lượt. HLV, Manager và Vet xem được lịch sử theo ngựa trong phạm vi cho phép. Owner không truy cập mô phỏng. |
| Lịch tập | `GET /api/training-sessions`, `GET/PUT /api/training-sessions/{id}`, `POST /api/training-plans/{planId}/sessions`, `POST /api/training-sessions/{id}/{start,cancel,complete,evaluate}` | HLV phụ trách hoặc Groom được giao bắt đầu và xác nhận buổi tập, có thể gửi `completionNote` tối đa 1.000 ký tự. HLV đánh giá. Lịch hiển thị cả buổi đang thực hiện và buổi tạm chặn. |
| Sinh hiệu và cảnh báo | `GET /api/training-sessions/pending-vitals`, `POST /api/training-sessions/{sessionId}/vital-signs`, `GET /api/threshold-alerts`, `PUT /api/threshold-alerts/{id}/handle` | Thú y nhập sinh hiệu trong khu y tế. HLV chỉ xem kết quả của ngựa phụ trách qua `GET /api/training-sessions/vital-signs` (lọc bằng `horseId`, `alertsOnly`, `page`, `size`). Chỉ bác sĩ thú y được xử lý cảnh báo. |
| Groom xin hủy | `POST /api/training-sessions/{id}/cancel-requests` | Groom được giao gửi `{ reason }` cho buổi `PLANNED` hoặc `BLOCKED` trước giờ bắt đầu. Mỗi buổi chỉ có một yêu cầu `PENDING`. |
| Xem yêu cầu hủy | `GET /api/training-session-cancel-requests` | Lọc theo `status` gồm `PENDING`, `APPROVED`, `REJECTED`, `EXPIRED`. Groom xem yêu cầu của mình, HLV xem ngựa phụ trách, Manager chỉ xem. |
| HLV xử lý | `POST /api/training-session-cancel-requests/{id}/approve`, `POST /api/training-session-cancel-requests/{id}/reject` | Duyệt với `{ note }` tùy chọn sẽ hủy buổi. Từ chối cần `{ reason }`, Groom có thể gửi lại khi còn đủ điều kiện. |

Manager dùng `GET /api/staff-accounts/workload` và `PUT /api/horses/{id}/responsible-staff` để phân công HLV. Manager và HLV phụ trách có thể xếp lịch trong ngày và cả Chủ nhật. Gửi `shift` là `MORNING` trước 08:00 hoặc `AFTERNOON` trước 13:00 theo giờ Việt Nam. BE kiểm tra trùng lịch, HLV giữ ca và sức chứa theo cấu hình. FE hiển thị `message` của lỗi `SHIFT_FULL`.

BE tự gán Groom chính hoặc người trực thay theo ngày tập. FE chỉ hiển thị `groomName`, không gửi `groomId` khi tạo hoặc dời lịch. Một Groom có thể chăm nhiều ngựa cùng ca. Khi nhận `NO_GROOM_ASSIGNED`, liên hệ Manager để phân công. Lịch và các yêu cầu đang chờ được cập nhật khi quay lại cửa sổ và định kỳ trong lúc xem.

Khi ca bắt đầu, buổi tập bị khóa sửa và dời lịch. HLV chỉ có thể hủy với lý do khi ngựa bị khóa tập, chấn thương, cách ly hoặc đang theo dõi với buổi Vừa/Nặng. Khi đang theo dõi, có thể xác nhận buổi đã tập nhưng không bắt đầu buổi Vừa/Nặng mới. Khóa tập chặn hoàn thành buổi Vừa/Nặng. Chấn thương và cách ly chặn hoàn thành ở mọi cường độ.

Mỗi lô mô phỏng gửi `runId` và tối đa 500 điểm. Mỗi điểm gồm `elapsedMs` và `payload` chứa `speed` (km/h), `heart` (bpm), `distance` (m), `stage` (giai đoạn). FE tính các chỉ số minh họa theo bài tập, gửi sau mỗi 5 giây mô phỏng, khi tạm dừng và trước khi hoàn thành. BE xác nhận `lastSavedElapsedMs`. Khi xem lại, FE đọc các điểm đã lưu. Dữ liệu này tách riêng khỏi số đo thực tế của Vet.

FE dùng `vitalsStatus` và `vitalsDeadline` do BE xác định theo gói lúc hoàn thành. Vet được ghi khi `PENDING` hoặc tự nguyện với `NOT_REQUIRED`. Khi đã `RECORDED` hoặc `OVERDUE`, form không mở lại. Ghi chú nội bộ và người xác nhận được ẩn với Owner.

Đánh giá dùng JSON nếu không có file và multipart nếu có video. Xem [hợp đồng video](./frontend/RaceHorse/docs/FLOW_02_TRAINING_VIDEO_UPLOAD.md). Sinh hiệu chỉ ghi một lần. FE đọc `recordedAt` từ phản hồi lưu và `vitalsRecordedAt` từ chi tiết buổi tập. Khi nhận `409 VITALS_ALREADY_RECORDED`, FE tải lại kết quả. Vận tốc và cân nặng có thể để trống. Nếu nhập, cả hai phải dương và lần lượt không quá 90 km/h, 1.500 kg.

Chủ ngựa xem lịch mới nhất qua `GET /api/owner/horses/{horseId}/training-sessions?page=0&size=20`. Chỉ hiện kết quả sau khi HLV đánh giá. Thông báo cho chủ ngựa dùng `/owner/training-sessions/{id}`, thông báo bác sĩ dùng `/vet/training-sessions/{id}`.

Phiên đăng nhập lưu token và thời điểm hết hạn trong localStorage. FE dùng expiresAt do BE cấp (mặc định 24 giờ), không gia hạn khi thao tác.

### Flow 3 — Sự cố, khám và khóa huấn luyện

| Nhóm | API đang dùng | Service |
| --- | --- | --- |
| Sự cố | `GET/POST /api/incidents`, `GET /api/incidents/reportable-horses`, `GET /api/incidents/{id}`, `POST /api/incidents/{id}/{acknowledge,exam,close}` | `incidentService.js` |
| Khám và điều trị | `GET /api/treatment/{queue,injury-locations,health-map}`, `GET /api/routine-exams/schedule`, `POST /api/horses/{id}/{routine-exams,treatment-exams}` | `medicalRecordsService.js` |
| Kế hoạch theo bệnh án | `GET /api/horses/{id}/monitoring-plan`, `monitoring` kèm phiếu sự cố hoặc điều trị, `followUpDate` ngoài kế hoạch khi hẹn tái khám | `getMonitoringPlan`, `recordTreatmentExam`, `updateIncident` |
| Phiếu theo ca | `GET /api/horses/{id}/injury-checks?weekOf=YYYY-MM-DD`, `POST /api/horses/{id}/injury-checks?planId=...`, `POST /api/horses/{id}/injury-checks/plans` | `getCheckWeek`, `saveInjuryCheck`, `saveCheckTemplate` |
| Lịch sử bệnh án | `GET /api/horses/{id}/medical-history`, `PATCH /api/medical-records/{id}`, `POST /api/medical-records/{id}/notes` | `horseService.js`, `medicalRecordsService.js` |
| Thuốc và chi phí | `GET /api/supplies?category=MEDICINE`, `GET /api/supplies/stocks`, `GET /api/horses/{id}/costs?month=YYYY-MM` | `medicalInventoryService.js` |
| Khóa tập | `GET/POST /api/horses/{id}/training-lock`, `POST /api/horses/{id}/training-lock/lift` | `trainingLockService.js` |
| Dự phòng | `GET/POST /api/preventive-care`, `PUT /api/preventive-care/{id}`, `POST /api/preventive-care/{id}/{complete,cancel}` | `medicalCareService.js` |
| Đăng ký đua bị ảnh hưởng | `GET /api/race-entries?horseId={id}`, `GET /api/race-entries/{id}` | `raceEntryService.js` |

FE gửi thuốc cùng phiếu khám. API phụ trách trừ kho, ghi chi phí, đóng sự cố và hủy lượt đua theo nghiệp vụ. Sau khi đặt khóa, hiển thị số buổi đã hủy từ `canceledSessions`. Bác sĩ gỡ khóa riêng sau phiếu xác nhận hồi phục và HLV chọn mẫu Hồi phục cho giáo án đầu tiên.

## Endpoint còn thiếu hoặc chưa tích hợp

Cập nhật Flow 1 theo BE `main` (`de9ca47`). Khi hẹn hoặc đổi lịch khám, gửi `arrivalDate` và `shiftType`. Bỏ trống `vetId` để BE tự chọn bác sĩ đang trực. Xem [đối chiếu Flow 1](./frontend/RaceHorse/docs/FLOW_1_ENDPOINT_GAPS.md). Sau khi bác sĩ xác nhận đủ điều kiện, manager chọn ô trống còn hoạt động hoặc ô trống giữ riêng cho hồ sơ. Gửi `stallId` đã chọn qua `POST /api/admissions/{id}/admit`.

### Đối chiếu lịch sử với BE `637d253`

Đối chiếu [Flow 1–3 trong README gốc](./README.md). Các dòng dưới mô tả thao tác còn thiếu; method/URL mới cần thống nhất với backend trước khi viết service. Tên service là vị trí đề xuất khi triển khai, chưa phải file có sẵn.

| Nhóm chức năng | Phần còn thiếu trong hợp đồng/tích hợp | Vị trí frontend dự kiến |
| --- | --- | --- |
| Flow 1: lọc sức khỏe và lịch sử cân nặng | `GET /api/horses` nhận `status` kiểu `LifeStatus`, chưa có bộ lọc `HealthStatus`; response mới có cân nặng hiện tại, chưa thấy API lịch sử cân nặng | `horseService.js` |
| Flow 2: giáo án/giai đoạn | Đọc, tạo, sửa giáo án, mục tiêu và giai đoạn huấn luyện | `trainingService.js` |
| Flow 2: lịch và phân công | Đọc/lập/sửa/hủy buổi tập, phân công nhân viên, kiểm tra trùng giờ và điều kiện sức khỏe/khóa | `trainingService.js` |
| Flow 2: thực hiện/kết quả | Nhận việc, bắt đầu/hoàn thành, ghi chỉ số thực tế/nhận xét, xem lịch sử và tiến độ | `trainingService.js` |
| Flow 3: hồ sơ y tế chung | Đọc/tạo/cập nhật lần khám ngoài khám nhập chuồng, phác đồ, đơn thuốc và lịch tái khám | `medicalService.js` |
| Flow 3: chấn thương/phục hồi | Vị trí, mức độ, ghi chú và lịch sử theo dõi chấn thương | `medicalService.js` |
| Flow 3: sức khỏe/khóa tập | Đọc điều kiện tập; cập nhật sức khỏe; đặt/gỡ khóa kèm lý do, bác sĩ, thời điểm; đồng bộ ảnh hưởng tới buổi tập | `medicalService.js` và `trainingService.js` |
| Y tế dự phòng | Lịch tiêm phòng/tẩy giun/kiểm tra móng và xác nhận hoàn tất hiện còn dùng dữ liệu demo | `medicalService.js` |

Bằng chứng: backend có entity `MedicalRecord` phục vụ khám nhập chuồng, nhưng chưa có controller cho giáo án, buổi tập, hồ sơ y tế tổng quát, đơn thuốc, chấn thương hoặc khóa tập. `Horse` có trường `trainingLocked` nhưng `HorseResponse` hiện chưa trả trường đó; đây còn là thiếu dữ liệu response cần chốt cùng API khóa tập.

Ở frontend, [TrainingProgress.jsx](./frontend/RaceHorse/src/pages/horse-owner/TrainingProgress/TrainingProgress.jsx), [HealthRecords.jsx](./frontend/RaceHorse/src/pages/veterinarian/MedicalRecords/HealthRecords.jsx), [Prescriptions.jsx](./frontend/RaceHorse/src/pages/veterinarian/Treatments/Prescriptions.jsx), [TrainingLocks.jsx](./frontend/RaceHorse/src/pages/veterinarian/TrainingLocks/TrainingLocks.jsx) và [CareSchedule.jsx](./frontend/RaceHorse/src/pages/veterinarian/PreventiveCare/CareSchedule.jsx) còn dùng dữ liệu/xử lý demo. Các trang này chưa được nối vào điều hướng hiện tại; khu thú y hiện hiển thị khám nhập chuồng. Vì vậy cần bổ sung cả API, service và UI để hoàn thành các luồng trên.

### Các lưu ý khác khi ghi nhận phần thiếu

- `GET/PUT /api/owner/profile` đã có service và UI; không ghi thiếu hồ sơ chủ ngựa. Backend cũng đã nhận `sireId`/`damId` qua request sửa ngựa; việc UI chưa cho chỉnh phả hệ là thiếu UI, chưa chứng minh cần endpoint mới.
- `GET /api/staff` backend có query `role` và `active`, nhưng `listStaff()` mới truyền `search`, `page`, `size`. Đây là thiếu bộ lọc trong service/UI, không tính thêm endpoint.
- README backend còn nhắc `/api/auth/verify-email` và `/api/auth/resend-code`, nhưng chưa thấy mapping tương ứng trong controller hiện tại. Chưa coi đây là endpoint đã có; cần chốt lại luồng đăng ký/xác minh với backend.
- Xem phần tích hợp với BE `1a557bb` ở đầu tài liệu để biết các API đã nối cho Flow 4, Flow 5, kho và chi phí.

## Quy ước khi thêm hoặc sửa endpoint

1. Tìm hàm đã có trong bảng và tái sử dụng. Thêm hàm mới vào service cùng nghiệp vụ; khi có nghiệp vụ mới thực sự, tạo `api/<nghiepVu>Service.js` theo tên camelCase hiện tại.
2. Đặt URL và HTTP method trong hàm service có tên mô tả hành động, như `listHorses`, `getHorse`, `saveHorse`. Màn hình gọi hàm này; giữ `fetch`, header và xử lý lỗi HTTP dùng chung trong `apiClient.js`.
3. Dùng `URLSearchParams` cho query, `encodeURIComponent` cho tham số đường dẫn khi cần. Truyền `token` với API yêu cầu xác thực và `signal` khi màn hình cần hủy request. `apiRequest()` mặc định dùng GET; các method ghi dữ liệu cần khai báo rõ.
4. Giữ kiểm tra dữ liệu và xử lý lỗi hiện có. Dùng `body` là object cho JSON, `FormData` cho upload, `responseType: 'blob'` cho tải file theo hợp đồng backend.
5. Cập nhật bảng trong file này cùng lần sửa endpoint để người tiếp theo tra được đúng hàm và vị trí.

Ví dụ một hàm đang có trong `horseService.js`:

```js
import { apiRequest } from './apiClient.js'

export function getHorse({ id, token, signal }) {
  return apiRequest(`/api/horses/${id}`, { token, signal })
}
```

Tại thư mục `frontend/RaceHorse`, tìm nhanh bằng:

```bash
rg -n 'apiRequest\(' api
rg -n '/api/horses' api
rg -n 'getHorse' src api
```

## Backend URL và kiểm tra hợp đồng

`VITE_API_BASE_URL` là địa chỉ backend dùng chung. Nếu để trống, Vite gửi `/api` và `/uploads` qua proxy tới `http://localhost:8080` trong dev và preview. Proxy dành riêng đường dẫn module `.js` dưới `/api/` cho Vite.

Khi build để gọi backend ở origin khác, đặt `VITE_API_BASE_URL` trước lúc build và cấu hình CORS phía backend. Xem [README frontend](./frontend/RaceHorse/README.md) và [Swagger UI của backend local](http://localhost:8080/swagger-ui/index.html).
