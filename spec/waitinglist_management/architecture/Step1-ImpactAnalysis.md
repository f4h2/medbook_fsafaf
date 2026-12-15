# Step 1: Impact Analysis (Phân Tích Tác Động Hệ Thống)
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Tính năng**: Dynamic Appointment Rescheduling & Waiting List Management  
**Vai trò**: Software Architect  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

> **Cập nhật 15/12/2026:** tên file, API, khóa ngoại, định dạng lỗi và mã BR/AC đã sửa theo mã nguồn, `BusinessRules.md` và `AcceptanceCriteria.md`. Khoảng đệm 30 phút trước giờ khám và quyền chấp nhận hộ của nhân viên đã được nhóm chốt và hiện thực cùng ngày.

---

## 1. Task-Specific Context

Để thực hiện phân tích tác động chính xác, khoanh vùng phạm vi thay đổi mà không gây phân tán thông tin hay phá vỡ kiến trúc sẵn có, nhóm Architect trích xuất toàn bộ ngữ cảnh chuyên biệt liên quan trực tiếp đến tính năng:

### 1.1. User Stories & Acceptance Criteria liên quan
- **US-01 (Đăng ký danh sách chờ):** Bệnh nhân đăng ký khi hết slot (`AC-01.1` Happy Path, `AC-01.3` Đã có lượt active).
- **US-02 (Tùy chọn bác sĩ linh hoạt):** Chọn đích danh bác sĩ hoặc bất kỳ bác sĩ cùng chuyên khoa (`any_doctor = true/false`, `AC-01.2`).
- **US-03 (Nhận đề xuất & Phản hồi trong 15 phút):** Banner web đếm ngược, Chấp nhận tạo lịch hẹn, Từ chối chuyển tiếp (`AC-03.1` Chấp nhận slot, `AC-03.2` Từ chối, `AC-03.3` Hết hạn 15 phút, `AC-03.5` Chấp nhận trễ).
- **US-04 (Bệnh nhân chủ động hủy lượt):** Rút khỏi danh sách chờ khi không còn nhu cầu khám.
- **US-05 (Tự động kích hoạt ghép nối khi có slot trống):** Slot trống do hủy lịch hẹn (`appointment.cancel`) hoặc mở slot mới.
- **US-06 (Hoàn trả lượt chờ khi slot bị hủy vì bác sĩ bận):** Bảo lưu quyền ưu tiên của bệnh nhân khi slot bị nhân viên chặn.
- **US-07 (Nhân viên thêm ca khẩn cấp):** Phân loại triage y tế (`priority = 'urgent'`).
- **US-08 (Nhân viên xem và hủy lượt chờ hộ):** Hỗ trợ bệnh nhân qua tổng đài/quầy tiếp đón.
- **US-09 (Tiến trình tự động quét quá hạn 15 phút):** Thu hồi slot `reserved` và chuyển tiếp cho người tiếp theo khi timeout.
- **US-10 (Tự động bỏ qua xung đột lịch khám cá nhân):** Phát hiện trùng khung giờ khám ở chuyên khoa khác (`SCHEDULE_CONFLICT`).
- **US-11 (Khóa an toàn chống Double Booking):** Kiểm soát tranh chấp dữ liệu đồng thời.

### 1.2. Business Rules liên quan
- **`BR-WL-01` (Giới hạn chờ):** Tối đa 1 lượt chờ hoạt động (`waiting` hoặc `notified`) cho mỗi bệnh nhân trên một chuyên khoa.
- **`BR-WL-02` (Khớp bác sĩ linh hoạt):** Mặc định chấp nhận bất kỳ bác sĩ cùng chuyên khoa (`any_doctor = true`), trừ khi bệnh nhân chỉ định rõ.
- **`BR-WL-03` (Thuật toán ưu tiên 3 tầng):** Mức khẩn cấp (`priority = 'urgent'`) $\rightarrow$ Thời gian chờ (FIFO: `created_at ASC`) $\rightarrow$ Khớp bác sĩ chỉ định.
- **`BR-WL-04` (Chặn xung đột lịch cá nhân):** Bỏ qua ứng viên nếu khung giờ trùng với lịch hẹn `booked`/`confirmed` đã có của họ (`SCHEDULE_CONFLICT`).
- **`BR-WL-05` (Tạm giữ slot khi đề xuất):** Slot chuyển sang `reserved` đúng 15 phút tính từ `notified_at`, không ai khác đặt được. Khi chấp nhận, slot chuyển thành `booked`, tạo bản ghi trong `appointments`, lượt chờ chuyển sang `accepted`.
- **`BR-WL-06` (Xử lý từ chối / hết hạn):** Đóng lượt chờ hiện tại (`declined` hoặc `expired`), giải phóng slot cho người kế tiếp.
- **`BR-WL-07` (Phân quyền hủy lượt chờ):** Bệnh nhân chỉ hủy lượt của mình, nhân viên hủy được lượt của bất kỳ ai; nếu đang `notified` thì nhả slot `reserved` ngay.
- **`BR-WL-08` (Bảo lưu ưu tiên khi slot bị hủy vì bác sĩ bận):** Slot chuyển sang `unavailable`, lượt chờ của bệnh nhân được hoàn trả về `waiting` với cờ ưu tiên.

### 1.3. Existing Modules & Services liên quan
- `src/services/appointmentService.js`: Xử lý nghiệp vụ đặt lịch và hủy lịch khám (`cancelAppointment`).
- `src/repositories/appointmentRepository.js`: Thao tác trực tiếp với bảng `appointments`.
- `src/services/slotService.js`: Quản lý danh sách khung giờ khám của bác sĩ.
- `src/repositories/slotRepository.js`: Thao tác dữ liệu bảng `slots` (truy vấn status, lock slot).
- `src/repositories/doctorRepository.js`: Cung cấp thông tin bác sĩ và chuyên khoa (hỗ trợ kiểm tra chuyên khoa hợp lệ).
- `src/middleware/demoAuth.js`, `src/middleware/requireRole.js`: Xác thực người dùng qua header `X-Demo-User-Id` và phân quyền theo role (`patient`, `staff`).
- `src/errors.js` (`httpError`) và error middleware trong `server.js`: Trả lỗi dạng `{ error: "<thông điệp>", code? }`.

### 1.4. Existing APIs & Database Entities liên quan
- **Existing APIs:**
  - `POST /api/appointments/:id/cancel`: Hủy lịch khám hiện tại $\rightarrow$ **Điểm tích hợp kích hoạt luồng ghép nối waiting list**.
  - `GET /api/slots/available`, `GET /api/doctors/:id/slots`: Danh sách slot công khai, chỉ trả slot `available` nên không lộ slot `reserved`.
  - `GET /api/slots` (staff): Danh sách slot để quản lý, gồm mọi trạng thái.
  - `POST /api/slots` (staff): Tạo slot khám mới.
  - `PUT /api/slots/:id` (staff): Cập nhật trạng thái slot (ví dụ bác sĩ bận đột xuất chuyển thành `unavailable`).
- **Existing Entities (Database Tables):**
  - Bảng `slots`: Chứa `id`, `doctor_id`, `date`, `start_time`, `end_time`, `status`.
  - Bảng `appointments`: Chứa `id`, `slot_id`, `patient_id`, `status`, `created_at`.
  - Bảng `patients`, `doctors`, `specializations`, `users`.

### 1.5. Technical, Security & Privacy Constraints liên quan
- **Hiến pháp MedBook (ADR-001 đến ADR-006):**
  - *Nguyên tắc I (Tech Stack):* Node.js, Express, PostgreSQL.
  - *Nguyên tắc II (Zero Runtime Dependency):* Cấm thêm Redis, RabbitMQ, BullMQ, Cron ngoài, Twilio/SendGrid. Chỉ sử dụng PostgreSQL và native Node.js.
  - *Nguyên tắc III (Data Access):* Bắt buộc dùng raw parameterized SQL (`$1, $2`). Tuyệt đối cấm ORM (Prisma/TypeORM).
  - *Nguyên tắc IV (ADR-004 Concurrency):* Mọi thao tác tranh chấp slot phải bọc trong Transaction có `SELECT ... FOR UPDATE` ở mức row-level lock.
  - *Nguyên tắc V (Localization):* 100% thông báo lỗi nghiệp vụ trả về bằng tiếng Việt có dấu.
  - *Nguyên tắc VI (Layering):* Route $\rightarrow$ Service $\rightarrow$ Repository. Service không gọi chéo Service khác, logic ghép nối dùng chung đặt ở `src/domain/slotMatching.js`; tầng Database là Single Source of Truth.
- **Bảo mật & Quyền riêng tư (IDOR & RBAC):**
  - Bệnh nhân chỉ được xem và thao tác trên lượt chờ của chính mình (`patient_id = req.user.patientId`).
  - Chỉ nhân viên y tế (`role: 'staff'`) mới có quyền gán `priority = 'urgent'` hoặc hủy lượt, chấp nhận đề xuất thay bệnh nhân (`BR-WL-07`, `BR-WL-10`).

### 1.6. Open Questions & Assumptions cần lưu ý
- *Giới hạn thời gian slot tương lai:* Chỉ xét các slot có `(date + start_time) >= NOW() + interval '30 minutes'` (`BR-WL-09`) để đảm bảo bệnh nhân kịp di chuyển đến phòng khám.
- *Xác định mốc thời gian timeout:* Đồng hồ tính thời hạn 15 phút căn cứ theo `CURRENT_TIMESTAMP` của PostgreSQL, không phụ thuộc client.
- *Chế tài hủy/từ chối nhiều lần:* Chưa áp dụng cơ chế khóa tài khoản trong MVP; chỉ đóng lượt chờ hiện tại khi từ chối/hết hạn.

---

## 2. Impact Analysis (Phân Tích Tác Động Hệ Thống)

### 2.1. Phân loại tác động lên các thành phần kiến trúc

#### A. Thành phần hiện có có thể Tái sử dụng (Reuse)
- `src/middleware/demoAuth.js`, `src/middleware/requireRole.js`: Tái sử dụng toàn bộ cơ chế xác thực demo user và phân quyền RBAC.
- `src/errors.js` và error middleware trong `server.js`: Giữ định dạng `{ error }`, chỉ bổ sung `code` cho lỗi nghiệp vụ có mã.
- `src/repositories/doctorRepository.js`: Bổ sung `findSpecializationById`, `findDoctorById` để kiểm tra `specialization_id` và `doctor_id` tồn tại.
- `src/db/pool.js`: Tái sử dụng connection pool PostgreSQL hiện có.

#### B. Thành phần hiện có cần Mở rộng hoặc Chỉnh sửa (Extend / Modify)
- **Database Schema (`src/db/migrate.js`):**
  - **Bảng `slots`:** Sửa ràng buộc `slots_status_check` để cho phép thêm trạng thái `'reserved'` và `'unavailable'` bên cạnh `'available'`, `'booked'`.
- **`src/services/appointmentService.js`:**
  - Bổ sung logic: Trong hàm `cancelAppointment()`, sau khi cập nhật slot về `available` trong transaction, gọi `matchSlot(client, slotId)` của `src/domain/slotMatching.js` để ghép danh sách chờ.
- **`src/repositories/slotRepository.js`:**
  - Dùng `findForUpdate(client, slotId)` (`SELECT ... FOR UPDATE`) để khóa slot; bổ sung `findForMatching`, `findAvailableForEntry`, `releaseReserved`.
- **`src/services/slotService.js`:**
  - Tạo hoặc mở lại slot thì ghép danh sách chờ; chặn slot đang `reserved` thì hoàn trả lượt chờ (`BR-WL-08`).
- **`src/routes/doctors.routes.js` (chứa các route slot):**
  - Không phải sửa bộ lọc: danh sách công khai vốn chỉ lấy slot `available`.

#### C. Thành phần mới cần bổ sung (New Components)
- **Database Table mới `waiting_list`:**
  - Lưu trữ: `id`, `patient_id`, `specialization_id`, `doctor_id`, `any_doctor`, `priority`, `status`, `reserved_slot_id`, `notified_at`, `expires_at`, `desired_date`, `created_by`, `accepted_by`, `created_at`, `updated_at`.
  - Partial Unique Index: `uq_patient_active_waiting` trên `(patient_id, specialization_id)` cho các trạng thái `waiting`, `notified`; `uq_waiting_reserved_slot` trên `reserved_slot_id` khi `notified` (một slot chỉ đề xuất cho một người).
- **`src/repositories/waitingListRepository.js`:**
  - Thao tác CRUD trên bảng `waiting_list` bằng raw SQL parameterized.
  - Hàm `findMatchCandidate(client, slot)` thực hiện thuật toán ưu tiên 3 tầng kèm `FOR UPDATE SKIP LOCKED`.
- **`src/services/waitingListService.js`:**
  - Chứa nghiệp vụ danh sách chờ: đăng ký, xem, hủy lượt, chấp nhận/từ chối đề xuất, xử lý timeout.
- **`src/domain/slotMatching.js`:**
  - Module ghép nối dùng chung: `matchSlot` (slot tìm người) và `matchEntry` (lượt chờ tìm slot). Chạy trong transaction của nơi gọi nên các service không gọi chéo nhau.
- **`src/routes/waitingList.routes.js`:**
  - Định nghĩa các REST API endpoints cho tính năng.
- **`src/workers/timeoutSweeper.js`:**
  - Worker nền sử dụng `setInterval` chạy mỗi 60 giây và kích hoạt ngay lúc khởi động server (`startup scan`) để quét dọn các lượt `notified` quá hạn 15 phút trực tiếp trong PostgreSQL.

### 2.2. API và Dữ liệu bị ảnh hưởng
- **Dữ liệu bị ảnh hưởng:**
  - Bảng `slots`: Cột `status` nhận thêm giá trị `'reserved'`, `'unavailable'`.
  - Bảng mới `waiting_list`: Tạo quan hệ tham chiếu `patient_id -> patients(id)`, `created_by -> users(id)`, `accepted_by -> users(id)`, `specialization_id -> specializations(id)`, `doctor_id -> doctors(id)`, `reserved_slot_id -> slots(id)`.
- **API bị ảnh hưởng & API mới:**
  - *Bị ảnh hưởng:* `POST /api/appointments/:id/cancel` (chạy thêm trigger ghép slot).
  - *Bị ảnh hưởng:* `POST /api/slots`, `PUT /api/slots/:id` (ghép slot vừa trống, hoàn trả lượt chờ khi chặn slot `reserved`).
  - *API Mới:* `POST /api/waiting-list` (Đăng ký vào danh sách chờ, gồm nhân viên đăng ký hộ).
  - *API Mới:* `GET /api/waiting-list` (Nhân viên xem danh sách chờ).
  - *API Mới:* `GET /api/waiting-list/my` (Xem lượt chờ cá nhân & đề xuất hiện có).
  - *API Mới:* `DELETE /api/waiting-list/:id` (Hủy lượt chờ).
  - *API Mới:* `POST /api/waiting-list/:id/accept` (Chấp nhận đề xuất slot).
  - *API Mới:* `POST /api/waiting-list/:id/decline` (Từ chối đề xuất slot).

### 2.3. Business Flow và Integration Point bị ảnh hưởng
- **Điểm tích hợp 1 (Hủy lịch hẹn $\rightarrow$ Ghép danh sách chờ):** Khi bệnh nhân hủy lịch khám tại `appointmentService.cancelAppointment()`, slot được giải phóng $\rightarrow$ Gọi `matchSlot(client, slotId)` trong cùng transaction. Nếu có ứng viên, slot khóa sang `reserved`, gửi đề xuất.
- **Điểm tích hợp 2 (Bệnh nhân chấp nhận $\rightarrow$ Tạo lịch hẹn chính thức):** Khi bệnh nhân gọi `accept`, `waitingListService` gọi `appointmentRepository.create()` trong cùng một transaction để bảo đảm tính nguyên tử (Atomicity).
- **Điểm tích hợp 3 (Quá hạn 15 phút $\rightarrow$ Thu hồi và Chuyển tiếp):** `timeoutSweeper` phát hiện `expires_at < NOW()`, đóng lượt chờ cũ (`status = 'expired'`), chuyển slot về `available` và ngay lập tức kích hoạt tìm kiếm ứng viên kế tiếp.

### 2.4. Dependency, Constraint & Risk cần lưu ý
- **Rủi ro vỡ CHECK Constraint:** Bảng `slots` cũ có `CHECK (status IN ('available', 'booked'))`. Cần migration an toàn trước khi chạy code mới.
- **Rủi ro Double Booking / Race Condition:** 2 request hủy slot hoặc 2 bệnh nhân phản hồi cùng lúc. Giải pháp: Khóa dòng bắt buộc `SELECT ... FOR UPDATE` (ADR-004).
- **Rủi ro mất dữ liệu Timer khi Restart Server:** Nếu dùng `setTimeout` trong bộ nhớ RAM, khi restart toàn bộ hẹn giờ sẽ biến mất. Giải pháp: Khảo sát mốc `expires_at` trực tiếp trong Database và quét định kỳ qua `timeoutSweeper`.
- **Rủi ro tương thích ngược (Regression):** 14/14 Integration Tests hiện hữu của MedBook phải tiếp tục PASS mà không bị ảnh hưởng logic.

---

## 3. Bảng Phân Tích Tác Động (Impact Analysis Matrix)

| Requirement | Module / Component Impact | Loại thay đổi | API / Data liên quan | Mức độ | Ghi chú kỹ thuật & Khả năng truy vết |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **US-01 / AC-01.1, AC-01.3**<br>*(Đăng ký danh sách chờ)* | `waitingList.routes.js`<br>`waitingListService.js`<br>`waitingListRepository.js` | **New** | • `POST /api/waiting-list`<br>• Bảng mới `waiting_list`<br>• Partial Index `uq_patient_active_waiting` | **Medium** | Kiểm tra quyền sở hữu, validate chuyên khoa và chặn trùng lặp (`BR-WL-01`). |
| **US-02 / AC-01.2**<br>*(Tùy chọn bác sĩ chỉ định vs any_doctor)* | `waitingListService.js`<br>`waitingListRepository.js` | **New** | • Trường `any_doctor` (boolean)<br>• Trường `doctor_id` (nullable) | **Low** | Mặc định `any_doctor = true`. Nếu chọn bác sĩ cụ thể thì `any_doctor = false`. |
| **US-03 / AC-03.1, AC-03.2, AC-03.5**<br>*(Phản hồi đề xuất & Đếm ngược 15 phút)* | `waitingList.routes.js`<br>`waitingListService.js`<br>`slotRepository.js` | **New / Extend** | • `GET /api/waiting-list/my`<br>• `POST /api/waiting-list/:id/accept`<br>• `POST /api/waiting-list/:id/decline`<br>• Cột `expires_at`, `reserved_slot_id` | **High** | Chấp nhận: chuyển slot sang `booked`, tạo appointment.<br>Từ chối: đóng lượt (`declined`), nhả slot cho người sau (`BR-WL-06`). |
| **US-04 / AC-01.5**<br>*(Bệnh nhân chủ động hủy lượt chờ)* | `waitingList.routes.js`<br>`waitingListService.js` | **New** | • `DELETE /api/waiting-list/:id`<br>• Bảng `waiting_list` | **Low** | Chuyển `status = 'cancelled'`. Kiểm tra IDOR: chỉ chính chủ mới được hủy. |
| **US-05 / AC-02.1, AC-02.2, AC-02.4**<br>*(Tự động ghép slot khi có ca hủy lịch)* | `appointmentService.js`<br>`slotService.js`<br>`slotMatching.js` | **Extend / New** | • `POST /api/appointments/:id/cancel`<br>• Bảng `slots`<br>• Thuật toán ghép 3 tầng (`BR-WL-03`) | **High** | Điểm tích hợp quan trọng: khi hủy appointment, kích hoạt tìm ứng viên phù hợp theo `Urgent > FIFO > Doctor Match`. |
| **US-06 / AC-03.4**<br>*(Hoàn trả lượt khi slot bị hủy vì bác sĩ bận)* | `slotService.js`<br>`waitingListRepository.js` | **Extend** | • `PUT /api/slots/:id`<br>• Bảng `slots.status = 'unavailable'` | **Medium** | Quy tắc `BR-WL-08`: Hoàn trả lượt chờ về trạng thái `waiting`, gán ưu tiên cao để được ghép slot kế tiếp. |
| **US-07 / AC-01.4**<br>*(Nhân viên y tế gán ưu tiên khẩn cấp)* | `waitingList.routes.js`<br>`waitingListService.js` | **New** | • Cột `priority` (`'normal'`, `'urgent'`)<br>• `requireRole.js` (Role `staff`) | **Medium** | Kiểm tra phân quyền: Chỉ role `staff` mới được tạo lượt chờ `urgent` (chọn lúc đăng ký; chưa có API đổi mức ưu tiên sau khi tạo). |
| **US-08**<br>*(Nhân viên xem và hủy lượt chờ hộ)* | `waitingList.routes.js`<br>`waitingListService.js` | **New** | • `GET /api/waiting-list`<br>• `DELETE /api/waiting-list/:id` (bởi Staff) | **Medium** | Cho phép tiếp tân hỗ trợ người già/không có smartphone xem và hủy lượt chờ qua điện thoại. |
| **US-09 / AC-03.3**<br>*(Tiến trình tự động quét timeout 15 phút)* | `timeoutSweeper.js`<br>`waitingListService.js` | **New** | • Worker nền (Node.js interval 60s)<br>• Startup scanning logic<br>• Cột `expires_at < CURRENT_TIMESTAMP` | **High** | Thu hồi slot hết hạn (`expired`), mở lại slot và kích hoạt ghép nối cho người kế tiếp mà không phụ thuộc RAM timer. |
| **US-10 / AC-02.3**<br>*(Bỏ qua ứng viên bị xung đột lịch cá nhân)* | `waitingListRepository.js` | **New** | • Bảng `appointments`<br>• Điều kiện `NOT EXISTS` trong `findMatchCandidate` | **Medium** | Quy tắc `BR-WL-04`: Bỏ qua ứng viên nếu trùng giờ khám, giữ nguyên trạng thái chờ `waiting` và xét người tiếp theo. |
| **US-11 / AC-03.5**<br>*(Khóa chống Double Booking)* | `slotRepository.js`<br>`waitingListRepository.js` | **Extend** | • Query `SELECT ... FOR UPDATE`<br>• Transaction cách ly trong PostgreSQL | **High** | Tuân thủ Hiến pháp MedBook (ADR-004): Khóa dòng ngăn chặn 100% tình trạng 2 ca tranh chấp cùng 1 slot. |
| **Hạ tầng xác thực & Xử lý lỗi** | `demoAuth.js`, `requireRole.js`<br>`errors.js`, `server.js` | **Reuse** | • Header `X-Demo-User-Id`<br>• Format JSON error chuẩn | **Low** | Tái sử dụng nguyên vẹn, không làm thay đổi các route hiện tại. |
