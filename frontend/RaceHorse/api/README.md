# Endpoint nằm ở đâu?

**Toàn bộ code gọi API backend nằm trong `frontend/RaceHorse/api/`.** Tìm theo nghiệp vụ trong bảng bên dưới, rồi mở file service tương ứng. Màn hình React import hàm từ service để lấy hoặc lưu dữ liệu.

Repo này chứa frontend; controller triển khai endpoint nằm ở dự án backend riêng. Danh sách dưới đây phản ánh các request trong code frontend hiện tại. Khi cần kiểm tra request/response hoặc quyền truy cập, đối chiếu Swagger của backend đang chạy.

Xem thêm [endpoint còn thiếu hoặc chưa tích hợp](#endpoint-còn-thiếu-hoặc-chưa-tích-hợp) để biết phần cần bổ sung.

Riêng Flow 1, xem [ghi chú endpoint còn thiếu và vị trí cần tích hợp](../docs/FLOW_1_ENDPOINT_GAPS.md).

## Tìm nhanh theo công việc

| Cần sửa/thêm gì? | File cần mở |
| --- | --- |
| Đăng ký chủ ngựa, đăng nhập, đăng xuất | [authService.js](./authService.js) |
| Đổi mật khẩu, lấy tài khoản hiện tại | [accountSessionService.js](./accountSessionService.js) |
| Danh sách, tạo/sửa/nộp hồ sơ ngựa, tải ảnh, hồ sơ chủ ngựa | [ownerService.js](./ownerService.js) |
| Chi tiết ngựa, xóa ảnh, giấy tờ, kết quả xét duyệt, giới hạn upload | [horseService.js](./horseService.js) |
| Nhân sự, chuồng trống, chuyển thú y, duyệt/từ chối ngựa | [managerService.js](./managerService.js) |
| Hồ sơ tiếp nhận, đối chiếu giấy tờ, hàng đợi, kết quả khám, tải giấy tờ | [admissionService.js](./admissionService.js) |
| Thông báo, số chưa đọc, đánh dấu đã đọc | [notificationService.js](./notificationService.js) |
| Gửi HTTP cho service của nhánh và các thao tác bổ sung | [httpClient.js](./httpClient.js), [apiClient.js](./apiClient.js) |
| Đổi backend URL hoặc cấu hình proxy | [apiConfig.js](./apiConfig.js) và [vite.config.js](../vite.config.js) |
| Lưu/xóa token và kiểm tra hạn phiên | [sessionStore.js](./sessionStore.js) |

`managerService.js` nhóm các tác vụ quản lý ở `/api/staff` và `/api/horses`. Danh sách ngựa ở các vai trò dùng `listOwnerHorses()` của nhánh. Backend xác định phạm vi dữ liệu từ phiên đăng nhập.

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

### Xác thực — [authService.js](./authService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| POST | `/api/auth/login` | `login` |
| POST | `/api/auth/register` | `registerOwner` |
| POST | `/api/auth/change-password` | `changePassword` trong `accountSessionService.js` |
| GET | `/api/auth/me` | `restoreSession` trong `accountSessionService.js` |
| POST | `/api/auth/logout` | `logout` |

### API của nhánh cho hồ sơ ngựa/chủ ngựa — [ownerService.js](./ownerService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| GET | `/api/horses` | `listOwnerHorses` |
| POST | `/api/horses` | `createOwnerHorse` |
| PUT | `/api/horses/{id}` | `updateOwnerHorse` |
| PUT | `/api/horses/{id}/photo` | `uploadOwnerHorsePhoto` |
| POST | `/api/horses/{id}/submit` | `submitOwnerHorse` |
| GET | `/api/owner/profile` | `getOwnerProfile` |
| PUT | `/api/owner/profile` | `updateOwnerProfile` |

### API hồ sơ ngựa bổ sung — [horseService.js](./horseService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| GET | `/api/horses/{id}` | `getHorse` |
| DELETE | `/api/horses/{id}` | `deleteHorse`: chủ ngựa xác nhận xóa hồ sơ nháp/bị từ chối, BE kiểm tra điều kiện vòng đời và phả hệ |
| DELETE | `/api/horses/{id}/photo` | `deleteHorsePhoto` |
| GET | `/api/horses/{id}/documents` | `listHorseDocuments` |
| POST | `/api/horses/{id}/documents?docType={docType}` | `saveHorseDocument` |
| GET | `/api/horses/{id}/review` | `getHorseReview` |
| PUT | `/api/horses/{id}/documents/{documentId}?docType={docType}` | `saveHorseDocument` |
| DELETE | `/api/horses/{id}/documents/{documentId}` | `deleteHorseDocument` |
| GET | `/api/upload-limits` | `getUploadLimits` |

Upload ảnh và giấy tờ dùng `FormData` với trường `file`.

### Công việc quản lý — [managerService.js](./managerService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| GET | `/api/staff` | `listStaff` |
| GET | `/api/staff/roles` | `listStaffRoles` |
| POST | `/api/staff` | `saveStaff` |
| PUT | `/api/staff/{id}` | `saveStaff` |
| PATCH | `/api/staff/{id}/status` | `updateStaffStatus` |
| GET | `/api/horses/available-stalls` | `listHorseStalls` |
| POST | `/api/horses/{id}/{action}` | `reviewHorse` — `action`: `refer-to-vet`, `approve` hoặc `reject` |

`listStaff()` nhận query `search`, `page`, `size`. `reviewHorse()` nhận ID ngựa.

### Tiếp nhận/khám nhập trại — [admissionService.js](./admissionService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| GET | `/api/admissions/exam-queue?page={page}&size=20` | `getAdmissionExamQueue` |
| GET | `/api/admissions/{id}` | `getAdmission` |
| POST | `/api/admissions/{id}/papers-check` | `checkAdmissionPapers` |
| POST | `/api/admissions/{id}/exam` | `recordAdmissionExam` |
| POST | `/api/admissions/{id}/exam-decision` | `decideAdmissionExam` |
| GET | `/api/admissions/{id}/documents/{documentId}/file` | `downloadAdmissionDocument` |

ID trong nhóm này là ID hồ sơ tiếp nhận. `downloadAdmissionDocument()` trả về `Blob` để màn hình tạo link tải file.

### Thông báo — [notificationService.js](./notificationService.js)

| Method | Endpoint | Hàm |
| --- | --- | --- |
| GET | `/api/notifications/unread-count` | `getUnreadNotificationCount` |
| GET | `/api/notifications?page={page}&size={size}` | `listNotifications` |
| POST | `/api/notifications/{id}/read` | `markNotificationRead` |

## Endpoint còn thiếu hoặc chưa tích hợp

Đối chiếu Swagger local và source backend `SWP391-Racehorse-BE`, nhánh `feature/horse-admission`, commit `637d253`.

### Backend đã có, frontend chưa gọi

Các bảng này ghi mức độ sử dụng endpoint. Một số endpoint phục vụ luồng thay thế hoặc tính năng mở rộng, nên cần chọn luồng trước khi bổ sung UI.

**Hồ sơ ngựa — `HorseController.java`:** thao tác `DELETE /api/horses/{id}` đã được nối trong màn hình Ngựa của tôi, kèm xác nhận trước khi gửi. Form tạo/sửa chuyển dữ liệu qua `horseForm.js` để giữ định danh và phả hệ; cân nặng bỏ trống được gửi `null`.

**Hồ sơ tiếp nhận — `AdmissionController.java`; bổ sung tại `admissionService.js` nếu chọn luồng hồ sơ tiếp nhận riêng.**

| Method | Endpoint chưa tích hợp | Ghi chú |
| --- | --- | --- |
| POST | `/api/admissions` | Chủ ngựa tạo hồ sơ tiếp nhận nháp |
| PUT | `/api/admissions/{id}` | Chủ ngựa sửa hồ sơ nháp/bị trả lại |
| POST | `/api/admissions/{id}/documents` | Thêm giấy tờ cho hồ sơ tiếp nhận |
| DELETE | `/api/admissions/{id}/documents/{docId}` | Xóa giấy tờ của hồ sơ tiếp nhận |
| POST | `/api/admissions/{id}/submit` | Chủ ngựa nộp hồ sơ tiếp nhận |
| GET | `/api/admissions/my` | Danh sách hồ sơ tiếp nhận của chủ ngựa |
| GET | `/api/admissions` | Quản lý lấy hàng chờ; query `status`, `page`, `size` |
| POST | `/api/admissions/{id}/return` | Trả hồ sơ để bổ sung, kèm lý do |
| POST | `/api/admissions/{id}/schedule` | Hẹn ngày ngựa đến |
| POST | `/api/admissions/{id}/admit` | Nhận ngựa và xếp chuồng |
| POST | `/api/admissions/{id}/reject` | Từ chối hồ sơ tiếp nhận |

**Nhân sự — `StaffAccountController.java`; bổ sung tại `managerService.js` khi làm các chức năng hỗ trợ này.**

| Method | Endpoint chưa tích hợp | Ghi chú |
| --- | --- | --- |
| GET | `/api/staff/{id}` | Chi tiết nhân viên; editor hiện dùng dữ liệu từ danh sách |
| POST | `/api/staff/{id}/reset-password` | Đặt lại mật khẩu tạm cho nhân viên |

**Chuồng — `StallController.java`; chỉ bổ sung lời gọi khi cần hợp đồng response của endpoint này.**

| Method | Endpoint chưa tích hợp | Ghi chú |
| --- | --- | --- |
| GET | `/api/stalls/available` | Frontend đã lấy chuồng trống qua `/api/horses/available-stalls` |

Nhóm `/api/horses` và `/api/admissions` có các thao tác liên quan nhau nhưng dùng ID và giấy tờ riêng. Backend `HorseServiceImpl.approve()` gọi tiếp `AdmissionService.admit()`, và `HorseServiceImpl.reject()` có xử lý hồ sơ tiếp nhận đang chờ. Vì vậy, chưa gọi trực tiếp `/admit` hoặc `/reject` của admissions không đồng nghĩa thiếu toàn bộ chức năng nhận/từ chối ngựa. Không cần tạo hai bộ UI cho cùng một thao tác.

### Chức năng bắt buộc chưa thấy API đầy đủ ở backend này

Đối chiếu [Flow 1–3 trong README gốc](../../../README.md). Các dòng dưới mô tả thao tác còn thiếu; method/URL mới cần thống nhất với backend trước khi viết service. Tên service là vị trí đề xuất khi triển khai, chưa phải file có sẵn.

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

Ở frontend, [TrainingProgress.jsx](../src/pages/horse-owner/TrainingProgress/TrainingProgress.jsx), [HealthRecords.jsx](../src/pages/veterinarian/MedicalRecords/HealthRecords.jsx), [Prescriptions.jsx](../src/pages/veterinarian/Treatments/Prescriptions.jsx), [TrainingLocks.jsx](../src/pages/veterinarian/TrainingLocks/TrainingLocks.jsx) và [CareSchedule.jsx](../src/pages/veterinarian/PreventiveCare/CareSchedule.jsx) còn dùng dữ liệu/xử lý demo. Các trang này chưa được nối vào điều hướng hiện tại; khu thú y hiện hiển thị khám nhập chuồng. Vì vậy cần bổ sung cả API, service và UI để hoàn thành các luồng trên.

### Các lưu ý khác khi ghi nhận phần thiếu

- `GET/PUT /api/owner/profile` đã có service và UI; không ghi thiếu hồ sơ chủ ngựa. Backend cũng đã nhận `sireId`/`damId` qua request sửa ngựa; việc UI chưa cho chỉnh phả hệ là thiếu UI, chưa chứng minh cần endpoint mới.
- `GET /api/staff` backend có query `role` và `active`, nhưng `listStaff()` mới truyền `search`, `page`, `size`. Đây là thiếu bộ lọc trong service/UI, không tính thêm endpoint.
- README backend còn nhắc `/api/auth/verify-email` và `/api/auth/resend-code`, nhưng chưa thấy mapping tương ứng trong controller hiện tại. Chưa coi đây là endpoint đã có; cần chốt lại luồng đăng ký/xác minh với backend.
- Chăm sóc chuồng/dinh dưỡng (Flow 4), thi đấu/thành tích (Flow 5), kho, tài chính và audit là phần tùy chọn/mở rộng theo README gốc. Chưa thấy API controller tương ứng trong backend này; không gộp chúng vào các bước bắt buộc cần hoàn thành trước của Flow 1–3.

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

Khi build để gọi backend ở origin khác, đặt `VITE_API_BASE_URL` trước lúc build và cấu hình CORS phía backend. Xem [README frontend](../README.md) và [Swagger UI của backend local](http://localhost:8080/swagger-ui/index.html).
