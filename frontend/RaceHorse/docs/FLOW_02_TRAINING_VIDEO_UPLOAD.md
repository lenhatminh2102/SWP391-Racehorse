# Flow 02 · Đính kèm video khi đánh giá buổi tập

FE đã đổi ô dán link thành chọn file từ máy. Đây là hợp đồng đề xuất cho BE. Hiện tại `TrainingSessionController.evaluate` chỉ nhận JSON và `EvaluateSessionRequest.videoUrls` chỉ nhận URL HTTP/HTTPS.

## API cần bổ sung

Giữ `POST /api/training-sessions/{id}/evaluate` và quyền HEAD_TRAINER phụ trách buổi tập. Phân biệt hai kiểu yêu cầu theo Content-Type.

| Content-Type | Khi nào FE gửi | Dữ liệu |
| --- | --- | --- |
| `application/json` | Không có file | Giữ hợp đồng cũ với `rating`, `comment` và `videoUrls: []`. Tiếp tục hỗ trợ các client gửi link cũ. |
| `multipart/form-data` | Có video | Nhận các trường bên dưới trong cùng một yêu cầu. |

| Tên phần | Kiểu dữ liệu phía Spring | Yêu cầu |
| --- | --- | --- |
| `rating` | `@RequestParam Integer` | Bắt buộc, từ 1 đến 5 |
| `comment` | `@RequestParam(required = false) String` | Tối đa 1.000 ký tự, cho phép rỗng |
| `videos` | `@RequestPart("videos") List<MultipartFile>` | Từ 1 đến 10 file, lặp cùng tên `videos`, không dùng `videos[]` |

Ví dụ kiểm thử với một buổi đã hoàn thành trên môi trường thử nghiệm

```bash
curl "$BASE_URL/api/training-sessions/42/evaluate" \
  -H "Authorization: Bearer $TOKEN" \
  -F 'rating=5' -F 'comment=Hoàn thành đủ cự ly' \
  -F 'videos=@luot-1.mp4' -F 'videos=@luot-2.webm'
```

## Lưu trữ và phản hồi

- Dùng lại quy tắc buổi DONE, chưa đánh giá, trong 48 giờ. Kiểm tra quyền và điều kiện trước khi ghi file.
- FE cho chọn MP4, WebM, MOV. BE kiểm tra nội dung, định dạng, số lượng và dung lượng thực, từ chối file rỗng. Áp dụng giới hạn mỗi file và mỗi request thống nhất với `GET /api/upload-limits` (`maxFileBytes`, `maxRequestBytes`, giá trị -1 nghĩa là không giới hạn tương ứng).
- Lưu file bằng tên do server tạo, liên kết với bản ghi `SessionVideo`. Không lưu đường dẫn máy cá nhân, URL blob hoặc dữ liệu base64. Bảo vệ việc đọc video theo quyền xem buổi tập. Nếu dùng URL ký có hạn thì tạo lại khi đọc chi tiết, không lưu URL hết hạn làm tham chiếu cố định.
- Chỉ lưu đánh giá, liên kết video và phát thông báo hiện có khi tất cả file hợp lệ. Nếu bất kỳ file nào lỗi, dọn file đã ghi dở, không đánh dấu đã đánh giá. Cho phép gửi lại sau khi sửa lỗi.
- Trả HTTP 200 với `TrainingSessionResponse` như hiện tại. Cả phản hồi lưu và `GET /api/training-sessions/{id}` phải trả `videoUrls` theo thứ tự file, là URL HTTP/HTTPS tuyệt đối mở được trong tab mới cho người có quyền. FE mở bằng thẻ liên kết nên không tự gắn Bearer token khi xem. Giữ khả năng xem các link cũ.
- Ví dụ một phần phản hồi

```json
{
  "id": 42,
  "rating": 5,
  "trainerComment": "Hoàn thành đủ cự ly",
  "videoUrls": ["https://media.example.org/sessions/42/1.mp4", "https://media.example.org/sessions/42/2.webm"]
}
```

## Lỗi và nghiệm thu

Trả JSON có `message` rõ ràng. Dùng 400 cho dữ liệu không hợp lệ, 401/403 cho xác thực và quyền, 413 khi quá dung lượng, 415 khi không hỗ trợ định dạng. Không trả thành công nếu file bị bỏ qua.

Kiểm tra lưu không video, một và nhiều video, file quá lớn, sai định dạng, người không có quyền và lỗi lưu file thứ hai. Đăng nhập bằng tài khoản được phép xem buổi tập và mở lại từng video sau khi tải lại trang.
