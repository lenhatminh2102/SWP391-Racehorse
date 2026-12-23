# Thao tác của Quản lý câu lạc bộ (CLUB_MANAGER)

Tra theo tên màn hình. Nhấn tên đường dẫn để mở trang FE sau khi đăng nhập. [Swagger của BE](http://localhost:8080/swagger-ui/index.html) có mẫu request và response.

- 14 nhóm đầu nằm trên thanh điều hướng. Những mục sau là trang riêng hoặc chức năng dùng chung. Nút có thể ẩn theo trạng thái hồ sơ, ngày hẹn, quyền tài khoản và dữ liệu hiện có.
- GET đọc dữ liệu. POST, PUT, PATCH, DELETE thực hiện nghiệp vụ. Cột bảng liệt kê bảng chính liên quan, không phải mọi bảng đều bị ghi khi gọi API. Tìm kiếm, đổi tab, phân trang và lọc có thể dùng dữ liệu đã tải hoặc gọi lại GET kèm tham số.
- {h} là horses.id, {a} là horse_admissions.id, {stall} là stalls.id, {area} là stable_areas.id, {user} là users.id. Các biến khác là ID tài nguyên tương ứng, trừ {date} dạng YYYY-MM-DD, {month} dạng YYYY-MM và {orderCode} là mã đơn.
- Ví dụ với Ô Truy, mở [hồ sơ nhập chuồng 30009](http://localhost:3000/manager/admissions/30009) hoặc [ngựa 30018](http://localhost:3000/manager/horses?horseId=30018). HR-0018 là mã hiển thị. Xem hồ sơ bằng GET /api/admissions/30009, xem ngựa bằng GET /api/horses/30018.
- Phạm vi kiểm tra gồm mã FE, BE và định nghĩa phương thức, đường dẫn trên OpenAPI tại localhost. Không chạy thử từng giao dịch ghi dữ liệu.


## 1. Tổng quan

[/manager/dashboard](http://localhost:3000/manager/dashboard)

| Thao tác | API | Bảng chính |
|---|---|---|
| Đếm ngựa đang hoạt động và tài khoản hiển thị qua `totalItems` | `GET /api/horses?status=ACTIVE&size=1`<br>`GET /api/staff-accounts?size=1` | `horses`, `users`, `staff_profiles` |
| Đếm ô theo trạng thái, kiểm tra ô có phân công chưa kết thúc | `GET /api/stalls`<br>`GET /api/stalls/available` | `stable_areas`, `stalls`, `horses`, `stall_assignments` |
| Đếm hồ sơ và xem tối đa ba hồ sơ mỗi nhóm | `GET /api/admissions?status=SUBMITTED,WAITING_STALL,SCHEDULED,RETURNED&size=50`. Nếu còn trang tiếp theo, gọi `GET /api/admissions?status={status}&size=3` cho từng nhóm để lấy đúng tổng. | `horse_admissions`, `horses`, `users` |

Dashboard lưu kết quả từng phần trong bộ nhớ tối đa 10 giây theo phiên. FE xóa cache sau khi ghi dữ liệu thành công hoặc đổi phiên.

## 2. Đàn ngựa và nhập chuồng

[/manager/horses](http://localhost:3000/manager/horses)

| Thao tác | API | Bảng chính |
|---|---|---|
| Tìm, lọc theo sức khỏe và trạng thái, mở lý lịch | `GET /api/horses`<br>`GET /api/horses/{h}` | `horses` |
| Tạo nháp cho chủ ngựa bằng ownerId | `POST /api/horses` | `horses`, `horse_code_counter` |
| Sửa lý lịch khi được phép | `PUT /api/horses/{h}` | `horses` |
| Xem giấy tờ ngựa và thông tin xét duyệt | `GET /api/horses/{h}/documents`<br>`GET /api/horses/{h}/review` | `horse_documents`, `horses`, `horse_admissions` |
| Mở giấy tờ theo nguồn hoặc dùng fileUrl công khai nếu được cấp | `GET /api/horses/{h}/documents/{doc}/file`<br>`GET /api/admissions/{a}/documents/{doc}/file` | `horse_documents`, `admission_documents` |
| Xem bệnh sử | `GET /api/horses/{h}/medical-history` | `medical_records` |
| Xem hồ sơ nhập chuồng và giấy tờ, xem hàng chờ | `GET /api/admissions/{a}`<br>`GET /api/admissions/waiting` | `horse_admissions`, `admission_documents`, `previous_race_records`, `horses` |
| Hẹn khám hoặc hẹn lại từ hàng chờ | `POST /api/admissions/{a}/schedule` | `horse_admissions`, `stalls` |
| Đổi lịch hoặc chấp nhận yêu cầu đổi lịch | `POST /api/admissions/{a}/reschedule` | `horse_admissions`, `stalls` |
| Từ chối yêu cầu đổi lịch | `POST /api/admissions/{a}/reschedule-request/decline` | `horse_admissions` |
| Tra ca trực và bác sĩ hiện có | `GET /api/vet-shifts`<br>`GET /api/staff-accounts/workload` | `vet_shifts`, `users`, `horses` |
| Đổi bác sĩ khám | `PUT /api/admissions/{a}/assigned-vet` | `horse_admissions` |
| Trả hồ sơ để bổ sung | `POST /api/admissions/{a}/return` | `horse_admissions`, `horses` |
| Đưa vào hàng chờ | `POST /api/admissions/{a}/wait` | `horse_admissions`, `stalls` |
| Đối chiếu giấy tờ gốc và microchip | `POST /api/admissions/{a}/papers-check` | `horse_admissions`, `horses` |
| Từ chối nhập chuồng | `POST /api/admissions/{a}/reject` | `horse_admissions`, `horses`, `stalls` |
| Nhận ngựa sau khi Vet kết luận đạt | `POST /api/admissions/{a}/admit` | `horse_admissions`, `horses`, `stalls`, `stall_assignments` |
| Chuyển Vet hoặc từ chối khi chưa có hồ sơ admission | `POST /api/horses/{h}/refer-to-vet`<br>`POST /api/horses/{h}/reject` | `horses`, `horse_admissions` |
| Đổi người phụ trách ngựa đang hoạt động | `PUT /api/horses/{h}/responsible-staff` | `horses` |
| Ghi nhận xuất chuồng, bàn giao theo yêu cầu rút nếu có | `POST /api/horses/{h}/departure` | `horses`, `stalls`, `stall_assignments`, `horse_withdrawal_requests` |

## 3. Chuồng trại

[/manager/stalls](http://localhost:3000/manager/stalls)

| Thao tác | API | Bảng chính |
|---|---|---|
| Xem sơ đồ, lọc theo khu, kiểm tra ô trống | `GET /api/stable-areas`<br>`GET /api/stalls`<br>`GET /api/stalls/available` | `stable_areas`, `stalls`, `horses`, `stall_assignments` |
| Thêm hoặc sửa khu chuồng | `POST /api/stable-areas`<br>`PUT /api/stable-areas/{area}` | `stable_areas` |
| Thêm hoặc sửa ô, chọn Groom | `POST /api/stalls`<br>`PUT /api/stalls/{stall}` | `stalls` |
| Đổi trạng thái ô, bảo trì hoặc mở lại | `PATCH /api/stalls/{stall}/status` | `stalls` |
| Tra hồ sơ chờ nhận, nhập chuồng từ sơ đồ | `GET /api/admissions`<br>`POST /api/admissions/{a}/admit` | `horse_admissions`, `horses`, `stalls`, `stall_assignments` |
| Xem lịch sử chuyển chuồng | `GET /api/horses/{h}/stall-assignments` | `stall_assignments`, `stalls` |
| Xếp hoặc chuyển ngựa sang ô khác, lưu lý do | `POST /api/horses/{h}/stall-assignments` | `stall_assignments`, `stalls`, `horses` |

## 4. Phân công Groom

[/manager/grooms](http://localhost:3000/manager/grooms)

| Thao tác | API | Bảng chính |
|---|---|---|
| Xem nhân viên, tải công việc và ô đang phụ trách | `GET /api/staff-accounts/workload`<br>`GET /api/stalls`<br>`GET /api/stalls/available` | `users`, `staff_profiles`, `stalls`, `horses` |
| Gán hoặc đổi Groom cho ô chuồng bằng groomId | `PUT /api/stalls/{stall}` | `stalls` |

## 5. Huấn luyện

[/manager/training](http://localhost:3000/manager/training)

| Thao tác | API | Bảng chính |
|---|---|---|
| Xem quy định, danh sách giáo án, chi tiết và mẫu đối chiếu | `GET /api/training/rules`<br>`GET /api/training-plans`<br>`GET /api/training-plans/{plan}`<br>`GET /api/training-templates` | `training_plans`, `training_plan_templates`, `horses` |
| Xem lịch theo ngày và chi tiết buổi tập | `GET /api/training-sessions`<br>`GET /api/training-sessions/{session}` | `training_sessions`, `training_plans`, `vital_signs` |
| Theo dõi yêu cầu hủy buổi tập | `GET /api/training-session-cancel-requests` | `session_cancel_requests`, `training_sessions` |
| Xem thể lực và mô phỏng khi mở từ chi tiết | `GET /api/horses/{h}/fitness`<br>`GET /api/horses/{h}/training-simulations`<br>`GET /api/training-sessions/{session}/simulation` | `training_sessions`, `vital_signs`, `training_simulation_runs`, `training_simulation_points` |
| Xem tải HLV, phân công hoặc đổi HLV | `GET /api/staff-accounts/workload`<br>`GET /api/horses`<br>`PUT /api/horses/{h}/responsible-staff` | `users`, `horses` |

## 6. Chăm sóc và dinh dưỡng

[/manager/daily](http://localhost:3000/manager/daily)

| Thao tác | API | Bảng chính |
|---|---|---|
| Theo dõi việc theo ngày, nhân viên, ngựa, trạng thái và tiến độ | `GET /api/care-tasks` | `care_tasks`, `care_task_items` |
| Xem danh sách và chi tiết khẩu phần | `GET /api/diet-plans`<br>`GET /api/diet-plans/{plan}` | `diet_plans`, `diet_items` |
| Xem nhật ký chăm sóc và lịch sử khẩu phần từng ngựa | `GET /api/horses/{h}/care-log`<br>`GET /api/horses/{h}/diet-plans` | `care_tasks`, `care_task_items`, `diet_plans`, `diet_items` |

## 7. Giải đua

[/manager/races](http://localhost:3000/manager/races)

| Thao tác | API | Bảng chính |
|---|---|---|
| Tra lịch, lọc thời gian, mở chi tiết giải | `GET /api/races`<br>`GET /api/races/{race}` | `races` |
| Tạo, sửa hoặc xóa giải khi đủ điều kiện | `POST /api/races`<br>`PUT /api/races/{race}`<br>`DELETE /api/races/{race}` | `races` |
| Kiểm tra điều kiện tham dự của ngựa | `GET /api/races/{race}/eligibility?horseId={h}` | `races`, `horses`, `race_entries` |
| Tra đăng ký và kết quả | `GET /api/race-entries`<br>`GET /api/race-entries/{entry}` | `race_entries`, `races`, `horses` |
| Hủy đăng ký trước giải, ghi lý do | `POST /api/race-entries/{entry}/cancel` | `race_entries` |
| Nhập hoặc sửa kết quả sau giải | `PUT /api/race-entries/{entry}/result` | `race_entries` |
| Tra thành tích, số lần thắng và tiền thưởng | `GET /api/horses/{h}/race-history` | `race_entries`, `races`, `previous_race_records` |

## 8. Giám sát sức khỏe

[/manager/health](http://localhost:3000/manager/health)

| Thao tác | API | Bảng chính |
|---|---|---|
| Xem bản đồ sức khỏe và bệnh án theo ngựa | `GET /api/treatment/health-map`<br>`GET /api/horses/{h}/medical-history` | `horses`, `stalls`, `medical_records` |
| Tra khóa tập và đăng ký thi đấu | `GET /api/horses/{h}/training-lock`<br>`GET /api/race-entries` | `training_locks`, `race_entries` |
| Tra phòng bệnh và chi phí y tế theo tháng | `GET /api/preventive-care`<br>`GET /api/horses/{h}/costs` | `preventive_care`, `cost_entries` |
| Xem danh mục thuốc và tồn kho | `GET /api/supplies?category=MEDICINE`<br>`GET /api/supplies/stocks` | `supplies`, `supply_stocks` |

## 9. Sự cố chuồng trại

[/manager/incidents](http://localhost:3000/manager/incidents)

| Thao tác | API | Bảng chính |
|---|---|---|
| Theo dõi danh sách, lọc và mở chi tiết, ảnh, cảnh báo thiếu bác sĩ trực | `GET /api/incidents`<br>`GET /api/incidents/{incident}` | `incidents`, `incident_photos`, `horses`, `vet_shifts` |
| Mở bệnh án liên quan từ sự cố | `GET /api/horses/{h}/medical-history` | `medical_records` |

## 10. Lịch trực thú y

[/manager/vet-shifts](http://localhost:3000/manager/vet-shifts)

| Thao tác | API | Bảng chính |
|---|---|---|
| Xem lịch tuần, tra bác sĩ và ngày lễ | `GET /api/vet-shifts`<br>`GET /api/staff-accounts`<br>`GET /api/club-holidays` | `vet_shifts`, `users`, `club_holidays` |
| Tạo lịch tự động cho tuần | `POST /api/vet-shifts/generate-week?weekOf={date}` | `vet_shifts` |
| Thêm, sửa hoặc xóa ca trực | `POST /api/vet-shifts`<br>`PUT /api/vet-shifts/{shift}`<br>`DELETE /api/vet-shifts/{shift}` | `vet_shifts` |
| Thêm, đổi tên hoặc xóa ngày lễ | `PUT /api/club-holidays/{date}`<br>`DELETE /api/club-holidays/{date}` | `club_holidays` |

## 11. Groom nghỉ và trực thay

[/manager/groom-leaves](http://localhost:3000/manager/groom-leaves)

| Thao tác | API | Bảng chính |
|---|---|---|
| Tra đơn nghỉ và mở chi tiết | `GET /api/groom-leaves`<br>`GET /api/groom-leaves/{leave}` | `groom_leave_requests`, `users` |
| Duyệt đơn và phân người trực thay | `POST /api/groom-leaves/{leave}/approve` | `groom_leave_requests`, `groom_coverages` |
| Từ chối và ghi lý do | `POST /api/groom-leaves/{leave}/reject` | `groom_leave_requests` |
| Ghi nhận Groom quay lại | `POST /api/groom-leaves/{leave}/return` | `groom_leave_requests`, `groom_coverages` |
| Xem lịch thay và khối lượng công việc | `GET /api/groom-coverages`<br>`GET /api/grooms/workload` | `groom_coverages`, `users`, `stalls`, `horses` |
| Tạo hoặc kết thúc trực thay | `POST /api/groom-coverages`<br>`POST /api/groom-coverages/{coverage}/end` | `groom_coverages` |

## 12. Kho vật tư

[/manager/inventory](http://localhost:3000/manager/inventory)

| Thao tác | API | Bảng chính |
|---|---|---|
| Xem tồn theo khu, danh mục kể cả vật tư ngừng dùng | `GET /api/supplies/stocks`<br>`GET /api/supplies`<br>`GET /api/stable-areas` | `supplies`, `supply_stocks`, `stable_areas` |
| Tạo hoặc sửa vật tư | `POST /api/supplies`<br>`PUT /api/supplies/{supply}` | `supplies` |
| Nhập kho, ghi đơn giá hoặc ghi hao hụt | `POST /api/supplies/purchases`<br>`POST /api/supplies/losses` | `supply_stocks`, `supply_transactions` |
| Ghi dùng chung dụng cụ và phân bổ chi phí tháng | `POST /api/supplies/shared-usage`<br>`POST /api/supplies/shared-usage/allocate?month={month}` | `supply_stocks`, `supply_transactions`, `cost_entries` |
| Xem và lọc yêu cầu vật tư | `GET /api/supply-requests` | `supply_requests` |
| Duyệt hoặc từ chối yêu cầu | `POST /api/supply-requests/{request}/approve`<br>`POST /api/supply-requests/{request}/reject` | `supply_requests` |
| Xác nhận nhập kho theo yêu cầu đã duyệt | `POST /api/supply-requests/{request}/receive` | `supply_requests`, `supply_stocks`, `supply_transactions` |
| Tra lịch sử biến động kho | `GET /api/supplies/transactions` | `supply_transactions` |
| Xem danh sách và chi tiết kiểm kê | `GET /api/stock-counts`<br>`GET /api/stock-counts/{count}` | `stock_counts`, `stock_count_items` |
| Ghi nhận kiểm kê và điều chỉnh chênh lệch nếu có | `POST /api/stock-counts` | `stock_counts`, `stock_count_items`, `supply_stocks`, `supply_transactions` |

## 13. Phí gói

[/manager/package-fees](http://localhost:3000/manager/package-fees)

| Thao tác | API | Bảng chính |
|---|---|---|
| Xem phí và trạng thái thanh toán theo tháng | `GET /api/package-payments?month={month}` | `cost_entries`, `package_payments` |
| Tính phí gói cho tháng đã chọn | `POST /api/package-fees/charge?month={month}` | `cost_entries` |
| Đồng bộ trạng thái đơn thanh toán | `POST /api/package-payments/{orderCode}/sync` | `package_payments`, `cost_entries` |
| Xem bảng giá và gói của từng ngựa | `GET /api/packages`<br>`GET /api/horses` | `system_settings`, `horses` |
| Cập nhật cấu hình gói và giá | `PUT /api/packages/settings` | `system_settings` |
| Đổi gói cho ngựa đang hoạt động | `PUT /api/horses/{h}/service-package` | `horses` |

## 14. Nhân sự

[/manager/staff](http://localhost:3000/manager/staff)

| Thao tác | API | Bảng chính |
|---|---|---|
| Tra nhân viên, quản lý và chủ ngựa, xem chi tiết | `GET /api/staff-accounts`<br>`GET /api/staff-accounts/{user}` | `users`, `staff_profiles`, `roles`, `owner_profiles` |
| Xem vai trò có thể cấp và tải công việc | `GET /api/staff-accounts/roles`<br>`GET /api/staff-accounts/workload` | `roles`, `users`, `horses`, `stalls` |
| Tạo tài khoản hoặc cập nhật nhân sự, vai trò | `POST /api/staff-accounts`<br>`PUT /api/staff-accounts/{user}` | `users`, `staff_profiles` |
| Xem trước công việc cần bàn giao | `GET /api/staff-accounts/{user}/handover` | `users`, `horses`, `stalls` |
| Vô hiệu hóa và bàn giao nếu cần | `POST /api/staff-accounts/{user}/deactivate` | `users`, `horses`, `stalls` |
| Kích hoạt lại hoặc đặt mật khẩu tạm | `POST /api/staff-accounts/{user}/reactivate`<br>`POST /api/staff-accounts/{user}/reset-password` | `users` |

## 15. Chi phí theo ngựa

[/manager/finance](http://localhost:3000/manager/finance)

| Thao tác | API | Bảng chính |
|---|---|---|
| Chọn tháng, xem từng ngựa hoặc cộng nhiều ngựa trên FE | `GET /api/horses`<br>`GET /api/horses/{h}/costs` | `horses`, `cost_entries` |

## 16. Lịch khám định kỳ

[/manager/routine](http://localhost:3000/manager/routine)

| Thao tác | API | Bảng chính |
|---|---|---|
| Xem kế hoạch từng khu chuồng | `GET /api/stable-areas`<br>`GET /api/routine-exams/plans` | `stable_areas`, `routine_exam_plans` |
| Thiết lập, chỉnh sửa hoặc xóa kế hoạch của khu | `PUT /api/routine-exams/plans/{area}`<br>`DELETE /api/routine-exams/plans/{area}` | `routine_exam_plans` |

## 17. Cấu hình chăm sóc y tế

[/manager/settings/medical-care](http://localhost:3000/manager/settings/medical-care)

| Thao tác | API | Bảng chính |
|---|---|---|
| Đọc hoặc lưu thông số | `GET /api/settings/medical-care`<br>`PUT /api/settings/medical-care` | `system_settings` |

## 18. Vai trò

[/manager/access](http://localhost:3000/manager/access)

| Thao tác | API | Bảng chính |
|---|---|---|
| Xem các vai trò được cấp và chuyển sang Nhân sự | `GET /api/staff-accounts/roles` | `roles` |

## 19. Nhật ký

[/manager/audit](http://localhost:3000/manager/audit)

| Thao tác | API | Bảng chính |
|---|---|---|
| Giao diện thông báo chưa kết nối, có liên kết sang Nhân sự | — | — |

## 20. Tài khoản và thông báo dùng chung

[/manager/profile](http://localhost:3000/manager/profile)

| Thao tác | API | Bảng chính |
|---|---|---|
| Đăng nhập và tải thông tin phiên | `POST /api/auth/login`<br>`GET /api/auth/me` | `users`, `roles` |
| Đổi mật khẩu bắt buộc tại /change-password khi mustChangePassword bật | `POST /api/auth/change-password` | `users` |
| Xem thông báo, đếm chưa đọc và đánh dấu đã đọc | `GET /api/notifications`<br>`GET /api/notifications/unread-count`<br>`POST /api/notifications/{notification}/read` | `notifications` |
| Đăng xuất, thu hồi token | `POST /api/auth/logout` | — |

## Những điểm cần lưu ý khi demo

- **Tạo hồ sơ** cấp mã qua `horse_code_counter` và ghi nháp vào `horses`. Chủ ngựa thấy nháp trong tài khoản của mình. Danh sách Manager lọc bỏ DRAFT. Tạo nháp chưa phải nhập chuồng.
- **Nhập chuồng** cần đến ngày hẹn, đối chiếu giấy tờ và có kết luận đạt của Vet trong `medical_records`. Manager xác nhận bằng `POST /api/admissions/{a}/admit`. Hồ sơ chuyển ADMITTED, ngựa chuyển APPROVED và ACTIVE, chuồng chuyển OCCUPIED, hệ thống thêm lịch sử phân chuồng. Có thể phát sinh `preventive_care`, `cost_entries`, `care_tasks`, `notifications` và `audit_logs`.
- **Xuất chuồng** có thể đóng giáo án và khẩu phần, hủy lịch tập, chăm sóc, phòng bệnh hoặc đăng ký đua liên quan. Kiểm tra thêm `training_plans`, `training_sessions`, `diet_plans`, `care_tasks`, `preventive_care` và `race_entries`.
- **Phân quyền** HLV xử lý yêu cầu hủy buổi tập và đăng ký ngựa dự giải. Manager theo dõi yêu cầu hủy tập, quản lý giải, kiểm tra điều kiện, hủy lượt đua hợp lệ và nhập kết quả. Groom báo sự cố, Vet tiếp nhận và xử lý. Ở trang chăm sóc, Manager theo dõi công việc và khẩu phần.
- **Nhật ký** BE có ghi `audit_logs` cho các nghiệp vụ tương ứng. Trang /manager/audit đang hiển thị thông báo chưa kết nối. Trang /manager/access liệt kê vai trò, việc gán vai trò thực hiện trong Nhân sự.

## SQL chỉ đọc để đối chiếu một ngựa

```sql
USE rtms;
SET @horse_id = 30018;
SELECT id, code, registration_status, life_status, stall_id FROM horses WHERE id = @horse_id;
SELECT id, horse_id, status, arrival_date, assigned_vet_id, papers_checked, exam_record_id
FROM horse_admissions WHERE horse_id = @horse_id ORDER BY id DESC;
SELECT * FROM stall_assignments WHERE horse_id = @horse_id ORDER BY id DESC;
SELECT * FROM cost_entries WHERE horse_id = @horse_id ORDER BY id DESC LIMIT 20;
```

## Nơi đối chiếu mã nguồn

- FE trong `frontend/RaceHorse` gồm `src/layouts/ManagerLayout.jsx`, `src/App.jsx`, `src/routes/workspaceRoutes.js`, `src/pages/club-manager`, `src/features` và `api`.
- BE trong `SWP391-Racehorse-BE/src/main/java/com/rtms` gồm `controller` cho quyền và đường dẫn, `service` cho nghiệp vụ, `entity` cho tên bảng và cột.
