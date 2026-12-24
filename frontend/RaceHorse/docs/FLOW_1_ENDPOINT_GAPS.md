# Flow 1 — Bàn giao FE và BE

## Đối chiếu BE `de9ca47`

- BE đã bổ sung quyền riêng tư của bản nháp, khóa thao tác của chủ ngựa sau khi nộp, dùng chung điều kiện nộp, phân công bác sĩ theo ca trực và xử lý hồ sơ đã khám đang chờ nhân sự.
- FE đã nối chọn ngày, buổi và bác sĩ trong ca trực, đổi bác sĩ trước khi ghi kết quả, lọc hàng chờ khám theo trạng thái và tải giấy tờ qua API có xác thực. Chủ ngựa có thể hủy hồ sơ nháp hoặc bị trả lại.
- Màn hình nhập chuồng đọc lịch trực qua API. Quản lý ca trực và ngày lễ vẫn thao tác qua Swagger. `DossierRequest` vẫn chưa có `weightKg`, nên FE tiếp tục lưu cân nặng qua API lý lịch ngựa.

## Cập nhật 09/12/2026

Đối chiếu Flow 1 trên FE nhánh `thông` và BE `main` (`f10cacd`), dùng Swagger ở localhost, mã nguồn và dữ liệu mẫu.

### FE đã nối

- Manager mở **Chỉnh sửa trạng thái** tại danh sách ngựa để hẹn khám, đổi lịch, đối chiếu giấy tờ và duyệt khi đủ điều kiện. Màn hình tải hồ sơ nhập chuồng mới nhất qua `GET /api/horses/{id}/review` và dùng ID của hồ sơ khi gọi `/api/admissions/{id}/schedule`. Hồ sơ cũ chưa có bản ghi nhập chuồng đi qua `/api/horses/{id}/refer-to-vet`.
- Chủ ngựa sửa hồ sơ `RETURNED`, bổ sung giấy tờ và nộp lại qua cùng ID nhập chuồng. Chi tiết ngựa tải thành tích từ `GET /api/horses/{id}/race-history` và các lần cân từ `GET /api/horses/{id}/medical-history?weightsOnly=true`.
- Bác sĩ mở ca khám từ thông báo và chỉ có thể ghi kết quả từ ngày hẹn, sau khi đối chiếu giấy tờ. API chi tiết xác định ca hiện chờ khám hay chờ kết luận.

### Việc cần sửa ở BE

| Mức | Endpoint | Khoảng trống nghiệp vụ |
| --- | --- | --- |
| Quyền xem bản nháp | `GET /api/horses`, `GET /api/horses/{id}` | FE Manager tải các trạng thái đã nộp, đã duyệt và bị từ chối. Bản nháp bị ẩn cả trong danh sách và khi mở link chi tiết trên FE. BE vẫn trả bản nháp nếu gọi API bằng tài khoản Manager. Cần giới hạn quyền ở BE, kể cả trên giấy tờ, ảnh và bệnh án của bản nháp. |
| Hồ sơ đã nộp chỉ xem | `POST /api/horses/{id}/cancel`, `POST /api/admissions/{id}/cancel`, `POST /api/admissions/{id}/stay-in-queue` | FE Chủ ngựa đã bỏ các thao tác ghi ở trạng thái đã nộp, đã hẹn và đang chờ. BE vẫn cho phép gọi trực tiếp các thao tác hủy hoặc xác nhận tiếp tục chờ theo hợp đồng hiện tại. |
| Chặn phân công | `POST /api/admissions/{id}/schedule`, `/reschedule`, `POST /api/horses/{id}/refer-to-vet` | Hợp đồng chỉ nhận ngày đến, ô chuồng và lý do bỏ qua hàng chờ. Cần nhận và trả thông tin bác sĩ được giao, gửi thông báo cho đúng người. API chi tiết, tải giấy tờ, hàng chờ, ghi khám và lưu kết luận cần kiểm tra phân công. `vetId` lúc `admit` là bác sĩ phụ trách sau nhập chuồng. |
| Kiểm tra điều kiện nộp | `POST /api/horses/{id}/submit` | Đã tạo hồ sơ nhập chuồng và có thể tra qua `/review`. Cần kiểm tra hồ sơ cá nhân, giấy tờ và gửi thông báo cho Manager giống `POST /api/admissions/{id}/submit`. |
| Ca đã khám nhưng thiếu nhân sự | `POST /api/admissions/{id}/admit` và `/wait` | Khi hết năng lực nhân sự, BE hướng dẫn đưa vào hàng chờ nhưng `/wait` chỉ nhận `SUBMITTED`. Cần chốt thao tác tiếp theo cho ca `SCHEDULED`, cách giữ kết quả khám và ô chuồng. |
| Trạng thái hàng chờ | `GET /api/admissions/exam-queue` | Trả cả ca chưa khám và ca đã khám chờ kết luận. Bản tóm tắt bỏ trường `exam`, khiến FE chỉ có thể phân biệt khi mở chi tiết. Cần trả trạng thái của từng ca trong danh sách. |
| Xác nhận chờ | `POST /api/admissions/{id}/stay-in-queue` | Cần từ chối xác nhận khi chưa có yêu cầu còn hiệu lực. |
| Cân nặng trong hồ sơ nhập chuồng | `POST /api/admissions`, `PUT /api/admissions/{id}` | Đã hỗ trợ giống và tiền sử sức khỏe. FE lưu cân nặng bằng một yêu cầu `PUT /api/horses/{id}` riêng. Thêm `weightKg` vào hồ sơ nhập chuồng nếu cần lưu trong cùng giao dịch. |

Dữ liệu mẫu Thiên Mã và Phong Vân trả đăng ký `APPROVED` trong khi hồ sơ nhập chuồng còn xử lý. FE dùng hồ sơ nhập chuồng làm căn cứ cho các nút trong hộp thoại. Lục Bảo cũng có hồ sơ nhập chuồng `REJECTED` nhưng ngựa mang trạng thái `APPROVED`, nên BE chưa cho xóa hoặc nộp lại mẫu này. Ca từ chối mới chuyển cả hồ sơ và ngựa sang `REJECTED`.

<details>
<summary>Đối chiếu cũ ngày 06/12/2026</summary>

Các bảng dưới đây lưu kết quả đối chiếu trước khi nối các API ở trên.

Ngày rà soát: **06/12/2026**. Đối chiếu frontend hiện tại với backend `SWP391-Racehorse-BE`, nhánh `feature/horse-admission`, commit `637d253`.

**Cập nhật tích hợp:** Frontend đã nối tạo ngựa, thêm giấy tờ, chuyển thú y và ghi kết quả khám vào UI. Các mục F1-01–F1-04 dưới đây ghi lại hiện trạng trước khi tích hợp và hợp đồng dùng để kiểm thử. Bản FE hiện cho nhập/sửa microchip, số đăng ký và ID cha/mẹ, giữ các trường này khi cập nhật; thêm chi tiết hồ sơ cho chủ ngựa, lọc sức khỏe ở chủ ngựa/quản lý, và xóa bản nháp/bị từ chối qua API. Lọc sức khỏe chạy trên danh sách đã tải. Không tạo/sửa hồ sơ thay chủ ngựa bằng vai trò quản lý khi BE chưa cho phép.

Schema MySQL local đã được kiểm tra lại sau khi áp dụng migration: `horses.photo_url` cho phép NULL, `deleted` có mặc định 0. Lỗi tạo nháp do `photo_url NOT NULL` ghi nhận trước đây không còn là kết luận cho schema này. Backend đối chiếu hiện tại là nhánh `main`, commit `01c06d4`, kèm các sửa lỗi biên dịch local.

Phần còn phụ thuộc BE: `HorseResponse` chưa trả khóa tập hoặc tên chủ/mã chuồng; lịch sử khám định kỳ/tái khám chỉ dành cho thú y; giấy tờ ngựa và giấy tờ tiếp nhận là hai nguồn tách riêng, và thú y chưa được đọc giấy tờ ngựa chưa duyệt. FE không gọi endpoint ngựa chưa duyệt bằng token thú y để vượt quyền.

## 1. Phạm vi

[README gốc](../../../README.md) gọi Flow 1 là **quản lý hồ sơ và lý lịch ngựa**. Backend gọi Flow 01 là **đăng ký chủ ngựa và nhập chuồng**. Tài liệu này ghi các điểm còn thiếu của phần hồ sơ/nhập trại đang có; các khoảng trống về dữ liệu lý lịch được ghi riêng ở mục 5.

Luồng cần hoàn thành trên UI: **tạo hồ sơ → tải ảnh/giấy tờ → nộp hồ sơ → quản lý chuyển thú y → bác sĩ ghi lần khám → quản lý duyệt và xếp chuồng**.

Các kết luận dựa trên controller, DTO, service backend và mã frontend. Chưa kiểm thử HTTP hoặc nghiệm thu luồng chạy thực tế. Danh sách endpoint toàn dự án nằm trong [hướng dẫn API](../../../API.md).

## 2. Bốn endpoint cần tích hợp trước

Đây là các điểm thiếu trên luồng `/api/horses` đang được frontend sử dụng, nối sang khám nhập chuồng. Bảng này không yêu cầu xây thêm một luồng tiếp nhận song song.

| Mã | Method | Endpoint | Người thao tác | Hiện trạng và ảnh hưởng |
| --- | --- | --- | --- | --- |
| F1-01 | POST | `/api/horses` | `HORSE_OWNER` | Service chỉ có PUT sửa ngựa đã tồn tại; UI chưa tạo được hồ sơ đầu tiên |
| F1-02 | POST | `/api/horses/{horseId}/documents` | Chủ ngựa sở hữu hồ sơ | UI chỉ thay/xóa giấy tờ có sẵn; danh sách rỗng chưa thêm được file đầu tiên |
| F1-03 | POST | `/api/horses/{horseId}/refer-to-vet` | `CLUB_MANAGER` | Thiếu bước tạo/chuyển hồ sơ tiếp nhận sang chờ thú y, làm ngắt luồng sau khi chủ ngựa nộp |
| F1-04 | POST | `/api/admissions/{admissionId}/exam` | `VETERINARIAN` | UI chỉ kết luận lần khám đã có; chưa nhập được lần khám ban đầu |

### File cần bổ sung

| Mã | Service chứa lời gọi API | Màn hình cần nối thao tác |
| --- | --- | --- |
| F1-01 | [horseService.js](../client-api/horseService.js) | [MyHorses.jsx](../src/pages/horse-owner/MyHorses/MyHorses.jsx): thêm form tạo mới |
| F1-02 | [horseService.js](../client-api/horseService.js) | [HorseRegistration.jsx](../src/pages/horse-owner/MyHorses/HorseRegistration.jsx): thêm upload mới khi chưa có giấy tờ |
| F1-03 | [managerService.js](../client-api/managerService.js) | [LiveHorsesPage.jsx](../src/pages/club-manager/LiveHorsesPage.jsx): thêm thao tác chuyển thú y |
| F1-04 | [admissionService.js](../client-api/admissionService.js) | [AdmissionExams.jsx](../src/pages/veterinarian/AdmissionExams/AdmissionExams.jsx): thêm form ghi lần khám |

Các lời gọi mới tiếp tục dùng `apiRequest()` trong [apiClient.js](../client-api/apiClient.js).

### Hợp đồng cần dùng khi tích hợp

| Mã | Request | Response thành công theo controller |
| --- | --- | --- |
| F1-01 | JSON `SaveHorseRequest`; bắt buộc `name`, `sex`; `external: false`; backend xác định chủ sở hữu từ phiên đăng nhập | `201`, `HorseResponse`; `id` là ID ngựa, `registrationStatus: DRAFT`, mã ngựa do backend sinh |
| F1-02 | Query `docType` bắt buộc; multipart part `file` | `201`, `HorseDocumentResponse`; `id` là ID giấy tờ |
| F1-03 | JSON `PapersCheckRequest`: `papersMatch: true`; `scannedMicrochipId` tùy chọn | `200`, `HorseResponse`; `id` vẫn là ID ngựa |
| F1-04 | JSON `AdmissionExamRequest`; bắt buộc `diagnosis`, `healthStatus`, `fitForTraining` | `200`, `AdmissionResponse`; `id` là ID hồ sơ tiếp nhận, `horse.id` là ID ngựa, `exam.id` là ID lần khám |

Các điều kiện cần giữ:

- **F1-01:** `name` tối đa 100 ký tự; ngày sinh không nằm trong tương lai; cân nặng nếu nhập phải từ 0,1 kg. Chủ ngựa không được tạo hồ sơ cho người khác.
- **F1-02:** chỉ sửa hồ sơ của mình ở trạng thái `DRAFT` hoặc `REJECTED`. `docType` nhận `REGISTRATION_PAPER`, `OWNERSHIP_PROOF`, `VACCINATION_BOOK` hoặc `OTHER`. Đọc giới hạn upload từ `GET /api/upload-limits`; nhóm giấy tờ ngựa và giấy tờ tiếp nhận có hợp đồng riêng.
- **F1-03:** ngựa phải `SUBMITTED`, có ảnh, chủ sở hữu đang hoạt động và chưa nhập chuồng. Microchip nếu quét phải đủ 15 số và khớp hồ sơ. Endpoint hiện tạo/chọn hồ sơ tiếp nhận, hẹn ngày đến là hôm nay và đối chiếu giấy tờ.
- **F1-04:** hồ sơ tiếp nhận phải `SCHEDULED`, đã tới ngày hẹn và chưa có lần khám. `weightKg` tùy chọn trong khoảng 50–1500 kg; `examFee` không âm. `approvedForAdmission` có thể để trống để kết luận sau bằng `exam-decision` đã tích hợp.

**Phân biệt ID:** sau F1-03, gọi `GET /api/horses/{horseId}/review` để lấy `AdmissionResponse.id`, hoặc lấy ID từ hàng đợi khám. Dùng ID hồ sơ tiếp nhận đó cho F1-04. Không lấy `HorseResponse.id` từ kết quả chuyển thú y để gửi vào URL khám.

### Vì sao hai bước cuối đang bị ngắt?

`HorseServiceImpl.submit()` chỉ cập nhật ngựa thành `SUBMITTED/PENDING_ADMISSION`, chưa tạo hồ sơ tiếp nhận. `review()` chỉ trả hồ sơ tiếp nhận đã `SCHEDULED`; nếu chưa có, controller trả `204`. UI quản lý hiện lại cần hồ sơ này để hiện thao tác đối chiếu/duyệt. F1-03 là bước còn thiếu để hồ sơ mới nộp đi tiếp.

Ở màn hình bác sĩ, chưa có `exam` thì UI chỉ hiển thị “Hồ sơ chưa có kết quả khám”. API `exam-decision` hiện có chỉ cập nhật kết luận của lần khám đã tồn tại, nên cần F1-04 để ghi lần khám trước.

## 3. Endpoint liên quan Flow 1 chưa gọi, cần chọn theo luồng

Những endpoint sau cũng đã có ở backend. Chúng phục vụ đăng ký tài khoản, xóa hồ sơ hoặc luồng hồ sơ tiếp nhận riêng; chưa gọi chúng không có nghĩa phải thêm tất cả để hoàn thành bốn bước ở mục 2.

| Method | Endpoint chưa tích hợp | Mục đích | File frontend dự kiến |
| --- | --- | --- | --- |
| POST | `/api/admissions` | Tạo hồ sơ tiếp nhận nháp | `api/admissionService.js` |
| PUT | `/api/admissions/{id}` | Sửa hồ sơ tiếp nhận nháp/bị trả lại | `api/admissionService.js` |
| POST | `/api/admissions/{id}/documents` | Thêm giấy tờ cho hồ sơ tiếp nhận | `api/admissionService.js` |
| DELETE | `/api/admissions/{id}/documents/{docId}` | Xóa giấy tờ của hồ sơ tiếp nhận | `api/admissionService.js` |
| POST | `/api/admissions/{id}/submit` | Nộp hồ sơ tiếp nhận | `api/admissionService.js` |
| GET | `/api/admissions/my` | Chủ ngựa xem danh sách hồ sơ tiếp nhận | `api/admissionService.js` |
| GET | `/api/admissions` | Quản lý xem hàng chờ tiếp nhận | `api/admissionService.js` |
| POST | `/api/admissions/{id}/return` | Trả hồ sơ để bổ sung, kèm lý do | `api/admissionService.js` |
| POST | `/api/admissions/{id}/schedule` | Hẹn ngày ngựa đến theo luồng tiếp nhận riêng | `api/admissionService.js` |
| POST | `/api/admissions/{id}/admit` | Nhận ngựa/xếp chuồng bằng ID hồ sơ tiếp nhận | `api/admissionService.js` |
| POST | `/api/admissions/{id}/reject` | Từ chối bằng ID hồ sơ tiếp nhận | `api/admissionService.js` |

Frontend đã duyệt/từ chối qua `POST /api/horses/{id}/approve` và `/reject`. Backend có chuyển tiếp nghiệp vụ sang `AdmissionService`; cần giữ rõ luồng được chọn thay vì làm hai bộ nút cho cùng thao tác. `GET /api/stalls/available` cũng chưa gọi trực tiếp, nhưng chức năng chọn chuồng đã dùng `GET /api/horses/available-stalls`.

Giấy tờ `/horses/{id}/documents` và `/admissions/{id}/documents` là hai nguồn dữ liệu riêng. Không dùng chung ID giấy tờ hoặc mặc định file của nhóm này tự xuất hiện trong nhóm kia.

## 4. Các thao tác đã có, không ghi thiếu

| Chức năng | Endpoint đã được frontend tích hợp |
| --- | --- |
| Hồ sơ chủ ngựa | `GET/PUT /api/owner/profile` |
| Danh sách, chi tiết và sửa ngựa | `GET /api/horses`, `GET/PUT /api/horses/{id}` |
| Ảnh và giới hạn upload | `GET /api/upload-limits`, `PUT/DELETE /api/horses/{id}/photo` |
| Xem/thay/xóa giấy tờ ngựa | `GET /api/horses/{id}/documents`, `PUT/DELETE /api/horses/{id}/documents/{documentId}` |
| Nộp hồ sơ và xem thông tin xét duyệt | `POST /api/horses/{id}/submit`, `GET /api/horses/{id}/review` |
| Đối chiếu giấy tờ hồ sơ tiếp nhận | `POST /api/admissions/{id}/papers-check` |
| Hàng đợi, chi tiết và tải giấy tờ tiếp nhận | `GET /api/admissions/exam-queue`, `GET /api/admissions/{id}`, `GET /api/admissions/{id}/documents/{docId}/file` |
| Kết luận lần khám đã có | `POST /api/admissions/{id}/exam-decision` |
| Chọn chuồng, duyệt hoặc từ chối ngựa | `GET /api/horses/available-stalls`, `POST /api/horses/{id}/approve`, `POST /api/horses/{id}/reject` |

## 5. Phần hồ sơ/lý lịch cần chốt hợp đồng hoặc bổ sung UI

| Mã | Yêu cầu Flow 1 | Khoảng trống hiện tại | Việc cần chốt |
| --- | --- | --- | --- |
| F1-05 | Lọc theo sức khỏe | Đã có bộ lọc FE trên `healthStatus` của danh sách đã tải; query `status` của BE vẫn là `LifeStatus` | Chỉ bổ sung query BE khi cần lọc/phân trang phía server |
| F1-06 | Cân nặng theo thời gian | `HorseResponse` mới trả `weightKg` hiện tại; chưa thấy API lịch sử cân nặng | Chốt hợp đồng đọc/ghi lịch sử theo ngựa và thời điểm |
| F1-07 | Hiển thị tình trạng khóa tập | Entity `Horse` có `trainingLocked`, nhưng `HorseResponse` chưa trả trường này | Chốt dữ liệu trạng thái khóa cho hồ sơ ngựa; nghiệp vụ đặt/gỡ khóa thuộc Flow 3 |
| F1-08 | Sửa thông tin cha/mẹ | Đã có ô nhập ID cha/mẹ, gợi ý từ danh sách được phép xem, giữ giá trị khi sửa | BE kiểm tra tồn tại, giới tính, ngày sinh và vòng lặp phả hệ |
| F1-09 | Quyền tạo/sửa hồ sơ | README frontend mặc định cho Club Manager tạo/sửa; backend hiện chỉ cho `HORSE_OWNER` tạo/sửa | Chốt lại yêu cầu/phân quyền; không thêm nút tạo của manager rồi gọi API chỉ cho owner |

API lịch tập, bệnh án theo dõi và thành tích để hiển thị trong chi tiết ngựa phụ thuộc các module tương ứng. Tài liệu này không mở rộng thành backlog triển khai Flow 2–5.

README/API_FRONTEND của backend còn nhắc `/api/auth/verify-email` và `/api/auth/resend-code`, nhưng controller hiện tại chưa khai báo hai mapping này. Nếu mở đăng ký có xác minh email, cần chốt lại hợp đồng; không coi chúng là API đã sẵn sàng chỉ từ tài liệu cũ.

## 6. Checklist nghiệm thu sau khi tích hợp

Các mục dưới là kiểm tra cần chạy, chưa phải kết quả đã đạt.

- [ ] F1-01: chủ ngựa tạo được bản nháp từ danh sách rỗng, nhận đúng ID/mã; upload ảnh lỗi thì giữ ID bản nháp để thử lại.
- [ ] F1-02: thêm được giấy tờ đầu tiên, sau đó vẫn xem/thay/xóa được; hiển thị lỗi loại file/dung lượng từ backend.
- [ ] F1-03: hồ sơ mới `SUBMITTED` chuyển được sang thú y; lấy đúng `admissionId` và tải lại hàng đợi khám.
- [ ] F1-04: nhập được lần khám đầu tiên; backend chặn ghi lần khám trùng. Nếu chưa kết luận, có thể dùng thao tác `exam-decision` hiện có sau đó.
- [ ] Quản lý chỉ duyệt/xếp chuồng sau khi đủ điều kiện; hồ sơ và trạng thái ngựa nhất quán khi tải lại trang ở các vai trò.
- [ ] Chủ ngựa không đọc/sửa hồ sơ của người khác khi gọi trực tiếp URL/API; thao tác sai role bị backend từ chối.
- [ ] F1-05–F1-09: ghi nhận quyết định hợp đồng/quyền; kiểm tra bộ lọc, cân nặng, khóa và phả hệ theo phần đã thống nhất.

## 7. Nguồn đối chiếu

Frontend: các file được liên kết ở mục 2, [App.jsx](../src/App.jsx) và [README yêu cầu](../../../README.md).

Backend, tính từ gốc repo `SWP391-Racehorse-BE`:

- `src/main/java/com/rtms/controller/HorseController.java`, `AdmissionController.java`, `RegistrationController.java`, `StallController.java`.
- `src/main/java/com/rtms/dto/request/SaveHorseRequest.java`, `PapersCheckRequest.java`, `AdmissionExamRequest.java`.
- `src/main/java/com/rtms/dto/response/HorseResponse.java`, `HorseDocumentResponse.java`, `AdmissionResponse.java`.
- `src/main/java/com/rtms/service/impl/HorseServiceImpl.java` và `src/main/java/com/rtms/service/AdmissionService.java`.

Khi backend đổi nhánh, DTO hoặc quyền, cần đối chiếu lại các ghi chú trước khi dùng làm danh sách triển khai.

</details>
