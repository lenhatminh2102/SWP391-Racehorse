# Hệ thống Quản lý Huấn luyện Ngựa đua

Racehorse Training & Management System — tài liệu yêu cầu và hướng dẫn dành cho AI lập trình frontend.

Tra cứu code gọi backend tại [hướng dẫn vị trí endpoint](./frontend/RaceHorse/api/README.md).

## 1. Chỉ thị quan trọng dành cho AI

Chỉ xây dựng FRONTEND. Sử dụng ReactJS để phát triển giao diện và Node.js để chạy công cụ phát triển, quản lý thư viện, kiểm thử và build. Node.js không đồng nghĩa với yêu cầu xây dựng backend.

Không tạo server Express/NestJS, REST API server, GraphQL server, cơ sở dữ liệu, ORM, migration, hệ thống đăng nhập phía server hoặc kết nối thiết bị IoT. Không tự triển khai Next.js full-stack, SSR, server actions hay chức năng backend dưới tên gọi khác. Không viết mã backend dù chức năng nghiệp vụ có đề cập đến lưu hồ sơ, phân quyền, thông báo hoặc realtime.

Sản phẩm cần là ứng dụng web có thể thao tác và trình diễn đầy đủ các luồng frontend, không chỉ là giao diện tĩnh. Khi chưa có API, sử dụng dữ liệu giả lập có cấu trúc và lớp truy cập dữ liệu phía client. Không tuyên bố dữ liệu giả lập, xác thực demo hay thông báo demo là dịch vụ thật.

Đọc toàn bộ README trước khi viết code. Nếu làm trong dự án có sẵn, kiểm tra package.json, cấu trúc thư mục và quy ước hiện tại trước khi sửa. Giữ nguyên công nghệ tương thích đã có; không tự tạo lại dự án hoặc thay framework. Nếu có xung đột giữa yêu cầu và mã nguồn, nêu rõ điểm xung đột trước khi thay đổi lớn.

## 2. Phạm vi và mức ưu tiên

Flow 1 — Quản lý Hồ sơ & Lý lịch Ngựa, Flow 2 — Lập & Thực hiện Giáo án Huấn luyện và Flow 3 — Quản lý Y tế & Xử lý Chấn thương là BẮT BUỘC. Ba luồng này phải liên thông bằng cùng dữ liệu ngựa, trạng thái sức khỏe và lịch tập.

Flow 4 — Chăm sóc Chuồng trại & Dinh dưỡng Hàng ngày và Flow 5 — Đăng ký Thi đấu & Báo cáo Thành tích là TÙY CHỌN. Không tự triển khai chi tiết hai luồng này trước khi ba luồng bắt buộc hoàn tất hoặc khi chưa được yêu cầu. Nội dung liên quan ở phần mô tả vai trò thể hiện phạm vi sản phẩm tổng thể, không phải yêu cầu hoàn thành mọi tính năng ngay lập tức.

Quản trị nhân sự, danh mục vật tư, báo cáo tài chính và Audit Log là phạm vi hỗ trợ/mở rộng; chỉ triển khai tới mức cần để trình diễn ba luồng bắt buộc. Không tự xây thêm hệ thống kế toán, quản lý kho hoặc cổng thanh toán.

## 3. Công nghệ frontend

Stack chính là ReactJS + Node.js + npm. Với dự án mới chưa có cấu hình, mặc định đề xuất ReactJS với JavaScript, Vite và React Router. Node.js dùng phiên bản LTS được Vite tại thời điểm khởi tạo hỗ trợ; ghi rõ phiên bản thực tế trong package.json hoặc .nvmrc khi tạo mã nguồn.

Dùng component hàm và React Hooks. Ưu tiên state cục bộ; dùng Context cho phiên đăng nhập demo, vai trò hiện tại và dữ liệu dùng chung khi cần. Không tự thêm Redux hoặc nhiều thư viện quản lý state nếu chưa có nhu cầu rõ ràng. Dùng CSS thông thường hoặc CSS Modules; tái sử dụng thư viện UI nếu dự án đã có. Recharts là lựa chọn đề xuất khi cần biểu đồ. TypeScript không phải yêu cầu bắt buộc; không tự chuyển đổi dự án có sẵn.

Các lệnh mục tiêu sau khi ứng dụng đã được khởi tạo là `npm install`, `npm run dev`, `npm run build` và `npm run preview`. Đây là quy ước dành cho phần triển khai tương lai; README này không khẳng định đã có package.json hoặc mã nguồn chạy được. Các script lint và test chỉ ghi nhận là khả dụng sau khi đã cấu hình và chạy kiểm tra.

## 4. Vai trò và chức năng

### Head Trainer — Huấn luyện viên Trưởng

Xem bảng tiến độ và biểu đồ thể lực tổng quan của toàn bộ ngựa trong câu lạc bộ. Lập giáo án theo từng giai đoạn với cự ly, khối lượng và mặt sân; phân công lịch tập hằng ngày cho nhân viên chăm sóc và quản lý lượt chạy thử. Theo dõi cảnh báo vượt ngưỡng hoặc nguy cơ chấn thương từ dữ liệu nhịp tim/vận tốc mô phỏng. Nhập chỉ số, đánh giá phong độ và nhận xét sau mỗi buổi tập. Lựa chọn ngựa và đăng ký giải đua thuộc Flow 5, chỉ làm khi bật phạm vi tùy chọn.

### Veterinarian — Bác sĩ Thú y

Xem sơ đồ chuồng trại với trạng thái sức khỏe Đủ điều kiện, Cần theo dõi, Chấn thương hoặc Cách ly. Ghi hồ sơ khám, chẩn đoán, phác đồ điều trị và đơn thuốc; ghi nhận vị trí chấn thương và theo dõi phục hồi. Đặt hoặc gỡ lệnh khóa huấn luyện theo phân quyền. Xem lịch và thông báo mô phỏng cho tiêm phòng, tẩy giun, kiểm tra móng định kỳ.

Chức năng đánh dấu chấn thương trên mô hình cơ/xương 3D thuộc mô tả sản phẩm. Không coi hình 2D là đã hoàn thành yêu cầu 3D. Nếu chưa có asset hoặc thư viện 3D được duyệt, dùng sơ đồ SVG/2D tương tác để trình diễn bước ghi nhận vị trí, ghi rõ đây là phương án tạm và phần 3D chưa hoàn tất. Không tự tải model có bản quyền hoặc thêm công nghệ 3D phức tạp khi chưa xác nhận phạm vi.

### Groom / Stable Hand — Nhân viên Chăm sóc & Chuồng trại

Xem vị trí chuồng, lịch sinh hoạt và nhiệm vụ được phân công. Trong phạm vi Flow 2, xem lịch tập, xác nhận tiếp nhận và ghi nhận thực hiện công việc được giao; không tự sửa giáo án hoặc gỡ khóa y tế. Khẩu phần ăn từng bữa, xác nhận cho ăn/vệ sinh/tắm/ngâm chân nước đá, báo cáo sự cố kèm ảnh và đề xuất bổ sung vật tư thuộc Flow 4. Khi Flow 4 chưa được triển khai, không tạo các nút thao tác giả mà không thông báo giới hạn.

### Horse Owner — Chủ sở hữu Ngựa

Xem lý lịch, dòng dõi, thành tích, sức khỏe, cân nặng, mức độ sẵn sàng thi đấu, lịch tập và nhật ký nhận xét của huấn luyện viên cho ngựa thuộc sở hữu. Chủ ngựa có thể tạo, xem, sửa, xóa và nộp bản nháp. Hồ sơ đã nộp ở chế độ chỉ xem. Khi bị trả lại, chủ ngựa có thể bổ sung và nộp lại cùng hồ sơ. Khi bị từ chối, chủ ngựa có thể xóa hồ sơ ngựa hoặc sửa thông tin và tạo lượt nộp mới. Bản nháp chỉ hiển thị cho chủ sở hữu. Video chạy thử chỉ hiển thị nếu có nguồn mẫu hợp lệ, không giả định đã có dịch vụ lưu trữ. Báo cáo chi phí nuôi dưỡng, y tế và tiền thưởng là phần mở rộng; chỉ dùng dữ liệu demo được ghi nhãn nếu được yêu cầu triển khai.

### Club Manager — Quản lý Câu lạc bộ

Quản lý danh sách ngựa và xem tổng quan hoạt động. Quản lý nhân sự, danh mục y tế/thức ăn, cấu hình RBAC, báo cáo chi phí/doanh thu và Audit Log thuộc phạm vi quản trị hỗ trợ/mở rộng. Trong bản demo, có thể dùng ma trận quyền cố định và nhật ký thao tác phía client để trình diễn; không mô tả đó là cơ chế bảo mật hoặc nhật ký bất biến ở cấp hệ thống.

## 5. Flow 1 — Quản lý Hồ sơ & Lý lịch Ngựa [REQUIRED]

Luồng thao tác: mở danh sách ngựa → tìm kiếm/lọc → xem chi tiết → tạo hoặc cập nhật hồ sơ theo quyền → xác nhận lưu → dữ liệu mới xuất hiện nhất quán trong các màn hình liên quan. Club Manager là vai trò mặc định tạo/cập nhật thông tin quản lý; bác sĩ cập nhật thông tin y tế trong Flow 3, huấn luyện viên cập nhật thông tin huấn luyện trong Flow 2.

Danh sách hiển thị ảnh, mã ngựa, tên, giống, tuổi hoặc ngày sinh, giới tính, chủ sở hữu, vị trí chuồng, trạng thái sức khỏe và tình trạng khóa huấn luyện. Chi tiết có thông tin lý lịch, cha/mẹ và dòng dõi, cân nặng theo thời gian, lịch tập, hồ sơ y tế và thành tích đã có. Lọc tối thiểu theo trạng thái sức khỏe; tìm kiếm theo tên hoặc mã ngựa.

Form kiểm tra trường bắt buộc, mã ngựa không trùng, ngày sinh không nằm trong tương lai và cân nặng phải dương. Dùng cùng một mã định danh khi chuyển giữa hồ sơ, giáo án và bệnh án. Chủ ngựa không được xem ngựa ngoài phạm vi sở hữu ngay cả khi truy cập trực tiếp URL; UI cần hiển thị trạng thái không có quyền hoặc không tìm thấy phù hợp.

## 6. Flow 2 — Lập & Thực hiện Giáo án Huấn luyện [REQUIRED]

Luồng thao tác: Head Trainer chọn ngựa → kiểm tra sức khỏe/khóa → tạo giáo án và giai đoạn → đặt lịch buổi tập → phân công nhân viên → người được giao ghi nhận thực hiện → Head Trainer nhập kết quả và nhận xét → cập nhật tiến độ, biểu đồ và lịch sử.

Giáo án có tên, mục tiêu, thời gian và giai đoạn; buổi tập có ngày giờ, ngựa, loại bài tập, mức cường độ, cự ly, khối lượng, mặt sân và người phụ trách. Định nghĩa rõ đơn vị: cự ly bằng mét, thời lượng bằng phút, vận tốc bằng km/h và nhịp tim bằng bpm. Tách mục tiêu dự kiến khỏi kết quả thực tế. Làm rõ ý nghĩa trường khối lượng theo loại bài tập, không gán một đơn vị mơ hồ cho mọi bài.

Trạng thái buổi tập tối thiểu gồm Đã lên lịch, Đang thực hiện, Hoàn thành và Đã hủy. Chỉ cho chuyển trạng thái hợp lệ; buổi đã hoàn thành có thể xem lại kết quả, không tự trở về Đang thực hiện. Chặn lịch có thời gian kết thúc trước thời gian bắt đầu và trùng giờ của cùng một ngựa hoặc cùng nhân viên phụ trách.

Dữ liệu nhịp tim/vận tốc realtime được mô phỏng ở frontend, có nhãn DEMO và dọn timer khi rời màn hình. Ngưỡng cảnh báo chỉ là tham số minh họa, không phải khuyến nghị thú y và không tự suy ra chẩn đoán. Không tạo WebSocket server hoặc kết nối cảm biến thật.

Ngựa đang khóa y tế không được xếp bài tập nặng hoặc bắt đầu buổi tập thông thường. Vì chưa có chính sách phục hồi chi tiết, mặc định an toàn của bản demo là chặn lịch tập mới và chặn bắt đầu tập khi còn khóa; bài phục hồi chỉ được hỗ trợ khi có yêu cầu và phê duyệt rõ ràng. Khi lập giáo án, xếp lịch, đổi ngựa hoặc bắt đầu tập đều phải kiểm tra lại khóa, không chỉ vô hiệu hóa một nút.

## 7. Flow 3 — Quản lý Y tế & Xử lý Chấn thương [REQUIRED]

Luồng thao tác: Veterinarian mở sơ đồ sức khỏe → chọn ngựa → tạo lần khám → nhập triệu chứng/chẩn đoán và vị trí chấn thương → ghi phác đồ/đơn thuốc → cập nhật trạng thái sức khỏe → đặt khóa khi cần → theo dõi phục hồi → bác sĩ đánh giá lại và chủ động gỡ khóa.

Hồ sơ khám gồm thời điểm, bác sĩ, triệu chứng, chẩn đoán, vị trí tổn thương, mức độ, ghi chú điều trị, thuốc và lịch tái khám. Đơn thuốc chỉ là dữ liệu form/mock do người dùng nhập, không tự sinh thuốc hoặc liều điều trị. Sơ đồ chấn thương phải hỗ trợ chọn vị trí và gắn ghi chú, kèm lịch sử theo dõi.

Khi khóa, bắt buộc nhập lý do và lưu người thực hiện, thời điểm. Trạng thái sức khỏe và khóa huấn luyện là hai trường độc lập nhưng phải nhất quán về nghiệp vụ. Ngựa Chấn thương hoặc Cách ly phải bị chặn bắt đầu tập dù dữ liệu khóa bị thiếu. Không tự gỡ khóa khi đổi trạng thái sang Đủ điều kiện; bác sĩ phải xác nhận thao tác riêng.

Khóa có hiệu lực ngay trong state dùng chung và mọi màn hình đang mở. Các buổi chưa bắt đầu được giữ lại để truy vết nhưng bị đánh dấu tạm chặn; không tự xóa lịch. Với buổi đang diễn ra, hiển thị cảnh báo yêu cầu dừng và xác nhận xử lý, không giả vờ frontend đã điều khiển thiết bị hay dừng ngựa ngoài thực tế. Huấn luyện viên và nhân viên không có quyền gỡ khóa.

## 8. Màn hình và điều hướng

Giao diện có khung điều hướng chung gồm sidebar, header, thông tin người dùng/vai trò demo và khu vực nội dung. Màn hình tối thiểu gồm đăng nhập/chuyển vai trò demo, dashboard theo vai trò, danh sách và chi tiết ngựa, form hồ sơ ngựa, danh sách/chi tiết giáo án, lịch và kết quả buổi tập, sơ đồ sức khỏe, hồ sơ khám và màn hình theo dõi chấn thương/khóa huấn luyện.

Route đề xuất: `/login`, `/dashboard`, `/horses`, `/horses/new`, `/horses/:horseId`, `/horses/:horseId/edit`, `/training/plans`, `/training/plans/:planId`, `/training/schedule`, `/training/sessions/:sessionId`, `/medical`, `/medical/horses/:horseId` và `/medical/records/:recordId`. Chỉ tạo thêm route khi có màn hình thực tế cần dùng; Flow 4–5 chưa triển khai thì không đưa link hỏng vào menu.

Mặc định đề xuất giao diện tiếng Việt, giữ mã vai trò và tên trường dữ liệu bằng tiếng Anh để dễ bảo trì; đây là lựa chọn triển khai, không phải yêu cầu ngôn ngữ đã được xác nhận. Bố cục ưu tiên dashboard dễ đọc, bảng có tìm kiếm/lọc, form có lỗi rõ ràng, biểu đồ có đơn vị và trạng thái không chỉ thể hiện bằng màu sắc. Hỗ trợ desktop và màn hình nhỏ, bàn phím, label cho input và focus rõ ràng.

## 9. Dữ liệu giả lập, quyền và giới hạn bảo mật

Dùng dữ liệu dùng chung cho `User`, `Horse`, `Stable`, `TrainingPlan`, `TrainingSession`, `MedicalRecord`, `TrainingLock` và `HealthReminder`. Các thực thể có ID ổn định và liên kết qua ID, không sao chép riêng một bộ dữ liệu ngựa cho mỗi trang. `Horse` liên kết chủ sở hữu, cha/mẹ nếu có, chuồng, trạng thái sức khỏe và lịch sử cân nặng. `TrainingSession` liên kết giáo án, ngựa, người phụ trách và kết quả; bệnh án và khóa liên kết ngựa, bác sĩ, thời gian và lý do.

Khởi tạo tối thiểu 8 ngựa với đủ bốn trạng thái sức khỏe, ít nhất 2 chủ sở hữu có phạm vi ngựa khác nhau, 5 tài khoản đại diện cho 5 vai trò, giáo án theo giai đoạn, lịch tập và bệnh án có liên kết hợp lệ. Có tình huống ngựa bị khóa đã có buổi tập sắp tới để kiểm tra tác động liên luồng. Dữ liệu cân nặng và biểu đồ phải hợp lý, có đơn vị; không dùng dữ liệu cá nhân thật.

Ưu tiên lưu thay đổi trong bộ nhớ và nêu rõ tải lại trang sẽ khôi phục dữ liệu mẫu. Không tự thêm lưu trữ bền vững nếu chưa cần. Tập trung thao tác đọc/ghi mock trong lớp service/repository phía client để sau này thay bằng API mà không viết lại toàn bộ component. Có thể mô phỏng độ trễ/lỗi để kiểm thử trạng thái giao diện, nhưng không cần dựng server giả riêng.

RBAC frontend áp dụng đồng thời ở menu, route và nút thao tác. Quyền xem và sửa hồ sơ của chủ ngựa giới hạn trong phạm vi sở hữu và tuân theo trạng thái hồ sơ. Nhân viên chỉ xử lý nhiệm vụ được giao. Huấn luyện viên quản lý tập luyện, bác sĩ quản lý y tế, và quản lý quản trị dữ liệu chung. Quyền sửa chẩn đoán và gỡ khóa thuộc bác sĩ. Quyền xem dữ liệu y tế của chủ ngựa chỉ ở mức thông tin sức khỏe cần trình diễn, không tự mở toàn bộ dữ liệu nội bộ.

Đăng nhập/chuyển vai trò, RBAC và Audit Log phía client chỉ phục vụ demo, không phải bảo mật thật. Khi tích hợp hệ thống thật, backend phải xác thực, phân quyền và kiểm tra nghiệp vụ độc lập; nhiệm vụ hiện tại không bao gồm viết backend đó. Không đưa mật khẩu thật, token hoặc khóa bí mật vào mã frontend hay biến môi trường công khai của Vite.

## 10. Cấu trúc mã và cách triển khai

Với dự án mới, có thể tổ chức `src/app` cho router/provider/layout, `src/features/horses`, `src/features/training`, `src/features/medical` cho nghiệp vụ, `src/components` cho thành phần dùng chung, `src/services` cho lớp truy cập dữ liệu, `src/mocks` cho dữ liệu mẫu và `src/styles` cho kiểu dáng. Đây là cấu trúc đề xuất; không tạo hàng loạt thư mục rỗng hoặc đổi cấu trúc dự án có sẵn chỉ để khớp ví dụ.

Triển khai nền tảng điều hướng, vai trò demo và dữ liệu chung trước; sau đó hoàn thiện Flow 1, Flow 2, Flow 3 và kiểm tra tác động qua lại giữa chúng. Ưu tiên đường đi hoàn chỉnh có thể sử dụng trước khi trau chuốt hiệu ứng. Không thêm tính năng ngoài phạm vi, không refactor phần không liên quan và không đặt toàn bộ ứng dụng vào một component khổng lồ.

Mọi thao tác cần phản hồi thành công/thất bại phù hợp. Màn hình cần có trạng thái đang tải, rỗng, lỗi, không tìm thấy và không có quyền khi áp dụng. Ảnh thiếu phải có fallback. Nút chưa có chức năng phải được ẩn hoặc ghi rõ chưa hỗ trợ, không hiển thị thông báo thành công giả.

## 11. Tiêu chí nghiệm thu frontend

Ứng dụng chạy được bằng các script thực tế đã cấu hình, build thành công và không có lỗi console chặn thao tác. Flow 1 cho phép tạo/cập nhật và xem đúng hồ sơ; Flow 2 cho phép lập giáo án, phân công, thực hiện và xem kết quả; Flow 3 cho phép tạo bệnh án, ghi vị trí chấn thương, đặt/gỡ khóa theo quyền. Biểu đồ dùng đúng dữ liệu và đơn vị.

Phải kiểm tra tình huống bác sĩ khóa một ngựa đã có lịch: lịch bị đánh dấu tạm chặn, không thể tạo bài tập mới hoặc bắt đầu tập cho ngựa đó; đổi trạng thái sức khỏe không tự gỡ khóa; chỉ bác sĩ có quyền gỡ khóa. Kiểm tra ngựa Chấn thương/Cách ly thiếu trường khóa vẫn không thể bắt đầu tập. Dữ liệu cập nhật phải xuất hiện nhất quán giữa hồ sơ, lịch và y tế.

Phải kiểm tra đổi vai trò, truy cập trực tiếp URL, chủ ngựa cố xem ngựa người khác, lịch trùng ngựa/nhân viên, form sai dữ liệu và trạng thái rỗng/lỗi. Kiểm tra tối thiểu ở chiều rộng 375px, 768px và 1440px để tránh vỡ bố cục; bảng rộng có thể cuộn ngang có chủ đích. Viết test cho kiểm tra khóa, quyền, xung đột lịch và validation; Vitest + React Testing Library là lựa chọn đề xuất nếu dự án chưa có công cụ test.

Khi bàn giao mã nguồn, báo rõ chức năng hoàn thành, phần mock, phần tạm thay thế 3D, phần chưa làm và kết quả build/test đã chạy thực tế. Không ghi test đã pass nếu chưa chạy. Không coi Flow 4–5, báo cáo tài chính, backend, kết nối realtime thật hay mô hình 3D là hoàn tất nếu chỉ có placeholder.

## 12. Bộ hướng dẫn và prompt cho AI

Phần này là bộ hướng dẫn/prompt tham khảo được lưu trong README, **không phải Claude Skill hay skill tự động đã cài/đăng ký**. AI hoặc thành viên nhóm cần chủ động dùng các prompt phù hợp. Chúng bổ sung cho yêu cầu và thứ tự ưu tiên ở các phần trên, không thay thế hoặc nới lỏng chúng.

### Quy trình áp dụng

1. Đọc toàn bộ README, cấu trúc dự án và `package.json` trước khi đề xuất hoặc sửa mã.
2. Phân tích nghiệp vụ và quyền của năm vai trò: Head Trainer, Veterinarian, Groom / Stable Hand, Horse Owner và Club Manager. Tách quyền xem, tạo, sửa, xác nhận và hủy; không suy diễn quyền chỉ từ tên vai trò.
3. Mô hình hóa các luồng và trạng thái dữ liệu trước khi vẽ màn hình. Hoàn thiện Flow 1–3 trước; Flow 4–5 vẫn là tùy chọn.
4. Thiết kế điều hướng và màn hình theo công việc của từng vai trò, sau đó mới triển khai bằng stack và cấu trúc hiện có.
5. Nghiệm thu theo luồng người dùng, phân quyền, trạng thái lỗi và các tiêu chí ở mục 11; báo rõ phần chưa làm và kiểm tra nào thực sự đã chạy.

### Prompt 1 — Phân tích nghiệp vụ

```text
Đọc toàn bộ README và yêu cầu tôi cung cấp bên dưới. Chỉ phân tích, chưa viết mã.
Tóm tắt mục tiêu và phạm vi; lập bảng vai trò × dữ liệu × hành động được phép;
liệt kê quy tắc nghiệp vụ, điều kiện trước/sau, dữ liệu dùng chung và điểm chưa rõ.
Phân biệt yêu cầu bắt buộc với tùy chọn, không tự mở rộng phạm vi.
Ưu tiên Flow 1–3; đánh dấu Flow 4–5 là tùy chọn. Kiểm tra riêng quy tắc khóa
huấn luyện y tế và quyền gỡ khóa. Nếu yêu cầu mâu thuẫn README hoặc chưa đủ
thông tin, nêu rõ mâu thuẫn/giả định, không âm thầm tự quyết.
Đầu vào bổ sung: [DÁN YÊU CẦU HOẶC USER STORY]
```

### Prompt 2 — Mô hình hóa luồng nghiệp vụ

```text
Dựa trên README và mô tả sau, mô hình hóa luồng nghiệp vụ trước khi thiết kế UI.
Với mỗi luồng, ghi: tác nhân và quyền; điều kiện đầu vào; luồng chính từng bước;
nhánh thay thế/lỗi; dữ liệu được đọc/tạo/cập nhật; trạng thái trước/sau; quy tắc
chặn và cách truy vết. Nêu điểm liên thông giữa hồ sơ ngựa, lịch tập và hồ sơ y tế.
Không bỏ qua kiểm tra lại TrainingLock khi lập lịch và bắt đầu tập; trạng thái
Chấn thương/Cách ly cũng phải chặn tập khi thiếu bản ghi khóa. Không tự gỡ khóa.
Kết thúc bằng các ca kiểm thử thành công, thất bại và biên. Chưa viết mã.
Luồng cần phân tích: [FLOW HOẶC NGHIỆP VỤ CỤ THỂ]
```

### Prompt 3 — Thiết kế UI theo vai trò

```text
Thiết kế UI frontend cho [VAI TRÒ] dựa trên quyền và luồng đã được xác nhận.
Đề xuất mục tiêu dashboard, điều hướng, danh sách màn hình và hành động chính;
trên mỗi màn hình mô tả dữ liệu, bộ lọc, form, trạng thái tải/rỗng/lỗi/không quyền
và phản hồi sau thao tác. Nêu rõ hành động nào bị ẩn hoặc vô hiệu hóa theo quyền,
nhưng không xem đó là biện pháp bảo mật thay backend.
Giữ UI nhất quán giữa các vai trò nhưng không hiển thị công việc ngoài phạm vi
của họ. Thiết kế responsive, dùng nhãn và đơn vị rõ ràng, trạng thái không chỉ
phân biệt bằng màu sắc, có keyboard/focus và thông báo lỗi dễ hiểu. Tôn trọng
ưu tiên Flow 1–3 và không tạo link tới Flow 4–5 khi chưa triển khai.
Đầu ra: sơ đồ điều hướng, mô tả màn hình theo vai trò, component cần dùng chung,
và các tình huống cần kiểm chứng. Chưa viết mã.
```

### Prompt 4 — Lập trình frontend

```text
Triển khai [MÀN HÌNH/USER STORY] theo README và thiết kế đã duyệt. Trước khi sửa,
kiểm tra cấu trúc mã, package.json và quy ước hiện tại; chỉ dùng công nghệ, thư
viện và script phù hợp với dự án. Chỉ làm frontend, dùng dữ liệu/mock và state
chia sẻ nhất quán; không tạo backend, API server, cơ sở dữ liệu hoặc kết nối thiết
bị thật. Giữ thay đổi trong phạm vi yêu cầu, không refactor phần không liên quan.
Áp dụng quyền ở menu, route và thao tác; kiểm tra quy tắc nghiệp vụ tại điểm thực
thi chứ không chỉ dựa vào trạng thái nút. Không cho ngựa bị khóa hoặc Chấn thương/
Cách ly bắt đầu buổi tập; chỉ Veterinarian được chủ động gỡ khóa. Tạo phản hồi
thành công/lỗi thật theo state, không giả lập thành công cho chức năng chưa làm.
Sau khi sửa, chạy các lệnh kiểm tra phù hợp có thật trong package.json, báo kết quả
thực tế và nêu file/chức năng chưa hoàn tất.
```

### Prompt 5 — Nghiệm thu và rà soát

```text
Rà soát [THAY ĐỔI/BRANCH] đối chiếu README và chỉ báo lỗi có thể tái hiện.
Kiểm tra luồng hoàn chỉnh Flow 1–3, dữ liệu ngựa nhất quán giữa hồ sơ/lịch/y tế,
phân quyền năm vai trò, truy cập URL trực tiếp, validation, xung đột lịch và trạng
thái loading/empty/error/no access. Kiểm tra đặc biệt việc khóa một ngựa đã có lịch,
ngựa Chấn thương/Cách ly nhưng thiếu khóa, không tự gỡ khóa khi đổi trạng thái,
và quyền dừng/gỡ khóa. Xác nhận Flow 4–5 không bị trình bày như đã hoàn tất nếu
chỉ là placeholder. Kiểm tra responsive và accessibility theo tiêu chí README.
Trả kết quả theo mức độ: lỗi + bước tái hiện + vị trí; sau đó liệt kê kiểm tra đã
chạy và kết quả. Không khẳng định test/build pass nếu chưa chạy.
```
