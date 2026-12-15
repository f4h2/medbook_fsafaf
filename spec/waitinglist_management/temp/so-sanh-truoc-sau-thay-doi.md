# So sánh MedBook trước và sau khi thêm Danh sách chờ

> Chức năng: *Dynamic Appointment Rescheduling & Waiting List Management* — phần **Danh sách chờ**.
> Cập nhật: 15/12/2026 (bản trước: 09/12/2026, lúc mới có đăng ký, xem và hủy lượt chờ).

| | Bản gốc (chưa thay đổi) | Bản sau thay đổi |
| --- | --- | --- |
| Nguồn | `NgDucLoc/medbook-speckit-hocvien` commit `5aec64c` (thư mục `medbook/`) | Repo này (mã nguồn ở thư mục gốc) |
| Thư mục chạy | `medbook-goc/` (bản clone riêng, không nằm trong repo này) | Thư mục gốc repo |
| Giao diện + API | http://localhost:4301 | http://localhost:4300 |
| PostgreSQL | cổng `55434` | cổng `55432` |
| Lệnh chạy | `docker compose -p medbook-goc up -d` | `docker compose up -d` |

Tài khoản demo giống nhau ở cả hai bản: bệnh nhân `an@medbook.local`, nhân viên `mai.staff@medbook.local`, mật khẩu `demo123`.

---

## 1. Tóm tắt

- **Bản gốc** chỉ có đặt lịch, hủy lịch và quản lý slot. **Chưa có danh sách chờ**: mọi API `/api/waiting-list` đều trả `404 Không tìm thấy API`.
- **Bản sau thay đổi** có đủ luồng danh sách chờ (CT-01 → CT-11): đăng ký, nhân viên đăng ký hộ, xem, hủy, tự động ghép khi có slot trống, giữ chỗ 15 phút, chấp nhận/từ chối, thu hồi khi quá hạn, hoàn trả lượt khi bác sĩ bận.
- **Giao diện bệnh nhân** có form đăng ký, "Lượt chờ của tôi", banner đề xuất kèm đếm ngược và nút nhận/từ chối. **Giao diện nhân viên** có khung "Danh sách chờ" (xem theo thứ tự xét, nhận hộ, hủy hộ) và nút "Hủy slot (bác sĩ bận)".
- **Còn thiếu:** API đổi mức ưu tiên sau khi tạo lượt chờ, phân trang danh sách chờ.
- **14/14 AC đã hiện thực.** `npm test` ngày 15/12/2026: 86 test, 86 pass, trong đó 14 test gốc không bị sửa.

---

## 2. So sánh theo User Story

Mã US theo `UserStories.md` và `PrioritizedBacklog.md` trong thư mục này.

Ký hiệu: ✅ có · ⚠️ một phần · ❌ chưa có

| US | Vai trò | Nội dung | Bản gốc | Sau thay đổi | Coding task |
| --- | --- | --- | --- | --- | --- |
| US-01 | Bệnh nhân | Đăng ký vào danh sách chờ | ❌ | ✅ Giao diện + `POST /api/waiting-list` | CT-01 |
| US-02 | Bệnh nhân | Chờ bất kỳ bác sĩ nào hoặc chỉ đúng một bác sĩ | ❌ | ✅ `anyDoctor` / `doctorId` | CT-01 |
| US-03 | Bệnh nhân | Nhận đề xuất kèm đếm ngược 15 phút, chấp nhận hoặc từ chối | ❌ | ✅ Banner + `/accept`, `/decline` | CT-03, CT-07, CT-11 |
| US-04 | Bệnh nhân | Hủy lượt chờ của mình | ❌ | ✅ Giao diện + `DELETE /api/waiting-list/:id` | CT-04 |
| US-05 | Bác sĩ | Slot trống được tự động lấp từ danh sách chờ | ❌ | ✅ `src/domain/slotMatching.js` | CT-05, CT-06 |
| US-06 | Bác sĩ | Hủy slot đột xuất nhưng bệnh nhân không mất lượt | ❌ | ✅ Lượt chờ về `waiting` với ưu tiên `urgent` | CT-09 |
| US-07 | Nhân viên | Đăng ký hộ và đánh dấu `urgent` | ❌ | ✅ Form "Đăng ký hộ" + `POST /api/waiting-list` | CT-02, T038 |
| US-08 | Nhân viên | Xem danh sách chờ theo chuyên khoa, hủy hộ, chấp nhận hộ | ❌ | ✅ Giao diện + `GET /api/waiting-list` | CT-10, CT-04, T036 |
| US-09 | Quản trị | Tự động thu hồi đề xuất quá 15 phút | ❌ | ✅ `src/workers/timeoutSweeper.js`, quét mỗi 60 giây | CT-08 |
| US-10 | Quản trị | Bỏ qua người trùng lịch | ❌ | ✅ | CT-06 |
| US-11 | Quản trị | Không có hai người cùng đặt một slot | ⚠️ chỉ ở luồng đặt lịch | ✅ Khóa dòng + `uq_waiting_reserved_slot` | CT-05 → CT-07 |
| US-12 | Bệnh nhân | Thông báo đẩy khi đã đóng tab | ❌ | ⚠️ Chỉ có thông báo trình duyệt khi tab còn mở | — |
| US-13, US-14 | — | SMS/OTP; đặt cọc giữ chỗ | ❌ | ❌ ngoài phạm vi MVP | — |

---

## 3. So sánh theo Acceptance Criteria

Nguồn: `AcceptanceCriteria.md`. Cột "Test tự động" là số thứ tự test trong `npm test` (xem `test-cases-tu-acceptance-criteria.md`). Bản gốc chưa có AC nào, trừ AC-02.4 thỏa sẵn vì chưa có ghép nối.

| AC | Loại | Yêu cầu tóm tắt | Sau thay đổi | Kết quả quan sát được | Test tự động |
| --- | --- | --- | --- | --- | --- |
| **AC-01.1** | Happy path | Đăng ký chờ với `any_doctor = true` → `waiting`, `normal`, thông báo thành công | ✅ | `201`, "Đã đăng ký danh sách chờ thành công" khi chuyên khoa đã hết slot. Còn slot trống trong ngày muốn khám thì `409 SLOTS_AVAILABLE` (BR-WL-12) | #56, #57, #74, #23 |
| **AC-01.2** | Alternative | Chỉ khám đúng một bác sĩ → lưu `doctor_id`, `any_doctor = false` | ✅ | `201`; thiếu `doctorId` hoặc bác sĩ khác chuyên khoa → `400`; chỉ ghép với slot của bác sĩ đó | #58 → #60, #19, #24 |
| **AC-01.3** | Exception | Đăng ký trùng chuyên khoa → `ALREADY_IN_WAITING_LIST` | ✅ | `409`, đúng cả khi gửi 5 yêu cầu cùng lúc | #61 → #65 |
| **AC-01.4** | Staff | Nhân viên đăng ký hộ với `urgent`, lưu mã nhân viên | ✅ | `201`, `priority: urgent`, `createdBy: 2` | #75 → #78 |
| **AC-01.5** | Hủy | Hủy → `cancelled`, không còn được xét | ✅ | `200`, "Đã hủy lượt chờ thành công"; hủy lần 2 → `409 WAITING_LIST_NOT_ACTIVE` | #81 → #85, #39 |
| **AC-01.6** | Exception (week4) | Còn slot trống phù hợp trong ngày muốn khám → từ chối đăng ký chờ | ✅ | `409 SLOTS_AVAILABLE`; slot ngày khác, của bác sĩ khác (khi chỉ định bác sĩ) hoặc đã bị chặn không cản | #23, #54, #68, #69 |
| **AC-01.7** | Security (week4) | Bệnh nhân tự gửi `urgent` → từ chối | ✅ | `403 URGENT_NOT_ALLOWED`, không tạo lượt chờ; `normal`/bỏ trống vẫn `201`; giá trị lạ `400` | #66, #67 |
| **AC-02.1** | Happy path | `urgent` trước `normal`, slot `reserved`, hạn 15 phút | ✅ | Mở lại slot → slot `reserved`, lượt `urgent` thành `notified` | #15 |
| **AC-02.2** | FIFO | Cùng mức thì đến trước được trước | ✅ | | #16 |
| **AC-02.3** | Conflict | Bỏ qua người trùng lịch (`SCHEDULE_CONFLICT`) | ✅ | | #17 |
| **AC-02.4** | Exception | Không ai chờ → slot vẫn `available` | ✅ | | #18 |
| **AC-03.1** | Happy path | Chấp nhận → tạo lịch, slot `booked`, lượt `accepted` | ✅ | `200`, "Đặt lịch thành công từ đề xuất danh sách chờ". Nhân viên nhận hộ được | #32, #33, #48 → #51 |
| **AC-03.2** | Alternative | Từ chối → `declined`, chuyển người kế tiếp | ✅ | `200`; người kế tiếp thành `notified` ngay | #37, #38 |
| **AC-03.3** | Timeout | Quá 15 phút → `expired`, chuyển người kế tiếp | ✅ | | #40, #41 |
| **AC-03.4** | Exception | Nhân viên hủy slot `reserved` (bác sĩ bận) → `unavailable`, lượt về `waiting` ưu tiên cao | ✅ | | #42, #43 |
| **AC-03.5** | Conflict | Chấp nhận trễ → `409` | ✅ | `409 OFFER_NOT_AVAILABLE`, "Đề xuất đã hết hạn hoặc không còn khả dụng" | #34, #35 |

---

## 4. So sánh theo Business Rule

| BR | Nội dung | Bản gốc | Sau thay đổi |
| --- | --- | --- | --- |
| BR-WL-01 | Mỗi bệnh nhân tối đa 1 lượt chờ hoạt động cho mỗi chuyên khoa | ❌ | ✅ index `uq_patient_active_waiting` |
| BR-WL-02 | Mặc định bất kỳ bác sĩ nào; có thể chỉ định đích danh | ❌ | ✅ |
| BR-WL-03 | Thứ tự xét: `urgent` → FIFO → khớp bác sĩ | ❌ | ✅ `findMatchCandidate`. Tầng 3 hầu như không có tác dụng vì `created_at` rất hiếm khi trùng |
| BR-WL-04 | Bỏ qua người trùng lịch | ❌ | ✅ Xét cả lịch hẹn và đề xuất khác đang mở |
| BR-WL-05 | Tạm giữ slot 15 phút | ❌ | ✅ |
| BR-WL-06 | Từ chối / quá hạn → chuyển người kế tiếp | ❌ | ✅ |
| BR-WL-07 | Hủy lượt chờ; đang `notified` thì nhả slot | ❌ | ✅ |
| BR-WL-08 | Slot `reserved` bị hủy → hoàn trả lượt chờ | ❌ | ✅ |
| BR-WL-09 | Chỉ ghép slot còn cách giờ khám ít nhất 30 phút | ❌ | ✅ |
| BR-WL-10 | Nhân viên chấp nhận hộ, lưu `accepted_by` | ❌ | ✅ |
| BR-WL-11 | Ngày muốn khám bắt buộc, chỉ ghép slot đúng ngày | ❌ | ✅ |

---

## 5. So sánh API

| Method | Endpoint | Vai trò | Bản gốc | Sau thay đổi |
| --- | --- | --- | --- | --- |
| — | 16 endpoint cũ (đăng nhập, bác sĩ, slot, lịch hẹn) | — | ✅ | ✅ giữ đường dẫn và định dạng; hành vi bổ sung ở bảng dưới |
| POST | `/api/waiting-list` | bệnh nhân, nhân viên | ❌ 404 | ✅ **Mới** |
| GET | `/api/waiting-list/my` | bệnh nhân | ❌ 404 | ✅ **Mới** |
| GET | `/api/waiting-list?specializationId=&status=` | nhân viên | ❌ 404 | ✅ **Mới** (bệnh nhân gọi → `403 Không đủ quyền`) |
| DELETE | `/api/waiting-list/:id` | bệnh nhân, nhân viên | ❌ 404 | ✅ **Mới** |
| POST | `/api/waiting-list/:id/accept` | bệnh nhân, nhân viên | ❌ 404 | ✅ **Mới** |
| POST | `/api/waiting-list/:id/decline` | bệnh nhân | ❌ 404 | ✅ **Mới** |

Chi tiết request, response và mã lỗi: `api-specification.md`.

| Endpoint cũ | Hành vi bổ sung |
| --- | --- |
| `POST /api/appointments/:id/cancel` | Slot vừa trống được ghép ngay cho người chờ phù hợp |
| `POST /api/slots` | Ghép ngay như trên; chặn slot chồng giờ của cùng bác sĩ (`409 SLOT_OVERLAP`) |
| `PUT /api/slots/:id` | Nhận thêm trạng thái `unavailable`; mở lại slot thì ghép ngay; chặn slot `reserved` thì hoàn trả lượt chờ |

**Định dạng lỗi (tương thích ngược):** bản gốc trả `{ "error": "..." }`. Bản sau giữ nguyên trường đó và thêm `"code"` cho lỗi nghiệp vụ, ví dụ `ALREADY_IN_WAITING_LIST`, `WAITING_LIST_NOT_ACTIVE`, `OFFER_NOT_AVAILABLE`, `SLOT_OVERLAP`.

---

## 6. So sánh mã nguồn và database

### Database

| Thành phần | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| Số bảng | 6 (`users`, `patients`, `specializations`, `doctors`, `slots`, `appointments`) | 7 (thêm `waiting_list`) |
| Bảng `waiting_list` | — | `patient_id`, `specialization_id`, `doctor_id`, `any_doctor`, `priority`, `status`, `reserved_slot_id`, `notified_at`, `expires_at`, `desired_date`, `created_by`, `accepted_by`, `created_at`, `updated_at` |
| Index mới | — | `uq_patient_active_waiting`, `uq_waiting_reserved_slot` (unique), `idx_waiting_list_matching`, `idx_waiting_list_timeout` |
| `slots.status` | `available`, `booked` | Thêm `reserved` (tạm giữ) và `unavailable` (bác sĩ bận) |

### File thay đổi

| File | Loại | Thay đổi |
| --- | --- | --- |
| `src/routes/waitingList.routes.js` | Mới | 6 endpoint danh sách chờ |
| `src/services/waitingListService.js` | Mới | Đăng ký, đăng ký hộ, xem, hủy, chấp nhận, từ chối, đóng đề xuất quá hạn |
| `src/domain/slotMatching.js` | Mới | Ghép slot với người chờ, dùng chung cho các service |
| `src/workers/timeoutSweeper.js` | Mới | Quét đề xuất quá hạn mỗi 60 giây và lúc khởi động |
| `src/repositories/waitingListRepository.js` | Mới | Truy vấn bảng `waiting_list`, chọn ứng viên |
| `src/repositories/patientRepository.js` | Mới | `findById` (kiểm tra bệnh nhân khi nhân viên đăng ký hộ) |
| `src/config.js` | Mới | `CLINIC_TIMEZONE` (mặc định `Asia/Ho_Chi_Minh`) |
| `tests/waitlist.test.js`, `tests/matching.test.js` | Mới | 31 test và 41 test |
| `src/services/appointmentService.js` | Sửa | Hủy lịch thì ghép slot cho người chờ |
| `src/services/slotService.js` | Sửa | Ghép slot khi tạo/mở lại; hoàn trả lượt chờ; chặn slot chồng giờ |
| `src/repositories/slotRepository.js`, `doctorRepository.js` | Sửa | Khóa, nhả và tìm slot; kiểm tra chuyên khoa, bác sĩ |
| `src/db/migrate.js`, `src/db/seed.js` | Sửa | Bảng `waiting_list`, index, trạng thái slot mới; seed không ghi đè slot `reserved`/`unavailable` |
| `src/errors.js`, `server.js` | Sửa | Thêm `code` vào JSON lỗi; gắn route mới; chạy tiến trình quét |
| `public/js/views/waitingList.js` | Mới | Form đăng ký, lượt chờ của tôi, banner đề xuất |
| `public/index.html`, `public/styles.css`, `public/js/main.js`, `public/js/views/patient.js`, `staff.js` | Sửa | Mục "Danh sách chờ" cho bệnh nhân và nhân viên, tự làm mới mỗi 15 giây |
| `package.json` | Sửa | Script `test` chạy tuần tự; **không thêm thư viện** |
| `doc/*.md` | Sửa | Cập nhật API, data model, backend flow |
| `tests/api.test.js` | **Không đổi** | — |

---

## 7. Kết quả chạy thực tế

Cột "Bản gốc" chạy ngày 09/12/2026. Cột "Sau thay đổi" chạy ngày 15/12/2026 trên database tạm vừa nạp dữ liệu mẫu.

| Kịch bản | Bản gốc | Sau thay đổi |
| --- | --- | --- |
| AC-01.6 Bệnh nhân đăng ký chờ Tim mạch khi còn slot (dữ liệu mẫu còn slot ngày mai) | `404 Không tìm thấy API` | `409 SLOTS_AVAILABLE` |
| AC-01.1 Cùng yêu cầu sau khi chặn hết slot Tim mạch | `404` | `201`, `status: waiting` |
| AC-01.1 khi đã chặn hết slot Tim mạch | `404` | `201`, `status: waiting` |
| AC-01.3 Đăng ký trùng | `404` | `409 ALREADY_IN_WAITING_LIST` |
| AC-01.2 Chỉ định bác sĩ id 2 (Da liễu) | `404` | `201`, `anyDoctor: false` |
| T039 Thiếu `desiredDate` hoặc ngày ở quá khứ | `404` | `400` "Thiếu desiredDate" / "Ngày muốn khám không được ở quá khứ" |
| `anyDoctor: false` nhưng thiếu `doctorId` | `404` | `400` "Vui lòng chọn bác sĩ khi chỉ khám đúng bác sĩ này" |
| Bác sĩ không thuộc chuyên khoa | `404` | `400` "Bác sĩ không thuộc chuyên khoa đã chọn" |
| Bệnh nhân gửi `priority: urgent` | `404` | `403 URGENT_NOT_ALLOWED` |
| AC-01.4 Nhân viên đăng ký hộ, `urgent` | `404` | `201`, `priority: urgent`, `createdBy: 2` |
| Nhân viên đăng ký nhưng thiếu `patientId` | `404` | `400` "Thiếu patientId" |
| CT-10 Nhân viên xem danh sách chờ | `404` | `200`, `urgent` đứng trước; bệnh nhân gọi → `403` |
| AC-01.5 Hủy lượt chờ | `404` | `200`, `cancelled`; hủy lại → `409 WAITING_LIST_NOT_ACTIVE` |
| AC-02.1 Nhân viên mở lại slot khi có 2 người chờ | — | Slot thành `reserved`, người `urgent` thành `notified` |
| Mở lại slot đang `reserved` | — | `409` "Khung giờ đang được tạm giữ cho bệnh nhân trong danh sách chờ" |
| Chấp nhận đề xuất của người khác | `404` | `404` "Không tìm thấy lượt chờ" |
| AC-03.2 Từ chối | `404` | `200`, `declined`; người kế tiếp thành `notified` |
| AC-03.1 Chấp nhận | `404` | `200`, lịch hẹn `booked`, lượt chờ `accepted` |
| AC-03.5 Chấp nhận lần nữa | `404` | `409 OFFER_NOT_AVAILABLE` |
| BR-WL-10 Nhân viên bấm "Nhận hộ" trên giao diện | — | Lượt chờ `accepted`, `acceptedBy: 2`, lịch hẹn thuộc về bệnh nhân |

Script `test-so-sanh.sh`: 21/21 kịch bản đạt ở bản sau thay đổi (15/12/2026).

### Kiểm thử tự động

Chạy trên một PostgreSQL tạm, riêng biệt, nên không ảnh hưởng dữ liệu demo.

| | Bản gốc (09/12/2026) | Sau thay đổi (15/12/2026) |
| --- | --- | --- |
| `npm test` | 14 test, pass 14, fail 0 | 86 test (14 cũ + 72 mới), pass 86, fail 0 |
| `npm run lint` | — | Không có lỗi |

---

## 8. Quyết định đã chốt và phần còn lại

Nhóm chốt ngày 15/12/2026 (chi tiết: `RequirementClarificationLog.md` Q8 – Q17):

| Điểm | Quyết định | Code |
| --- | --- | --- |
| Khoảng đệm cận giờ | 30 phút (BR-WL-09) | Đã sửa |
| Chế tài khi từ chối nhiều lần | Không áp dụng trong MVP | Không đổi |
| Nhân viên chấp nhận hộ | Được, lưu `accepted_by` (BR-WL-10) | Đã sửa |
| Bác sĩ gửi kèm khi `anyDoctor = true` | Bỏ qua | Không đổi |
| Ngày muốn khám | Bắt buộc, chỉ ghép slot đúng ngày (BR-WL-11) | Đã sửa |
| Đăng ký chờ khi còn slot trống | Từ chối `409 SLOTS_AVAILABLE` (BR-WL-12, Q16), thay quyết định "đề xuất ngay" ngày 09/12/2026 | Đã sửa |
| Bệnh nhân tự gửi `urgent` | Từ chối `403 URGENT_NOT_ALLOWED` (BR-WL-13, Q17), thay cách "ép về `normal`" | Đã sửa |
| Câu chữ lỗi đầu vào | Duyệt các câu đang dùng | Không đổi |

Cũng đã chốt: `patient_id` giữ `patients(id)` (Q13) và định dạng lỗi giữ `{ error, code? }` (Q14), hai chỗ code khác bản thiết kế gốc. Không còn điểm nào chờ xác nhận.

Chưa hiện thực:

1. API đổi mức ưu tiên sau khi đã tạo lượt chờ.
2. Phân trang cho `GET /api/waiting-list`.
