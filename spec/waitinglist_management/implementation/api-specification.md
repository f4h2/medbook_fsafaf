# Development Package — API Specification: Danh sách chờ

> **Cập nhật 15/12/2026:** mở rộng từ 1 endpoint (CT-01) lên đủ 6 endpoint danh sách chờ (CT-01 → CT-10) theo mã nguồn hiện tại. Các ví dụ lấy từ lần gọi thật trên DB tạm ngày 15/12/2026; `npm test` cùng ngày: 86 test, 86 pass.

## 1. Mục tiêu

Đặc tả các API danh sách chờ của MedBook, làm đầu vào cho QA:

| # | Method | Path | Role | Task | Căn cứ |
| --- | --- | --- | --- | --- | --- |
| 1 | `POST` | `/api/waiting-list` | patient, staff | CT-01, CT-02 | US-01, US-02, US-07; AC-01.1 → AC-01.4; BR-WL-01, 02 |
| 2 | `GET` | `/api/waiting-list/my` | patient | CT-03 | US-03 |
| 3 | `GET` | `/api/waiting-list` | staff | CT-10 | US-08; BR-WL-03 |
| 4 | `DELETE` | `/api/waiting-list/:id` | patient, staff | CT-04 | US-04, US-08; AC-01.5; BR-WL-07 |
| 5 | `POST` | `/api/waiting-list/:id/accept` | patient, staff | CT-07, T036 | US-03, US-08; AC-03.1, AC-03.5; BR-WL-05, 10 |
| 6 | `POST` | `/api/waiting-list/:id/decline` | patient | CT-07 | US-03; AC-03.2; BR-WL-06 |

16 endpoint cũ giữ nguyên đường dẫn và định dạng; phần hành vi thay đổi của endpoint slot và hủy lịch ghi ở mục 9.

## 2. Quy ước chung

| Hạng mục | Quy ước |
| --- | --- |
| Base URL | `http://localhost:4300` (mặc định `PORT=4300`) |
| Xác thực | Header `X-Demo-User-Id: <users.id>` (cơ chế demo) |
| Content-Type | `application/json` |
| Thành công | `{ "data": ... }`; endpoint ghi dữ liệu của danh sách chờ có thêm `"message": "<thông báo tiếng Việt>"` |
| Lỗi | `{ "error": "<thông điệp tiếng Việt>" }`; lỗi nghiệp vụ có mã thì thêm `"code": "<MÃ>"` |
| Thời gian | `createdAt`, `expiresAt` dạng `YYYY-MM-DD HH24:MI` theo múi giờ phòng khám (`CLINIC_TIMEZONE`, mặc định `Asia/Ho_Chi_Minh`) |

Lỗi chung cho mọi endpoint:

| HTTP | `error` | Khi nào |
| --- | --- | --- |
| 401 | `Thiếu tài khoản demo` / `Tài khoản demo không hợp lệ` | Thiếu hoặc sai header |
| 403 | `Không đủ quyền` | Sai vai trò |
| 400 | `id không hợp lệ` | `:id` không phải số nguyên dương |

> Bản thiết kế tuần 2 ghi lỗi dạng `{ error: { code, message } }`. Nhóm chốt ngày 15/12/2026 giữ `{ error, code? }` vì đổi định dạng sẽ phá 16 endpoint cũ (constitution I; `RequirementClarificationLog.md` Q14).

### 2.1. Đối tượng lượt chờ (`entry`)

Cả 6 endpoint trả lượt chờ theo cùng cấu trúc:

| Trường | Kiểu | Mô tả |
| --- | --- | --- |
| `id` | integer | Mã lượt chờ |
| `patientId`, `patientName` | integer, string | `patients.id` và tên bệnh nhân |
| `specializationId`, `specialization` | integer, string | Chuyên khoa |
| `doctorId`, `doctorName` | integer \| null, string \| null | Bác sĩ chỉ định; `null` khi `anyDoctor = true` |
| `anyDoctor` | boolean | Chấp nhận bất kỳ bác sĩ cùng chuyên khoa |
| `priority` | `normal` \| `urgent` | Mức ưu tiên |
| `status` | string | `waiting`, `notified`, `accepted`, `declined`, `expired`, `cancelled` |
| `reservedSlotId` | integer \| null | Slot đã đề xuất |
| `expiresAt` | string \| null | Hạn phản hồi (15 phút sau khi đề xuất) |
| `expiresInSeconds` | integer \| null | Số giây còn lại; chỉ có khi `notified` |
| `offerDate`, `offerStartTime`, `offerEndTime`, `offerDoctorName` | string \| null | Thông tin slot đề xuất; chỉ có khi `notified` |
| `desiredDate` | string \| null | Ngày muốn khám `YYYY-MM-DD`; `null` với lượt chờ tạo trước khi có trường này (ghép mọi ngày) |
| `createdBy` | integer | `users.id` của người tạo (bệnh nhân hoặc nhân viên đăng ký hộ) |
| `acceptedBy` | integer \| null | `users.id` của người bấm chấp nhận (bệnh nhân hoặc nhân viên); `null` khi chưa chấp nhận |
| `createdAt` | string | Thời điểm đăng ký |

## 3. `POST /api/waiting-list` — Đăng ký danh sách chờ

Luồng: `waitingList.routes` → `waitingListService.registerWaitingList` → `doctorRepository` + `patientRepository` + `waitingListRepository` → `domain/slotMatching.matchEntry`.

### 3.1. Request body

| Trường | Kiểu | Bắt buộc | Mặc định | Mô tả |
| --- | --- | --- | --- | --- |
| `specializationId` | integer > 0 | Có | — | Chuyên khoa muốn chờ |
| `desiredDate` | string `YYYY-MM-DD` | Có | — | Ngày muốn khám; chỉ ghép slot đúng ngày này (BR-WL-11). Không được ở quá khứ theo giờ phòng khám. Qua ngày này mà lượt vẫn `waiting` thì sweeper chuyển thành `expired` (R9) |
| `anyDoctor` | boolean | Không | `true` | `true`: bất kỳ bác sĩ cùng chuyên khoa; `false`: chỉ khám đúng `doctorId` (BR-WL-02) |
| `doctorId` | integer > 0 | Có khi `anyDoctor = false` | `null` | Bác sĩ chỉ định, phải thuộc `specializationId`. Khi `anyDoctor = true` trường này bị bỏ qua (A3, nhóm chốt 15/12/2026) |
| `patientId` | integer > 0 | Có khi người gọi là staff | — | Bệnh nhân được đăng ký hộ. Bệnh nhân gửi trường này thì bị bỏ qua, luôn đăng ký cho chính mình |
| `priority` | `normal` \| `urgent` | Không | `normal` | Chỉ staff được chọn `urgent`. Bệnh nhân gửi `urgent` bị từ chối `403`; gửi `normal` hoặc bỏ trống thì là `normal`; giá trị khác hai loại này là `400` (AC-01.7, BR-WL-13) |

### 3.2. Response thành công — `201 Created`

`{ "data": <entry>, "message": "Đã đăng ký danh sách chờ thành công" }`

`status` trong phản hồi:
- `waiting`: kết quả bình thường của một đăng ký thành công, vì chuyên khoa đã hết slot trống trong ngày muốn khám (BR-WL-12).
- `notified`: hiếm khi xảy ra, chỉ khi một slot vừa trống đúng giữa lúc kiểm tra và lúc tạo lượt chờ (đua nhau); khi đó hệ thống đề xuất ngay slot đó và giữ 15 phút (T031, lớp bảo vệ). Còn slot trống từ trước thì bị từ chối `409`, xem 3.3.

### 3.3. Mã lỗi

Các câu ghi A4 do AI đề xuất và được nhóm duyệt ngày 15/12/2026.

| HTTP | `code` | `error` | Khi nào | Căn cứ |
| --- | --- | --- | --- | --- |
| 400 | — | `Thiếu specializationId` / `specializationId không hợp lệ` | Không gửi / không phải số nguyên dương | A4 |
| 400 | — | `Thiếu desiredDate` / `desiredDate không hợp lệ, cần dạng YYYY-MM-DD` | Không gửi / sai định dạng hoặc ngày không có thật | BR-WL-11 |
| 400 | — | `Ngày muốn khám không được ở quá khứ` | `desiredDate` trước ngày hiện tại của phòng khám | BR-WL-11 |
| 400 | — | `anyDoctor phải là true hoặc false` | `anyDoctor` không phải boolean | A4 |
| 400 | — | `Vui lòng chọn bác sĩ khi chỉ khám đúng bác sĩ này` | `anyDoctor = false` nhưng thiếu `doctorId` | AC-01.2, A4 |
| 400 | — | `doctorId không hợp lệ` | `doctorId` không phải số nguyên dương | A4 |
| 400 | — | `Bác sĩ không thuộc chuyên khoa đã chọn` | Bác sĩ khác chuyên khoa | BR-WL-02, A4 |
| 400 | — | `Thiếu patientId` / `patientId không hợp lệ` | Staff không gửi / gửi sai `patientId` | AC-01.4, A4 |
| 400 | — | `priority phải là normal hoặc urgent` | Gửi `priority` khác hai giá trị này (cả bệnh nhân lẫn staff) | AC-01.4, A4 |
| 403 | `URGENT_NOT_ALLOWED` | `Chỉ nhân viên y tế mới được đăng ký ca khẩn cấp (urgent)` | Bệnh nhân gửi `priority = urgent` | AC-01.7, BR-WL-13 |
| 404 | — | `Không tìm thấy chuyên khoa` / `Không tìm thấy bác sĩ` / `Không tìm thấy bệnh nhân` | Id không tồn tại | A4 |
| 409 | `ALREADY_IN_WAITING_LIST` | `Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này` | Đã có lượt `waiting`/`notified` cùng chuyên khoa, kể cả khi gửi đồng thời hoặc staff đăng ký hộ | AC-01.3, BR-WL-01 |
| 409 | `SLOTS_AVAILABLE` | `Vẫn còn slot trống phù hợp trong ngày muốn khám, vui lòng đặt lịch trực tiếp` | Còn slot `available` chưa bắt đầu, đúng chuyên khoa (hoặc bác sĩ chỉ định), đúng ngày muốn khám và không trùng lịch của bệnh nhân. Không áp dụng đệm 30 phút | AC-01.6, BR-WL-12 |

### 3.4. Ví dụ

**Chuyên khoa đã hết slot (AC-01.1)**, tức mọi slot ngày 2026-12-16 đã có người đặt hoặc bị chặn

```http
POST /api/waiting-list
X-Demo-User-Id: 1
Content-Type: application/json

{ "specializationId": 1, "desiredDate": "2026-12-16" }
```

```json
HTTP/1.1 201 Created
{
  "data": {
    "id": 1,
    "patientId": 1,
    "patientName": "Nguyễn Minh An",
    "specializationId": 1,
    "specialization": "Tim mạch",
    "doctorId": null,
    "doctorName": null,
    "anyDoctor": true,
    "priority": "normal",
    "status": "waiting",
    "reservedSlotId": null,
    "expiresAt": null,
    "expiresInSeconds": null,
    "offerDate": null,
    "offerStartTime": null,
    "offerEndTime": null,
    "offerDoctorName": null,
    "desiredDate": "2026-12-16",
    "createdBy": 1,
    "acceptedBy": null,
    "createdAt": "2026-12-15 22:36"
  },
  "message": "Đã đăng ký danh sách chờ thành công"
}
```

**Còn slot trống đúng ngày (AC-01.6):** cùng request nhưng chuyên khoa còn slot `available` ngày 2026-12-16:

```json
HTTP/1.1 409 Conflict
{
  "error": "Vẫn còn slot trống phù hợp trong ngày muốn khám, vui lòng đặt lịch trực tiếp",
  "code": "SLOTS_AVAILABLE"
}
```

**Bệnh nhân gửi `urgent` (AC-01.7):** `403 Forbidden`, `{ "error": "Chỉ nhân viên y tế mới được đăng ký ca khẩn cấp (urgent)", "code": "URGENT_NOT_ALLOWED" }`, không tạo lượt chờ.

**Chỉ định bác sĩ (AC-01.2):** `{ "specializationId": 1, "desiredDate": "2026-12-16", "doctorId": 1, "anyDoctor": false }` → `201`, `doctorId: 1`, `doctorName: "BS. Phạm Mạnh Hùng"`, `anyDoctor: false`.

**Nhân viên đăng ký hộ (AC-01.4):** header `X-Demo-User-Id: 2`, body `{ "patientId": 2, "specializationId": 1, "desiredDate": "2026-12-16", "priority": "urgent" }` → `201`, `patientName: "Trần Hà Linh"`, `priority: "urgent"`, `createdBy: 2`.

**Đăng ký trùng (AC-01.3)**

```json
HTTP/1.1 409 Conflict
{
  "error": "Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này",
  "code": "ALREADY_IN_WAITING_LIST"
}
```

Lưu ý: `id` có thể nhảy số vì yêu cầu bị 409 vẫn tiêu thụ giá trị sequence.

### 3.5. Tác động dữ liệu

- Tạo 1 bản ghi `waiting_list`, lưu `created_by`.
- Hiếm khi (đua nhau, xem 3.2) có đề xuất ngay: slot → `reserved`, lượt chờ → `notified`, ghi `notified_at` và `expires_at = now() + 15 phút`.
- Ràng buộc DB: `uq_patient_active_waiting (patient_id, specialization_id) WHERE status IN ('waiting','notified')`.

## 4. `GET /api/waiting-list/my` — Lượt chờ của tôi

Trả `200 { "data": [<entry>] }`: mọi lượt của bệnh nhân đang đăng nhập, gồm cả lượt đã đóng, mới nhất trước. Lượt `notified` có thông tin slot và `expiresInSeconds` để giao diện đếm ngược.

## 5. `GET /api/waiting-list` — Nhân viên xem danh sách chờ

| Query | Mặc định | Mô tả |
| --- | --- | --- |
| `specializationId` | tất cả | Lọc theo chuyên khoa |
| `status` | `waiting` + `notified` | Một trong 6 trạng thái, hoặc `all` |

Trả `200 { "data": [<entry>] }`, sắp `urgent` trước, rồi `created_at` tăng dần (BR-WL-03). Chưa có phân trang.

| HTTP | `error` | Khi nào |
| --- | --- | --- |
| 400 | `status không hợp lệ` | `status` ngoài các giá trị trên |
| 400 | `specializationId không hợp lệ` | Không phải số nguyên dương |

## 6. `DELETE /api/waiting-list/:id` — Hủy lượt chờ

Trả `200 { "data": <entry>, "message": "Đã hủy lượt chờ thành công" }`, `status = cancelled`. Bệnh nhân chỉ hủy được lượt của mình, staff hủy hộ được mọi lượt. Nếu lượt đang `notified`, slot được nhả và ghép ngay cho người kế tiếp.

| HTTP | `code` | `error` | Khi nào |
| --- | --- | --- | --- |
| 404 | — | `Không tìm thấy lượt chờ` | Không tồn tại, hoặc là lượt của người khác (không trả 403 để tránh lộ dữ liệu, R-08) |
| 409 | `WAITING_LIST_NOT_ACTIVE` | `Lượt chờ không còn hoạt động nên không thể hủy` | Lượt không còn `waiting`/`notified` |

## 7. `POST /api/waiting-list/:id/accept` — Chấp nhận đề xuất

Body: `type` (không bắt buộc) — `online` là khám trực tuyến, giá trị khác hoặc bỏ trống là `in_person`.

Trong một transaction: tạo `appointments` (`booked`), slot → `booked`, lượt chờ → `accepted`, ghi `accepted_by` là tài khoản đang gọi.

**Nhân viên chấp nhận hộ (BR-WL-10):** staff gọi cùng endpoint này với mọi lượt chờ; lịch hẹn vẫn thuộc về bệnh nhân. Ví dụ Mai (`X-Demo-User-Id: 2`) nhận hộ Linh → `200`, `entry.acceptedBy: 2`, `appointment.patientId: 2` (Linh).

```json
HTTP/1.1 200 OK
{
  "data": {
    "entry": { "id": 1, "status": "accepted", "reservedSlotId": 3, "acceptedBy": 1 },
    "appointment": { "id": 3, "slotId": 3, "status": "booked", "type": "in_person", "date": "2026-12-16", "startTime": "09:00", "endTime": "09:30" }
  },
  "message": "Đặt lịch thành công từ đề xuất danh sách chờ"
}
```
(đã lược bớt trường)

| HTTP | `code` | `error` | Khi nào |
| --- | --- | --- | --- |
| 404 | — | `Không tìm thấy lượt chờ` | Không tồn tại, hoặc bệnh nhân gọi với lượt của người khác |
| 409 | `OFFER_NOT_AVAILABLE` | `Đề xuất đã hết hạn hoặc không còn khả dụng` | Lượt không còn `notified`, đã quá 15 phút, hoặc slot không còn `reserved` (AC-03.5) |

## 8. `POST /api/waiting-list/:id/decline` — Từ chối đề xuất

Trả `200 { "data": <entry>, "message": "Đã từ chối đề xuất, slot được chuyển cho người kế tiếp" }`, `status = declined`. Trong cùng transaction, slot được nhả về `available` và ghép cho người kế tiếp; không có ai phù hợp thì slot giữ `available`.

Chỉ bệnh nhân được từ chối; staff gọi → 403 `Không đủ quyền` (dùng `DELETE` để hủy hộ).

Lỗi: 404 như mục 7; 409 `OFFER_NOT_AVAILABLE` khi lượt không còn `notified`.

## 9. Ghép nối tự động và ảnh hưởng tới API cũ

Không có endpoint riêng để kích hoạt ghép nối. `src/domain/slotMatching.js` chạy trong transaction của thao tác làm slot trống:

| Sự kiện | Hành vi |
| --- | --- |
| `POST /api/appointments/:id/cancel` | Slot trống được ghép ngay cho người chờ phù hợp |
| `POST /api/slots` | Slot mới được ghép ngay; phản hồi có thể là `status: "reserved"`. Slot chồng giờ cùng bác sĩ → 409 `SLOT_OVERLAP` |
| `PUT /api/slots/:id` với `available` | Mở lại rồi ghép ngay. Slot đang `reserved` → 409 `Khung giờ đang được tạm giữ cho bệnh nhân trong danh sách chờ` |
| `PUT /api/slots/:id` với `unavailable` (hoặc `booked`) khi slot đang `reserved` | Hủy đề xuất, lượt chờ về `waiting` với `priority = urgent`, rồi thử ghép slot khác (AC-03.4, BR-WL-08) |
| `GET /api/slots/available`, `GET /api/doctors/:id/slots` | Chỉ trả slot `available`, nên slot `reserved`/`unavailable` không hiện công khai |
| Tiến trình `src/workers/timeoutSweeper.js` (mỗi 60 giây và lúc khởi động) | Đề xuất quá 15 phút → `expired`, slot ghép cho người kế tiếp (AC-03.3); sau đó ghép các lượt `waiting` còn sót |

Điều kiện ghép: slot `available`, đúng ngày `desiredDate` của lượt chờ (lượt cũ không có ngày thì mọi ngày), còn cách giờ khám ít nhất 30 phút theo giờ phòng khám (BR-WL-09); cùng chuyên khoa; đúng bác sĩ nếu có chỉ định; bệnh nhân không trùng lịch `booked`/`confirmed` hoặc đề xuất khác đang mở. Thứ tự: `urgent` → `created_at` → khớp đích danh bác sĩ.

Slot còn dưới 30 phút không được ghép nhưng vẫn `available`, nên vẫn hiện công khai và đặt tự do được.

## 10. Prompt đã dùng (bản CT-01)

> Dựa trên mã nguồn CT-01 (`src/routes/waitingList.routes.js`, `src/services/waitingListService.js`), test `tests/waitlist.test.js` và Blueprint tuần 2 §4, hãy đặc tả các API mới mà CT-01 thêm vào: method, path, role, request, response, mã lỗi, ví dụ. Chỉ mô tả hành vi đã hiện thực và đã có test; chỗ khác với Blueprint hoặc chưa được duyệt đánh dấu [CẦN XÁC NHẬN]. Dùng làm đầu vào Activity 2.

## 11. Human Review

| Câu hỏi checklist | Đề xuất của AI |
| --- | --- |
| Đặc tả có khớp với hành vi đã hiện thực không? | Có — đối chiếu với route, service và repository ngày 15/12/2026. |
| Mã lỗi nào chưa có test tự động? | `anyDoctor` sai kiểu, `doctorId` sai định dạng hoặc không tồn tại, `id không hợp lệ`. |
| Có điểm nào khác Blueprint cần Human xác nhận không? | Không còn điểm nào: định dạng lỗi và FK `patient_id` cũng đã chốt ngày 15/12/2026 (`RequirementClarificationLog.md` Q8 – Q15). |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
