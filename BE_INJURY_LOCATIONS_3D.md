# Vị trí chấn thương trên phiếu khám

## Tích hợp với BE `6ae1659`

FE gửi mảng `injuryLocations` theo thứ tự chọn khi khám định kỳ, khám sự cố và tái khám. Khi sửa bệnh án, FE chỉ gửi lại mảng nếu dữ liệu thay đổi hoặc cần chuyển đổi phiếu cũ. FE đọc được cả trường đơn và các vị trí từng lưu kèm triệu chứng hoặc ghi chú. Khi thử khám định kỳ trên H2, API tạo phiếu và API lịch sử cùng trả về hai vị trí “Vai”, “Hông” theo đúng thứ tự.

## Đề xuất ban đầu cho BE `ec203fd` ngày 14/12/2026

Phần dưới giữ lại định dạng cũ để đối chiếu.

### Kết quả đối chiếu

Đã gọi `GET /api/treatment/injury-locations` trên BE cục bộ bằng vai trò Vet. **Cả 16 giá trị đều khớp với FE.** Không cần thêm tên vị trí hay lưu tọa độ Three.js.

| Nhóm | Giá trị API |
| --- | --- |
| Đầu và thân | Đầu, Cổ, Vai, Ngực, Lưng, Bụng, Hông |
| Chân | Chân trước, Chân sau, Chân trước bên trái, Chân trước bên phải, Chân sau bên trái, Chân sau bên phải |
| Còn lại | Móng, Đuôi, Khác |

FE có 15 điểm trên mô hình. “Khác” chỉ hiển thị trong danh sách vì không có tọa độ cố định.

### Phần cần BE hỗ trợ ở bản cũ

Hiện `MedicalRecord`, `TreatmentExamRequest`, `TreatmentExamRequest.Edit` và `HorseMedicalHistoryResponse` chỉ có một chuỗi `injuryLocation`. `HorseTreatmentService.validateLocation` kiểm tra chuỗi này theo danh mục nên không thể ghép nhiều tên vào cùng trường. `RoutineExamRequest` chưa có trường vị trí.

Đề nghị thêm **`injuryLocations` dạng mảng có thứ tự** vào dữ liệu lưu, request và response. Phần tử đầu là vị trí chính. Giữ `injuryLocation` bằng phần tử đầu cho các phiên bản FE cũ. Giữ mức độ chấn thương chung và các quy tắc nghiệp vụ hiện tại.

Ví dụ phần dữ liệu vị trí của một phiếu khám

```json
{
  "injuryLocation": "Vai",
  "injuryLocations": ["Vai", "Chân trước bên trái", "Chân sau bên phải"]
}
```

| API | Thay đổi đề xuất |
| --- | --- |
| `POST /api/incidents/{id}/exam` | Lưu đầy đủ vị trí khi khám sự cố. |
| `POST /api/horses/{id}/treatment-exams` | Lưu đầy đủ vị trí khi tái khám. |
| `POST /api/horses/{id}/routine-exams` | Cho phép gửi các vị trí khi khám định kỳ có chấn thương. |
| `PATCH /api/medical-records/{id}` | Cho Vet cập nhật danh sách theo quyền sửa phiếu hiện có. Nếu không gửi trường vị trí thì giữ nguyên. |
| `GET /api/horses/{id}/medical-history` | Trả mảng theo từng phiếu cho Vet, Head Trainer, Horse Owner và các vai trò đã có quyền đọc. |
| `GET /api/horses/{id}/treatment-exams` | Trả cùng danh sách trong lịch sử điều trị của Vet. |

### Tương thích với phiếu cũ

- FE cũ lưu vị trí chính trong `injuryLocation`. Vị trí bổ sung nằm ở dòng cuối của `symptoms`, ví dụ `Vị trí chấn thương bổ sung: Chân trước bên trái, Chân sau bên phải`.
- Với khám định kỳ, FE cũ ghi dòng `Vị trí chấn thương: Vai, Lưng` ở cuối `note`. `RoutineExamService` lưu nội dung này vào `diagnosis`.
- Khi chuyển đổi, giữ nguyên văn bản gốc. Với phiếu cũ chưa có dữ liệu mảng, đề nghị trả `null` hoặc bỏ trường để FE tiếp tục đọc theo định dạng cũ. Phân biệt với `[]` là phiếu mới không có vị trí. Thống nhất với FE trước khi dừng cách lưu tạm.

## Kiểm tra trước khi bàn giao

1. Vet lưu ba vị trí như ví dụ. Sau khi tải lại, Trainer và Owner được cấp quyền thấy đủ ba vị trí đúng thứ tự, không thể chỉnh sửa.
2. Vet bỏ một vị trí và đổi vị trí chính. Sau khi lưu, mảng và trường đơn khớp nhau. Chỉ sửa chẩn đoán không làm mất vị trí.
3. Từ chối tên ngoài danh mục, vị trí trùng và dữ liệu mâu thuẫn giữa vị trí chính với phần tử đầu. Giữ kiểm tra phiếu hồi phục và mức độ theo nghiệp vụ hiện có.
4. Phiếu cũ vẫn đọc được. Phiếu mới không phải dùng dung lượng của triệu chứng hoặc ghi chú để lưu vị trí.
