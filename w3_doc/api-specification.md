# Development Package — API Specification (CT-01)

## 1. Mục tiêu

Đặc tả API mới mà CT-01 thêm vào MedBook, làm đầu vào cho Activity 2 (QA). Chỉ gồm **1 endpoint**: `POST /api/waiting-list`. 16 endpoint cũ giữ nguyên.

## 2. Quy ước chung (theo codebase hiện có)

| Hạng mục | Quy ước |
| --- | --- |
| Base URL | `http://localhost:4300` (mặc định `PORT=4300`) |
| Xác thực | Header `X-Demo-User-Id: <users.id>` (cơ chế demo) |
| Content-Type | `application/json` |
| Thành công | `{ "data": ... }` |
| Lỗi | `{ "error": "<thông điệp tiếng Việt>" }`; lỗi nghiệp vụ có mã thì thêm `"code": "<MÃ>"` (bổ sung, không thay thế) |

> [CẦN XÁC NHẬN] Architecture Blueprint/Impact Analysis tuần 2 ghi định dạng lỗi `{ error: { code, message } }`. Định dạng đó không được dùng vì sẽ phá hợp đồng 16 endpoint cũ (constitution I).

## 3. `POST /api/waiting-list` — Đăng ký danh sách chờ

| Thuộc tính | Giá trị |
| --- | --- |
| Method | `POST` |
| Path | `/api/waiting-list` |
| Role | `patient` (staff → 403 cho tới CT-02) |
| Căn cứ | US-01, US-02; AC-01.1, AC-01.2, AC-01.3; BR-WL-01, BR-WL-02; SEC rủi ro 1.2; Blueprint §4 mục 1 |
| Luồng | `waitingList.routes` → `waitingListService.registerWaitingList` → `doctorRepository` + `waitingListRepository` |

### 3.1. Request body

| Trường | Kiểu | Bắt buộc | Mặc định | Mô tả |
| --- | --- | --- | --- | --- |
| `specializationId` | integer > 0 | Có | — | Chuyên khoa muốn chờ |
| `anyDoctor` | boolean | Không | `true` | `true`: bất kỳ bác sĩ cùng chuyên khoa; `false`: chỉ khám đúng `doctorId` (BR-WL-02) |
| `doctorId` | integer > 0 | Có khi `anyDoctor = false` | `null` | Bác sĩ chỉ định, phải thuộc `specializationId`. Khi `anyDoctor = true` trường này bị bỏ qua [CẦN XÁC NHẬN A3] |
| `priority` | string | Không | — | Bệnh nhân gửi giá trị nào cũng bị ghi `normal` (SEC 1.2) |

`patientId` **không** nhận từ body; lấy từ tài khoản đang đăng nhập (`req.user.patientId`).

### 3.2. Response thành công — `201 Created`

| Trường | Kiểu | Mô tả |
| --- | --- | --- |
| `id` | integer | Mã lượt chờ |
| `patientId` | integer | `patients.id` của người gọi |
| `specializationId` | integer | |
| `specialization` | string | Tên chuyên khoa |
| `doctorId` | integer \| null | |
| `doctorName` | string \| null | |
| `anyDoctor` | boolean | |
| `priority` | `"normal"` | Luôn `normal` với bệnh nhân |
| `status` | `"waiting"` | Trạng thái khởi tạo |
| `createdAt` | string `YYYY-MM-DD HH24:MI` | Thời điểm đăng ký, định dạng theo múi giờ phiên PostgreSQL (container DB đang là UTC — giống `createdAt` của appointments hiện có) |

### 3.3. Mã lỗi

| HTTP | `code` | `error` | Khi nào | Căn cứ |
| --- | --- | --- | --- | --- |
| 400 | — | `Thiếu specializationId` | Không gửi `specializationId` | Validate (A4) |
| 400 | — | `specializationId không hợp lệ` | Không phải số nguyên dương | A4 [CẦN XÁC NHẬN] |
| 400 | — | `anyDoctor phải là true hoặc false` | `anyDoctor` không phải boolean | A4 [CẦN XÁC NHẬN] |
| 400 | — | `Vui lòng chọn bác sĩ khi chỉ khám đúng bác sĩ này` | `anyDoctor = false` nhưng thiếu `doctorId` | AC-01.2, A4 |
| 400 | — | `doctorId không hợp lệ` | `doctorId` không phải số nguyên dương | A4 [CẦN XÁC NHẬN] |
| 400 | — | `Bác sĩ không thuộc chuyên khoa đã chọn` | Bác sĩ khác chuyên khoa | BR-WL-02, A4 |
| 401 | — | `Thiếu tài khoản demo` / `Tài khoản demo không hợp lệ` | Thiếu/sai header | Có sẵn (`demoAuth`) |
| 403 | — | `Không đủ quyền` | Role khác `patient` | Có sẵn (`requireRole`) |
| 404 | — | `Không tìm thấy chuyên khoa` | `specializationId` không tồn tại | A4 [CẦN XÁC NHẬN] |
| 404 | — | `Không tìm thấy bác sĩ` | `doctorId` không tồn tại | A4 [CẦN XÁC NHẬN] |
| 409 | `ALREADY_IN_WAITING_LIST` | `Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này` | Đã có lượt `waiting`/`notified` cùng chuyên khoa (kể cả khi gửi đồng thời) | AC-01.3, BR-WL-01 |

### 3.4. Ví dụ

**Đăng ký bất kỳ bác sĩ (AC-01.1)**

```http
POST /api/waiting-list
X-Demo-User-Id: 1
Content-Type: application/json

{ "specializationId": 1 }
```

```json
HTTP/1.1 201 Created
{
  "data": {
    "id": 1,
    "patientId": 1,
    "specializationId": 1,
    "specialization": "Tim mạch",
    "doctorId": null,
    "doctorName": null,
    "anyDoctor": true,
    "priority": "normal",
    "status": "waiting",
    "createdAt": "2026-12-02 12:41"
  }
}
```

**Chỉ định bác sĩ (AC-01.2)**

```json
{ "specializationId": 1, "doctorId": 1, "anyDoctor": false }
```
→ `201`, `doctorId: 1`, `doctorName: "BS. Phạm Mạnh Hùng"`, `anyDoctor: false`.

**Đăng ký trùng (AC-01.3)**

```json
HTTP/1.1 409 Conflict
{
  "error": "Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này",
  "code": "ALREADY_IN_WAITING_LIST"
}
```

**Bác sĩ khác chuyên khoa**

```json
HTTP/1.1 400 Bad Request
{ "error": "Bác sĩ không thuộc chuyên khoa đã chọn" }
```

Ví dụ ở trên được lấy từ lần gọi thật trên DB kiểm thử (cổng 55433). Lưu ý: `id` có thể nhảy số vì yêu cầu bị 409 vẫn tiêu thụ giá trị sequence.

### 3.5. Tác động dữ liệu

- Tạo 1 bản ghi `waiting_list` với `status = 'waiting'`, `priority = 'normal'`, `created_at = now()`.
- Không thay đổi `slots`, `appointments`.
- Ràng buộc DB: `uq_patient_active_waiting (patient_id, specialization_id) WHERE status IN ('waiting','notified')`.

## 4. Các endpoint của feature chưa có (thuộc task sau)

| Endpoint | Task |
| --- | --- |
| `GET /api/waiting-list/my` | CT-03 |
| `DELETE /api/waiting-list/:id` | CT-04 |
| `POST /api/waiting-list/:id/accept`, `/decline` | CT-07 |
| `GET /api/waiting-list` (staff) [CẦN XÁC NHẬN] | CT-10 |

## 5. Prompt đã dùng

> Dựa trên mã nguồn CT-01 (`src/routes/waitingList.routes.js`, `src/services/waitingListService.js`), test `tests/waitlist.test.js` và Blueprint tuần 2 §4, hãy đặc tả các API mới mà CT-01 thêm vào: method, path, role, request, response, mã lỗi, ví dụ. Chỉ mô tả hành vi đã hiện thực và đã có test; chỗ khác với Blueprint hoặc chưa được duyệt đánh dấu [CẦN XÁC NHẬN]. Dùng làm đầu vào Activity 2.

## 6. Human Review

| Câu hỏi checklist | Đề xuất của AI |
| --- | --- |
| Đặc tả có khớp với hành vi đã hiện thực và đã test không? | Có — mọi mã lỗi trong bảng 3.3 đều có trong code; 409, 400 (bác sĩ khác khoa, thiếu doctorId, thiếu specializationId), 404 chuyên khoa, 401, 403 đã có test. |
| Có điểm nào khác Blueprint cần Human xác nhận không? | Có — định dạng lỗi, FK `patient_id`, xử lý `doctorId` khi `anyDoctor=true`, câu chữ lỗi. |
| Đã đủ để QA thiết kế test ở Activity 2 chưa? | Đề xuất: đủ cho phạm vi CT-01. |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
