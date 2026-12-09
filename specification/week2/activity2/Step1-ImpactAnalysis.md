# Step 1: Impact Analysis (Phân Tích Tác Động Hệ Thống)
**Dự án**: MedBook – Hệ thống Quản trị Phòng khám & Đặt lịch Khám bệnh  
**Tính năng**: Dynamic Appointment Rescheduling & Waiting List Management  
**Vai trò**: Software Architect  
**Học viên thực hiện**: Phạm Đàm Quân (Mã học viên: `20252609M`)  
**Ngày thực hiện**: 26/11/2026  

---

## 1. Task-Specific Context

Để thực hiện phân tích tác động chính xác, khoanh vùng phạm vi thay đổi mà không gây phân tán thông tin hay phá vỡ kiến trúc sẵn có, nhóm Architect trích xuất toàn bộ ngữ cảnh chuyên biệt liên quan trực tiếp đến tính năng:

### 1.1. User Stories & Acceptance Criteria liên quan
- **US-01 (Đăng ký danh sách chờ):** Bệnh nhân đăng ký khi hết slot (`AC-01.1` Happy Path, `AC-01.2` Đã có lượt active, `AC-01.3` Thiếu thông tin).
- **US-02 (Tùy chọn bác sĩ linh hoạt):** Chọn đích danh bác sĩ hoặc bất kỳ bác sĩ cùng chuyên khoa (`any_doctor = true/false`).
- **US-03 (Nhận đề xuất & Phản hồi trong 15 phút):** Banner web đếm ngược, Chấp nhận tạo lịch hẹn, Từ chối chuyển tiếp (`AC-03.1` Chấp nhận slot, `AC-03.2` Từ chối, `AC-03.3` Slot bị lỗi/không khả dụng, `AC-03.4` Hết hạn 15 phút, `AC-03.5` Xung đột lịch khám khác).
- **US-04 (Bệnh nhân chủ động hủy lượt):** Rút khỏi danh sách chờ khi không còn nhu cầu khám.
- **US-05 (Tự động kích hoạt ghép nối khi có slot trống):** Slot trống do hủy lịch hẹn (`appointment.cancel`) hoặc mở slot mới.
- **US-06 (Hoàn trả lượt chờ khi bác sĩ hủy slot):** Bảo lưu quyền ưu tiên của bệnh nhân khi slot bị bác sĩ/nhân viên chặn.
- **US-07 (Nhân viên thêm ca khẩn cấp):** Phân loại triage y tế (`priority = 'urgent'`).
- **US-08 (Nhân viên xem và hủy lượt chờ hộ):** Hỗ trợ bệnh nhân qua tổng đài/quầy tiếp đón.
- **US-09 (Tiến trình tự động quét quá hạn 15 phút):** Thu hồi slot `reserved` và chuyển tiếp cho người tiếp theo khi timeout.
- **US-10 (Tự động bỏ qua xung đột lịch khám cá nhân):** Phát hiện trùng khung giờ khám ở chuyên khoa khác (`SCHEDULE_CONFLICT`).
- **US-11 (Khóa an toàn chống Double Booking):** Kiểm soát tranh chấp dữ liệu đồng thời.

### 1.2. Business Rules liên quan
- **`BR-WL-01` (Giới hạn chờ):** Tối đa 1 lượt chờ hoạt động (`waiting` hoặc `notified`) cho mỗi bệnh nhân trên một chuyên khoa.
- **`BR-WL-02` (Thời hạn phản hồi):** Đúng 15 phút đếm ngược tính từ thời điểm gửi thông báo (`notified_at`).
- **`BR-WL-03` (Thuật toán ưu tiên 3 tầng):** Mức khẩn cấp (`priority = 'urgent'`) $\rightarrow$ Thời gian chờ (FIFO: `created_at ASC`) $\rightarrow$ Khớp bác sĩ chỉ định.
- **`BR-WL-04` (Xử lý từ chối / hết hạn):** Đóng lượt chờ hiện tại (`declined` hoặc `expired`), giải phóng slot cho người kế tiếp.
- **`BR-WL-05` (Tự động chuyển thành lịch chính thức):** Khi chấp nhận, slot chuyển thành `booked`, tạo bản ghi trong `appointments`, lượt chờ chuyển sang `accepted`.
- **`BR-WL-06` (Khóa tạm giữ slot):** Khi đề xuất, slot chuyển sang `reserved`. Không cho phép bất kỳ ai khác đặt slot này.
- **`BR-WL-07` (Chặn xung đột lịch cá nhân):** Bỏ qua ứng viên nếu khung giờ trùng với lịch hẹn đã có của họ.
- **`BR-WL-08` (Bảo lưu ưu tiên khi bác sĩ hủy slot):** Slot chuyển sang `unavailable`, lượt chờ của bệnh nhân được hoàn trả về `waiting` với cờ ưu tiên.

### 1.3. Existing Modules & Services liên quan
- `src/services/appointmentService.js`: Xử lý nghiệp vụ đặt lịch và hủy lịch khám (`cancelAppointment`).
- `src/repositories/appointmentRepository.js`: Thao tác trực tiếp với bảng `appointments`.
- `src/services/slotService.js`: Quản lý danh sách khung giờ khám của bác sĩ.
- `src/repositories/slotRepository.js`: Thao tác dữ liệu bảng `slots` (truy vấn status, lock slot).
- `src/services/doctorService.js`: Cung cấp thông tin bác sĩ và chuyên khoa (hỗ trợ kiểm tra chuyên khoa hợp lệ).
- `src/middlewares/authMiddleware.js`: Xác thực người dùng qua header `X-Demo-User-Id` và giải mã role (`patient`, `staff`, `doctor`, `admin`).
- `src/middlewares/errorHandler.js`: Chuẩn hóa định dạng lỗi trả về `{ error: { code, message } }`.

### 1.4. Existing APIs & Database Entities liên quan
- **Existing APIs:**
  - `POST /api/appointments/:id/cancel`: Hủy lịch khám hiện tại $\rightarrow$ **Điểm tích hợp kích hoạt luồng ghép nối waiting list**.
  - `GET /api/slots`: Lấy danh sách slot khám $\rightarrow$ Cần lọc thêm trạng thái `reserved`.
  - `POST /api/slots`: Bác sĩ/Admin tạo slot khám mới.
  - `PATCH /api/slots/:id`: Cập nhật trạng thái slot (ví dụ bác sĩ bận đột xuất chuyển thành `unavailable`).
- **Existing Entities (Database Tables):**
  - Bảng `slots`: Chứa `id`, `doctor_id`, `date`, `start_time`, `end_time`, `status`.
  - Bảng `appointments`: Chứa `id`, `slot_id`, `patient_id`, `status`, `created_at`.
  - Bảng `doctors`, `specializations`, `users`.

### 1.5. Technical, Security & Privacy Constraints liên quan
- **Hiến pháp MedBook (ADR-001 đến ADR-006):**
  - *Nguyên tắc I (Tech Stack):* Node.js, Express, PostgreSQL.
  - *Nguyên tắc II (Zero Runtime Dependency):* Cấm thêm Redis, RabbitMQ, BullMQ, Cron ngoài, Twilio/SendGrid. Chỉ sử dụng PostgreSQL và native Node.js.
  - *Nguyên tắc III (Data Access):* Bắt buộc dùng raw parameterized SQL (`$1, $2`). Tuyệt đối cấm ORM (Prisma/TypeORM).
  - *Nguyên tắc IV (ADR-004 Concurrency):* Mọi thao tác tranh chấp slot phải bọc trong Transaction có `SELECT ... FOR UPDATE` ở mức row-level lock.
  - *Nguyên tắc V (Localization):* 100% thông báo lỗi nghiệp vụ trả về bằng tiếng Việt có dấu.
  - *Nguyên tắc VI (Layering):* Route $\rightarrow$ Controller $\rightarrow$ Service $\rightarrow$ Repository. Service không gọi trực tiếp Service khác qua HTTP; tầng Database là Single Source of Truth.
- **Bảo mật & Quyền riêng tư (IDOR & RBAC):**
  - Bệnh nhân chỉ được xem và thao tác trên lượt chờ của chính mình (`patient_id = req.user.id`).
  - Chỉ nhân viên y tế (`role: 'staff'`) mới có quyền gán `priority = 'urgent'` hoặc hủy lượt thay bệnh nhân.

### 1.6. Open Questions & Assumptions cần lưu ý
- *Giới hạn thời gian slot tương lai:* Chỉ xét các slot có `(date + start_time) > NOW() + interval '30 minutes'` để đảm bảo bệnh nhân kịp di chuyển đến phòng khám.
- *Xác định mốc thời gian timeout:* Đồng hồ tính thời hạn 15 phút căn cứ theo `CURRENT_TIMESTAMP` của PostgreSQL, không phụ thuộc client.
- *Chế tài hủy/từ chối nhiều lần:* Chưa áp dụng cơ chế khóa tài khoản trong MVP; chỉ đóng lượt chờ hiện tại khi từ chối/hết hạn.

---

## 2. Impact Analysis (Phân Tích Tác Động Hệ Thống)

### 2.1. Phân loại tác động lên các thành phần kiến trúc

#### A. Thành phần hiện có có thể Tái sử dụng (Reuse)
- `src/middlewares/authMiddleware.js`: Tái sử dụng toàn bộ cơ chế xác thực demo user và phân quyền RBAC.
- `src/middlewares/errorHandler.js`: Tái sử dụng để trả về mã lỗi HTTP và JSON format `{ error: { code, message } }`.
- `src/services/doctorService.js`: Tái sử dụng các phương thức kiểm tra `specialization_id` và `doctor_id` tồn tại.
- `src/database/db.js`: Tái sử dụng connection pool PostgreSQL hiện có.

#### B. Thành phần hiện có cần Mở rộng hoặc Chỉnh sửa (Extend / Modify)
- **Database Schema (`schema.sql` / Migration):**
  - **Bảng `slots`:** Sửa ràng buộc `slots_status_check` để cho phép trạng thái `'reserved'` song song với `'available'`, `'booked'`, `'unavailable'`.
- **`src/services/appointmentService.js`:**
  - Bổ sung logic: Trong hàm `cancelAppointment()`, sau khi cập nhật slot về `available` trong transaction, gọi bộ kích hoạt ghép nối danh sách chờ (`triggerMatchingForSlot`).
- **`src/repositories/slotRepository.js`:**
  - Bổ sung hàm `findAndLockSlotById(client, slotId)` hỗ trợ `SELECT ... FOR UPDATE`.
  - Mở rộng hàm cập nhật slot sang trạng thái `reserved`.
- **`src/routes/slotRoutes.js`:**
  - Cập nhật bộ lọc để không hiển thị slot đang `reserved` cho người dùng đặt lịch thông thường.

#### C. Thành phần mới cần bổ sung (New Components)
- **Database Table mới `waiting_list`:**
  - Lưu trữ: `id`, `patient_id`, `specialization_id`, `doctor_id`, `any_doctor`, `priority`, `status`, `reserved_slot_id`, `notified_at`, `expires_at`, `created_at`, `updated_at`.
  - Partial Unique Index: `uq_patient_active_waiting` trên `(patient_id, specialization_id)` cho các trạng thái `waiting`, `notified`.
- **`src/repositories/waitingListRepository.js`:**
  - Thao tác CRUD trên bảng `waiting_list` bằng raw SQL parameterized.
  - Hàm `findEligibleCandidate(client, slotId, specializationId, doctorId)` thực hiện thuật toán ưu tiên 3 tầng kèm `FOR UPDATE SKIP LOCKED`.
- **`src/services/waitingListService.js`:**
  - Chứa toàn bộ nghiệp vụ danh sách chờ: đăng ký, hủy lượt, kích hoạt ghép nối khi có slot trống, chấp nhận/từ chối đề xuất, xử lý timeout.
- **`src/routes/waitingListRoutes.js`:**
  - Định nghĩa các REST API endpoints cho tính năng.
- **`src/workers/timeoutSweeperWorker.js`:**
  - Worker nền sử dụng `setInterval` chạy mỗi 60 giây và kích hoạt ngay lúc khởi động server (`startup scan`) để quét dọn các lượt `notified` quá hạn 15 phút trực tiếp trong PostgreSQL.

### 2.2. API và Dữ liệu bị ảnh hưởng
- **Dữ liệu bị ảnh hưởng:**
  - Bảng `slots`: Cột `status` nhận thêm giá trị `'reserved'`.
  - Bảng mới `waiting_list`: Tạo quan hệ tham chiếu `patient_id -> users(id)`, `specialization_id -> specializations(id)`, `doctor_id -> doctors(id)`, `reserved_slot_id -> slots(id)`.
- **API bị ảnh hưởng & API mới:**
  - *Bị ảnh hưởng:* `POST /api/appointments/:id/cancel` (chạy thêm trigger ghép slot).
  - *Bị ảnh hưởng:* `GET /api/slots` (lọc bỏ slot `reserved`).
  - *API Mới:* `POST /api/waiting-list` (Đăng ký vào danh sách chờ).
  - *API Mới:* `GET /api/waiting-list/my` (Xem lượt chờ cá nhân & đề xuất hiện có).
  - *API Mới:* `DELETE /api/waiting-list/:id` (Hủy lượt chờ).
  - *API Mới:* `POST /api/waiting-list/:id/accept` (Chấp nhận đề xuất slot).
  - *API Mới:* `POST /api/waiting-list/:id/decline` (Từ chối đề xuất slot).

### 2.3. Business Flow và Integration Point bị ảnh hưởng
- **Điểm tích hợp 1 (Hủy lịch hẹn $\rightarrow$ Ghép danh sách chờ):** Khi bệnh nhân hủy lịch khám tại `appointmentService.cancelAppointment()`, slot được giải phóng $\rightarrow$ Kích hoạt `waitingListService.matchWaitingListForSlot(slotId)`. Nếu có ứng viên, slot khóa sang `reserved`, gửi đề xuất.
- **Điểm tích hợp 2 (Bệnh nhân chấp nhận $\rightarrow$ Tạo lịch hẹn chính thức):** Khi bệnh nhân gọi `accept`, `waitingListService` gọi `appointmentRepository.createAppointment()` trong cùng một transaction để bảo đảm tính nguyên tử (Atomicity).
- **Điểm tích hợp 3 (Quá hạn 15 phút $\rightarrow$ Thu hồi và Chuyển tiếp):** `TimeoutSweeperWorker` phát hiện `expires_at < NOW()`, đóng lượt chờ cũ (`status = 'expired'`), chuyển slot về `available` và ngay lập tức kích hoạt tìm kiếm ứng viên kế tiếp.

### 2.4. Dependency, Constraint & Risk cần lưu ý
- **Rủi ro vỡ CHECK Constraint:** Bảng `slots` cũ có `CHECK (status IN ('available', 'booked'))`. Cần migration an toàn trước khi chạy code mới.
- **Rủi ro Double Booking / Race Condition:** 2 request hủy slot hoặc 2 bệnh nhân phản hồi cùng lúc. Giải pháp: Khóa dòng bắt buộc `SELECT ... FOR UPDATE` (ADR-004).
- **Rủi ro mất dữ liệu Timer khi Restart Server:** Nếu dùng `setTimeout` trong bộ nhớ RAM, khi restart toàn bộ hẹn giờ sẽ biến mất. Giải pháp: Khảo sát mốc `expires_at` trực tiếp trong Database và quét định kỳ qua `TimeoutSweeperWorker`.
- **Rủi ro tương thích ngược (Regression):** 14/14 Integration Tests hiện hữu của MedBook phải tiếp tục PASS mà không bị ảnh hưởng logic.

---

## 3. Bảng Phân Tích Tác Động (Impact Analysis Matrix)

| Requirement | Module / Component Impact | Loại thay đổi | API / Data liên quan | Mức độ | Ghi chú kỹ thuật & Khả năng truy vết |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **US-01 / AC-01.1, AC-01.2, AC-01.3**<br>*(Đăng ký danh sách chờ)* | `waitingListRoutes.js`<br>`waitingListService.js`<br>`waitingListRepository.js` | **New** | • `POST /api/waiting-list`<br>• Bảng mới `waiting_list`<br>• Partial Index `uq_patient_active_waiting` | **Medium** | Kiểm tra quyền sở hữu, validate chuyên khoa và chặn trùng lặp (`BR-WL-01`). |
| **US-02 / AC-02.1, AC-02.2**<br>*(Tùy chọn bác sĩ chỉ định vs any_doctor)* | `waitingListService.js`<br>`waitingListRepository.js` | **New** | • Trường `any_doctor` (boolean)<br>• Trường `doctor_id` (nullable) | **Low** | Mặc định `any_doctor = true`. Nếu chọn bác sĩ cụ thể thì `any_doctor = false`. |
| **US-03 / AC-03.1, AC-03.2, AC-03.3, AC-03.4**<br>*(Phản hồi đề xuất & Đếm ngược 15 phút)* | `waitingListRoutes.js`<br>`waitingListService.js`<br>`slotRepository.js` | **New / Extend** | • `GET /api/waiting-list/my`<br>• `POST /api/waiting-list/:id/accept`<br>• `POST /api/waiting-list/:id/decline`<br>• Cột `expires_at`, `reserved_slot_id` | **High** | Chấp nhận: chuyển slot sang `booked`, tạo appointment.<br>Từ chối: đóng lượt (`declined`), nhả slot cho người sau (`BR-WL-04`). |
| **US-04 / AC-04.1**<br>*(Bệnh nhân chủ động hủy lượt chờ)* | `waitingListRoutes.js`<br>`waitingListService.js` | **New** | • `DELETE /api/waiting-list/:id`<br>• Bảng `waiting_list` | **Low** | Chuyển `status = 'cancelled'`. Kiểm tra IDOR: chỉ chính chủ mới được hủy. |
| **US-05 / AC-05.1**<br>*(Tự động ghép slot khi có ca hủy lịch)* | `appointmentService.js`<br>`slotService.js`<br>`waitingListService.js` | **Extend / New** | • `POST /api/appointments/:id/cancel`<br>• Bảng `slots`<br>• Thuật toán ghép 3 tầng (`BR-WL-03`) | **High** | Điểm tích hợp quan trọng: khi hủy appointment, kích hoạt tìm ứng viên phù hợp theo `Urgent > FIFO > Doctor Match`. |
| **US-06 / AC-06.1**<br>*(Hoàn trả lượt khi bác sĩ hủy slot)* | `slotService.js`<br>`waitingListService.js` | **Extend** | • `PATCH /api/slots/:id`<br>• Bảng `slots.status = 'unavailable'` | **Medium** | Quy tắc `BR-WL-08`: Hoàn trả lượt chờ về trạng thái `waiting`, gán ưu tiên cao để được ghép slot kế tiếp. |
| **US-07 / AC-07.1**<br>*(Nhân viên y tế gán ưu tiên khẩn cấp)* | `waitingListRoutes.js`<br>`waitingListService.js` | **New** | • Cột `priority` (`'normal'`, `'urgent'`)<br>• `authMiddleware.js` (Role `staff`) | **Medium** | Kiểm tra phân quyền: Chỉ role `staff` mới được quyền tạo hoặc nâng cấp lượt chờ lên `urgent`. |
| **US-08 / AC-08.1**<br>*(Nhân viên xem và hủy lượt chờ hộ)* | `waitingListRoutes.js`<br>`waitingListService.js` | **New** | • `GET /api/waiting-list`<br>• `DELETE /api/waiting-list/:id` (bởi Staff) | **Medium** | Cho phép tiếp tân hỗ trợ người già/không có smartphone xem và hủy lượt chờ qua điện thoại. |
| **US-09 / AC-09.1**<br>*(Tiến trình tự động quét timeout 15 phút)* | `timeoutSweeperWorker.js`<br>`waitingListService.js` | **New** | • Worker nền (Node.js interval 60s)<br>• Startup scanning logic<br>• Cột `expires_at < CURRENT_TIMESTAMP` | **High** | Thu hồi slot hết hạn (`expired`), mở lại slot và kích hoạt ghép nối cho người kế tiếp mà không phụ thuộc RAM timer. |
| **US-10 / AC-10.1**<br>*(Bỏ qua ứng viên bị xung đột lịch cá nhân)* | `waitingListService.js`<br>`appointmentRepository.js` | **Extend** | • Bảng `appointments`<br>• Hàm `hasScheduleConflict(patientId, slotTime)` | **Medium** | Quy tắc `BR-WL-07`: Bỏ qua ứng viên nếu trùng giờ khám, giữ nguyên trạng thái chờ `waiting` và xét người tiếp theo. |
| **US-11 / AC-11.1**<br>*(Khóa chống Double Booking)* | `slotRepository.js`<br>`waitingListRepository.js` | **Extend** | • Query `SELECT ... FOR UPDATE`<br>• Transaction cách ly trong PostgreSQL | **High** | Tuân thủ Hiến pháp MedBook (ADR-004): Khóa dòng ngăn chặn 100% tình trạng 2 ca tranh chấp cùng 1 slot. |
| **Hạ tầng xác thực & Xử lý lỗi** | `authMiddleware.js`<br>`errorHandler.js` | **Reuse** | • Header `X-Demo-User-Id`<br>• Format JSON error chuẩn | **Low** | Tái sử dụng nguyên vẹn, không làm thay đổi các route hiện tại. |
