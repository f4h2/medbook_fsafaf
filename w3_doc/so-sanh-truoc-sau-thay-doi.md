# So sánh MedBook trước và sau Activity tuần 3 (WB-3)

> Chức năng: *Dynamic Appointment Rescheduling & Waiting List Management* — phần **Danh sách chờ**.
> Ngày đối chiếu: 09/12/2026.

| | Bản gốc (chưa thay đổi) | Bản sau thay đổi |
| --- | --- | --- |
| Nguồn | `NgDucLoc/medbook-speckit-hocvien` commit `5aec64c` (thư mục `medbook/`) | `tuan3_bai_nap/source-code/` |
| Thư mục chạy | `../medbook-goc/` | `./source-code/` |
| Giao diện + API | http://localhost:4301 | http://localhost:4300 |
| PostgreSQL | cổng `55434` | cổng `55432` |
| Lệnh chạy | `docker compose -p medbook-goc up -d` (trong `medbook-goc/`) | `docker compose up -d` (trong `source-code/`) |

Tài khoản demo giống nhau ở cả hai bản: bệnh nhân `an@medbook.local`, nhân viên `mai.staff@medbook.local`, mật khẩu `demo123`.

---

## 1. Tóm tắt

- **Bản gốc** chỉ có đặt lịch, hủy lịch và quản lý slot. **Chưa có danh sách chờ**: mọi API `/api/waiting-list` đều trả `404 Không tìm thấy API`.
- **Bản sau thay đổi** bổ sung danh sách chờ ở mức **backend/API**, gồm các coding task CT-01, CT-02, CT-03, CT-04 và CT-10: đăng ký, nhân viên đăng ký hộ với mức `urgent`, xem lượt chờ, hủy lượt chờ, nhân viên xem danh sách.
- **Giao diện bệnh nhân có thêm mục "Danh sách chờ"** (bổ sung ngày 09/12/2026 để dễ test). Gồm form đăng ký (chuyên khoa, tùy chọn "chỉ khám đúng một bác sĩ"), ô kết quả hiển thị mã HTTP và thông báo của máy chủ, danh sách "Lượt chờ của tôi" có nút hủy, và nút "Chờ" trên từng thẻ bác sĩ. Giao diện nhân viên chưa có phần danh sách chờ (đăng ký hộ, xem danh sách vẫn chỉ qua API).
- **Chức năng cũ giữ nguyên.** 14 test gốc vẫn pass ở cả hai bản, và `tests/api.test.js` không bị sửa.
- **Ghép slot tự động, giữ chỗ 15 phút, chấp nhận/từ chối và hết hạn (AC-02.x, AC-03.x) chưa được hiện thực** (CT-05 đến CT-09).

---

## 2. So sánh theo User Story

Mã US lấy theo `specification/week2/activity1/UserStories.md`. Cột "Mã trong spec.md" ghi mã mà `speckit-001-waitlist/spec.md` dùng cho cùng nội dung, vì hai tài liệu đánh số lệch nhau (đã ghi `[CẦN XÁC NHẬN]` trong spec.md).

Ký hiệu: ✅ có (qua API) · ⚠️ một phần · ❌ chưa có

| US | Vai trò | Nội dung | Mã trong spec.md | Bản gốc | Sau thay đổi | Coding task |
| --- | --- | --- | --- | --- | --- | --- |
| US-15 | Bệnh nhân | Tự đăng ký vào danh sách chờ | US-01 | ❌ | ✅ `POST /api/waiting-list` | CT-01 |
| US-01 ★ | Nhân viên | Đưa bệnh nhân vào danh sách chờ, kèm chuyên khoa, bác sĩ mong muốn và mức ưu tiên | US-07 | ❌ | ✅ `POST /api/waiting-list` với `patientId` và `priority` | CT-01, CT-02 |
| — | Bệnh nhân | Chờ bất kỳ bác sĩ nào hoặc chỉ đúng một bác sĩ (BR-WL-02) | US-02 | ❌ | ✅ `anyDoctor` / `doctorId` | CT-01 |
| US-09 | Bệnh nhân | Xem các lượt chờ của mình | US-03 (một phần) | ❌ | ✅ `GET /api/waiting-list/my` (chưa có đề xuất slot vì chưa có ghép nối) | CT-03 |
| US-10 | Bệnh nhân | Rời danh sách chờ | US-04 | ❌ | ✅ `DELETE /api/waiting-list/:id` | CT-04 |
| US-08 | Nhân viên | Xem danh sách chờ theo thứ tự xét | US-08 | ❌ | ✅ `GET /api/waiting-list`, sắp xếp `urgent` trước rồi FIFO; nhân viên cũng hủy hộ được | CT-10, CT-04 |
| US-11 ★ | Nhân viên | Điều chỉnh mức ưu tiên của người đang chờ | — | ❌ | ❌ (chỉ chọn được mức ưu tiên lúc tạo) | — |
| US-02 ★ | Nhân viên | Tự động chọn bệnh nhân phù hợp khi có slot trống | US-05 | ❌ | ❌ | CT-06 |
| US-03 ★ | Bệnh nhân | Được báo khi có slot, kèm hạn phản hồi | US-03 | ❌ | ❌ | CT-06, CT-11 |
| US-04 ★ | Bệnh nhân | Chấp nhận đề xuất | US-03 | ❌ | ❌ | CT-07 |
| US-05 ★ | Bệnh nhân | Từ chối đề xuất | US-03 | ❌ | ❌ | CT-07 |
| US-06 ★ | Nhân viên | Chuyển slot cho người kế tiếp khi từ chối hoặc hết hạn | US-09 | ❌ | ❌ | CT-07, CT-08 |
| US-07 | Nhân viên | Được báo kết quả lấp slot | — | ❌ | ❌ | — |
| US-12 | Bác sĩ | Được báo khi lịch thay đổi | — | ❌ | ❌ | — |
| US-13 | Quản trị viên | Điều chỉnh thời gian phản hồi X | — | ❌ | ❌ (hạn cố định 15 phút theo Q1, chưa dùng) | — |
| US-14 | Nhân viên | Xem tỷ lệ slot được lấp | — | ❌ | ❌ | — |
| US-16 ★ | Bệnh nhân | Đổi sang slot sớm hơn vừa trống | — | ❌ | ❌ | — |

**Kết quả:** 6 nội dung đã có qua API, 11 nội dung chưa có. Ba US phía bệnh nhân (US-15 đăng ký, US-09 xem, US-10 hủy) đã có giao diện; các US phía nhân viên mới có API.

---

## 3. So sánh theo Acceptance Criteria

Nguồn: `specification/week2/activity1/AcceptanceCriteria.md`. Cột "Kết quả chạy thực tế" là phản hồi khi gọi API trên cả hai bản đang chạy (mục 7).

| AC | Loại | Yêu cầu tóm tắt | Bản gốc | Sau thay đổi | Kết quả chạy thực tế (bản sau) | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| **AC-01.1** | Happy path | Bệnh nhân đăng ký chờ với `any_doctor = true` → `waiting`, `normal`, có `created_at`, thông báo thành công | ❌ 404 | ✅ | `201`, `status: waiting`, `priority: normal`, `message: "Đã đăng ký danh sách chờ thành công"` | Thông báo hiển thị trong ô kết quả của form "Đăng ký danh sách chờ" |
| **AC-01.2** | Alternative | Chỉ khám đúng một bác sĩ → lưu `doctor_id`, `any_doctor = false` | ❌ 404 | ✅ | `201`, `doctorId: 2`, `anyDoctor: false` | Bổ sung kiểm tra: thiếu `doctorId` → `400`, bác sĩ khác chuyên khoa → `400` |
| **AC-01.3** | Exception | Đăng ký trùng chuyên khoa → `ALREADY_IN_WAITING_LIST` + thông báo | ❌ 404 | ✅ | `409`, `code: ALREADY_IN_WAITING_LIST`, "Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này" | Chặn bằng partial unique index, đúng cả khi gửi đồng thời (test 5 yêu cầu cùng lúc) |
| **AC-01.4** | Alternative (staff) | Nhân viên đăng ký hộ với `urgent`, lưu mã nhân viên tạo | ❌ 404 | ✅ | `201`, `priority: urgent`, `createdBy: 2` (id nhân viên) | Thêm cột `created_by`. Bệnh nhân gửi `urgent` vẫn bị ép về `normal` (SEC 1.2) |
| **AC-01.5** | Alternative (hủy) | Bệnh nhân hủy → `cancelled`, thông báo, không còn được xét | ❌ 404 | ✅ | `200`, `status: cancelled`, "Đã hủy lượt chờ thành công"; hủy lần 2 → `409 WAITING_LIST_NOT_ACTIVE` | Nhân viên hủy hộ được. Bệnh nhân hủy lượt của người khác → `404` (không lộ dữ liệu) |
| AC-02.1 | Happy path | Ghép nối: `urgent` trước `normal`, slot `reserved`, lượt `notified`, hạn 15 phút | ❌ | ❌ | — | CT-05, CT-06 |
| AC-02.2 | Alternative | FIFO theo `created_at` | ❌ | ⚠️ | Danh sách nhân viên đã sắp xếp `urgent` → FIFO | Mới có thứ tự hiển thị, chưa có ghép nối |
| AC-02.3 | Conflict | Bỏ qua người trùng lịch (`SCHEDULE_CONFLICT`) | ❌ | ❌ | — | CT-06 |
| AC-02.4 | Exception | Danh sách chờ rỗng → slot vẫn `available` | ✅ (mặc định) | ✅ (mặc định) | — | Thỏa vì chưa có ghép nối, không phải do hiện thực mới |
| AC-03.1 | Happy path | Chấp nhận đề xuất → tạo appointment, slot `booked`, lượt `accepted` | ❌ | ❌ | — | CT-07 |
| AC-03.2 | Alternative | Từ chối → `declined`, nhả slot, ghép người kế tiếp | ❌ | ❌ | — | CT-07 |
| AC-03.3 | Timeout | Quá 15 phút → `expired`, chuyển người kế tiếp | ❌ | ❌ | — | CT-08 |
| AC-03.4 | Exception | Bác sĩ hủy slot `reserved` → `unavailable`, lượt về `waiting` ưu tiên cao | ❌ | ❌ | — | CT-05, CT-09 |
| AC-03.5 | Conflict | Chấp nhận trễ → `409` "Đề xuất đã hết hạn hoặc không còn khả dụng" | ❌ | ❌ | — | CT-07 |

**Kết quả:** 5/5 AC của nhóm 01 (đăng ký, hủy) đạt ở bản sau thay đổi. Nhóm 02 và 03 (ghép nối, phản hồi) chưa làm; riêng AC-02.4 thỏa sẵn.

---

## 4. So sánh theo Business Rule

| BR | Nội dung | Bản gốc | Sau thay đổi |
| --- | --- | --- | --- |
| BR-WL-01 | Mỗi bệnh nhân tối đa 1 lượt chờ hoạt động cho mỗi chuyên khoa | ❌ | ✅ index `uq_patient_active_waiting` |
| BR-WL-02 | Mặc định bất kỳ bác sĩ nào; có thể chỉ định đích danh | ❌ | ✅ |
| BR-WL-03 | Thứ tự xét: `urgent` → FIFO → khớp bác sĩ | ❌ | ⚠️ mới có lưu `priority` và sắp xếp danh sách; chưa có ghép nối |
| BR-WL-04 | Bỏ qua người trùng lịch | ❌ | ❌ |
| BR-WL-05 | Tạm giữ slot 15 phút | ❌ | ❌ (đã có cột `reserved_slot_id`, `expires_at` để dùng sau) |
| BR-WL-06 | Từ chối / quá hạn → chuyển người kế tiếp | ❌ | ❌ |
| BR-WL-07 | Hủy lượt chờ | ❌ | ✅ (nhánh nhả slot `reserved` đã viết sẵn, nhưng chưa có tác dụng cho tới CT-05) |
| BR-WL-08 | Slot `reserved` bị hủy → hoàn trả lượt chờ | ❌ | ❌ |

---

## 5. So sánh API

| Method | Endpoint | Vai trò | Bản gốc | Sau thay đổi |
| --- | --- | --- | --- | --- |
| — | 16 endpoint cũ (đăng nhập, bác sĩ, slot, lịch hẹn) | — | ✅ | ✅ không đổi logic |
| POST | `/api/waiting-list` | bệnh nhân, nhân viên | ❌ 404 | ✅ **Mới** |
| GET | `/api/waiting-list/my` | bệnh nhân | ❌ 404 | ✅ **Mới** |
| GET | `/api/waiting-list?specializationId=&status=` | nhân viên | ❌ 404 | ✅ **Mới** (bệnh nhân gọi → `403 Không đủ quyền`) |
| DELETE | `/api/waiting-list/:id` | bệnh nhân, nhân viên | ❌ 404 | ✅ **Mới** |

**Thay đổi định dạng lỗi (tương thích ngược):** bản gốc trả `{ "error": "..." }`. Bản sau giữ nguyên trường đó và thêm `"code"` cho lỗi nghiệp vụ, ví dụ `ALREADY_IN_WAITING_LIST`, `WAITING_LIST_NOT_ACTIVE`.

---

## 6. So sánh mã nguồn và database

### Database

| Thành phần | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Số bảng | 6 (`users`, `patients`, `specializations`, `doctors`, `slots`, `appointments`) | 7 (thêm `waiting_list`) |
| Bảng `waiting_list` | — | `patient_id`, `specialization_id`, `doctor_id`, `any_doctor`, `priority`, `status`, `reserved_slot_id`, `notified_at`, `expires_at`, `created_by`, `created_at`, `updated_at` |
| Index mới | — | `uq_patient_active_waiting` (unique), `idx_waiting_list_matching`, `idx_waiting_list_timeout` |
| `slots.status` | `available`, `booked` | Không đổi (`reserved` và `unavailable` để cho CT-05) |

### File thay đổi

| File | Loại | Thay đổi |
| --- | --- | --- |
| `src/routes/waitingList.routes.js` | Mới | 4 endpoint danh sách chờ |
| `src/services/waitingListService.js` | Mới | Đăng ký, đăng ký hộ, xem, hủy, xem cho nhân viên |
| `src/repositories/waitingListRepository.js` | Mới | Truy vấn bảng `waiting_list` |
| `src/repositories/patientRepository.js` | Mới | `findById` (kiểm tra bệnh nhân khi nhân viên đăng ký hộ) |
| `tests/waitlist.test.js` | Mới | 26 test |
| `src/db/migrate.js` | Sửa | Tạo bảng `waiting_list`, 3 index, cột `created_by` |
| `src/db/seed.js` | Sửa | Xóa cả `waiting_list` khi reset |
| `src/repositories/doctorRepository.js` | Sửa | `findSpecializationById`, `findDoctorById` |
| `src/repositories/slotRepository.js` | Sửa | `releaseReserved` (nhả slot khi hủy lượt `notified`) |
| `src/errors.js` | Sửa | `httpError` nhận thêm mã lỗi (không bắt buộc) |
| `server.js` | Sửa | Gắn route mới; thêm `code` vào JSON lỗi |
| `package.json` | Sửa | Script `test` chạy tuần tự; **không thêm thư viện** |
| `doc/*.md` | Sửa | Cập nhật API, data model, backend flow |
| `public/js/views/waitingList.js` | Mới | Giao diện danh sách chờ cho bệnh nhân: form đăng ký, ô kết quả, lượt chờ của tôi, hủy |
| `public/index.html`, `public/js/main.js`, `public/js/views/patient.js`, `public/styles.css` | Sửa | Thêm mục "Danh sách chờ" vào menu và trang bệnh nhân, ô số liệu "Lượt chờ", nút "Chờ" trên thẻ bác sĩ |
| `tests/api.test.js` | **Không đổi** | — |

---

## 7. Kết quả chạy thực tế (09/12/2026)

Hai bản chạy song song bằng Docker và nhận cùng một loạt request.

| Kịch bản | Bản gốc (:4301) | Sau thay đổi (:4300) |
| --- | --- | --- |
| Trang chủ | `200` | `200` |
| API cũ `GET /api/specializations` | `200` | `200` |
| AC-01.1 Bệnh nhân đăng ký chờ Tim mạch | `404 Không tìm thấy API` | `201` + "Đã đăng ký danh sách chờ thành công" |
| AC-01.3 Đăng ký trùng | `404` | `409 ALREADY_IN_WAITING_LIST` |
| AC-01.2 Chỉ định bác sĩ id 2 (Da liễu) | `404` | `201`, `anyDoctor: false` |
| `anyDoctor: false` nhưng thiếu `doctorId` | `404` | `400` "Vui lòng chọn bác sĩ khi chỉ khám đúng bác sĩ này" |
| Bác sĩ không thuộc chuyên khoa | `404` | `400` "Bác sĩ không thuộc chuyên khoa đã chọn" |
| Bệnh nhân gửi `priority: urgent` | `404` | `201`, bị ép về `normal` |
| AC-01.4 Nhân viên đăng ký hộ, `urgent` | `404` | `201`, `priority: urgent`, `createdBy: 2` |
| Nhân viên đăng ký nhưng thiếu `patientId` | `404` | `400` "Thiếu patientId" |
| Thiếu `specializationId` / chuyên khoa 999 | `404` | `400` / `404` "Không tìm thấy chuyên khoa" |
| CT-03 Bệnh nhân xem lượt chờ của mình | `404` | `200`, danh sách lượt chờ |
| CT-10 Nhân viên xem danh sách chờ | `404` | `200`; bệnh nhân gọi → `403` |
| AC-01.5 Hủy lượt chờ | `404` | `200`, `cancelled`; hủy lại → `409 WAITING_LIST_NOT_ACTIVE` |

### Kiểm thử tự động

Chạy trên một PostgreSQL tạm, riêng biệt, nên không ảnh hưởng dữ liệu demo.

| | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| `npm test` | 14 test, pass 14, fail 0 | 40 test (14 cũ + 26 mới), pass 40, fail 0 |
| `npm run lint` | — | Không có lỗi |

---

## 8. Lưu ý cho nhóm

1. **`coding-log.md` và `unit-test-report.md` mới mô tả CT-01 (13 test).** Mã nguồn hiện tại đã có thêm CT-02, CT-03, CT-04 và CT-10 (26 test), nên các tài liệu đó cần cập nhật cho khớp.
2. **Giao diện mới làm phía bệnh nhân:** AC-01.1, AC-01.2, AC-01.3, AC-01.5 đã test được bằng giao diện. AC-01.4 (nhân viên đăng ký hộ) vẫn chỉ qua API. Phần giao diện này vượt phạm vi CT-01 (thuộc CT-11), được thêm để test dễ hơn, nên cần ghi lại trong `coding-log.md`.
3. **Đánh số US lệch** giữa `UserStories.md` và `AcceptanceCriteria.md` / `spec.md`. Bảng ở mục 2 đã ánh xạ theo nội dung.
4. **Các giả định còn chờ xác nhận** (A1–A6 trong `coding-log.md`), ví dụ `patient_id` tham chiếu `patients(id)` hay `users(id)`.
