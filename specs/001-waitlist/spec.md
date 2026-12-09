# Feature Specification: Dynamic Appointment Rescheduling & Waiting List Management

**Feature Branch**: `001-waitlist` (thư mục tạo trực tiếp, không tạo git branch — xem ghi chú quy trình cuối file)

**Created**: 2026-12-02

**Status**: Draft (chờ Human duyệt)

**Input**: Specification Package tuần 2 — `specification/week2/activity1/*.md` (Requirement Package) và `specification/week2/activity2/*.md` (Architecture Blueprint). File `spec/waitlist-feature.md` mà WB-3 nhắc tới **không tồn tại** trong repo; spec này được tổng hợp lại từ hai bộ tài liệu trên.

> Quy ước nguồn: `US-xx` = `UserStories.md`; `AC-xx.y` = `AcceptanceCriteria.md`; `BR-WL-xx` = `BusinessRules.md`; `Qx` = `RequirementClarificationLog.md`; `BP` = `Step4-ArchitectureBlueprint.md`; `SEC` = `Step5-SecurityAndReliabilityReview.md`; `IA` = `Step1-ImpactAnalysis.md`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Bệnh nhân đăng ký danh sách chờ (Priority: P1) — US-01, US-02

Bệnh nhân đăng ký vào danh sách chờ theo chuyên khoa; mặc định chấp nhận bất kỳ bác sĩ nào cùng chuyên khoa, hoặc chỉ định đúng một bác sĩ.

**Why this priority**: Là entry point — không có lượt chờ thì toàn bộ luồng ghép nối không có dữ liệu đầu vào (PrioritizedBacklog: US-01 Must Have, độ phức tạp thấp).

**Independent Test**: Gọi `POST /api/waiting-list` bằng tài khoản bệnh nhân, kiểm tra bản ghi `waiting_list` được tạo đúng trạng thái và lần đăng ký trùng bị từ chối.

**Acceptance Scenarios**:

1. (AC-01.1) **Given** bệnh nhân đã đăng nhập, **When** đăng ký chờ chuyên khoa Tim mạch với `anyDoctor = true`, **Then** tạo lượt chờ `status = waiting`, `priority = normal`, `created_at = now()`, phản hồi thành công kèm `message: "Đã đăng ký danh sách chờ thành công"`.
2. (AC-01.2) **Given** bệnh nhân muốn khám đúng một bác sĩ, **When** đăng ký với `doctorId` và `anyDoctor = false`, **Then** lượt chờ lưu `doctor_id`, `any_doctor = false`, `status = waiting`.
3. (AC-01.3) **Given** bệnh nhân đã có lượt chờ `waiting` ở chuyên khoa Tim mạch, **When** đăng ký tiếp chuyên khoa Tim mạch, **Then** từ chối với mã `ALREADY_IN_WAITING_LIST` và thông báo "Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này" (BR-WL-01, chặn bởi `uq_patient_active_waiting`).

---

### User Story 2 — Nhân viên đăng ký hộ và gán mức `urgent` (Priority: P1) — US-07

**Acceptance Scenarios**:

1. (AC-01.4) **Given** nhân viên y tế tiếp nhận ca gấp, **When** đăng ký chờ thay bệnh nhân với `priority = urgent`, **Then** lượt chờ có `priority = 'urgent'`, lưu mã nhân viên tạo yêu cầu, nằm trong nhóm ưu tiên cao nhất (BR-WL-03).

---

### User Story 3 — Hủy lượt chờ (Priority: P1) — US-04, US-08

**Acceptance Scenarios**:

1. (AC-01.5) **Given** bệnh nhân có lượt chờ `waiting`, **When** bấm "Hủy lượt chờ", **Then** lượt chờ chuyển `cancelled` và không còn được xét (BR-WL-07). Nhân viên được hủy hộ bất kỳ ai; hủy khi đang `notified` thì slot `reserved` trả về `available` ngay.

---

### User Story 4 — Tự động ghép nối & tạm giữ slot (Priority: P1) — US-05, US-10, US-11

**Acceptance Scenarios**: AC-02.1 (urgent trước normal), AC-02.2 (FIFO), AC-02.3 (bỏ qua `SCHEDULE_CONFLICT`), AC-02.4 (danh sách rỗng → slot giữ `available`). Quy tắc BR-WL-03, BR-WL-04, BR-WL-05.

---

### User Story 5 — Phản hồi đề xuất / quá hạn 15 phút (Priority: P1) — US-03, US-09

**Acceptance Scenarios**: AC-03.1 (chấp nhận → tạo appointment, slot `booked`, lượt `accepted`), AC-03.2 (từ chối → `declined`, slot `available`, ghép người kế tiếp), AC-03.3 (sweeper → `expired`), AC-03.5 (chấp nhận trễ → 409 "Đề xuất đã hết hạn hoặc không còn khả dụng"). Quy tắc BR-WL-05, BR-WL-06.

---

### User Story 6 — Bác sĩ hủy slot đang `reserved` (Priority: P1) — US-06

**Acceptance Scenarios**: AC-03.4 (slot `unavailable`, lượt chờ quay về `waiting` với ưu tiên cao). Quy tắc BR-WL-08.

---

### Edge Cases

- Hai yêu cầu đăng ký đồng thời của cùng bệnh nhân/cùng chuyên khoa → đúng 1 thành công (BR-WL-01 + constitution VIII).
- Bệnh nhân có lượt chờ đã đóng (`cancelled`/`declined`/`expired`/`accepted`) đăng ký lại cùng chuyên khoa → được phép (BR-WL-01 chỉ tính `waiting`/`notified`; Q3: "muốn chờ tiếp phải tạo yêu cầu mới").
- Bệnh nhân đăng ký nhiều chuyên khoa khác nhau → được phép (Q6).
- Bệnh nhân tự gửi `priority = urgent` → ép về `normal` (SEC rủi ro 1.2).
- Chuyên khoa / bác sĩ không tồn tại, bác sĩ không thuộc chuyên khoa → từ chối [CẦN XÁC NHẬN: mã lỗi & câu chữ].
- Đăng ký khi chuyên khoa vẫn còn slot trống → [CẦN XÁC NHẬN] (US-01 nói "khi đã hết slot" nhưng không BR nào bắt buộc chặn).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (US-01, AC-01.1): Bệnh nhân PHẢI đăng ký được lượt chờ theo chuyên khoa; lượt mới có `status = waiting`, `priority = normal`.
- **FR-002** (US-02, BR-WL-02, AC-01.2): Mặc định `any_doctor = true`; cho phép chỉ định đích danh bác sĩ với `any_doctor = false`.
- **FR-003** (BR-WL-01, AC-01.3): Tối đa 1 lượt chờ hoạt động (`waiting`/`notified`) cho mỗi (bệnh nhân, chuyên khoa); bảo vệ bằng partial unique index `uq_patient_active_waiting`; vi phạm trả `ALREADY_IN_WAITING_LIST`.
- **FR-004** (US-07, AC-01.4, SEC 1.2): Chỉ `staff` được gán `priority = urgent`; bệnh nhân gửi `urgent` bị ép về `normal`.
- **FR-005** (US-04, US-08, BR-WL-07, AC-01.5): Bệnh nhân hủy lượt của chính mình; staff hủy hộ; kiểm tra sở hữu ở Service.
- **FR-006** (US-05, BR-WL-03): Khi slot trở thành `available`, chọn ứng viên theo `urgent > normal` → FIFO `created_at ASC` → khớp bác sĩ.
- **FR-007** (US-10, BR-WL-04, AC-02.3): Bỏ qua ứng viên có lịch `booked`/`confirmed` trùng giờ, giữ nguyên lượt `waiting` của họ.
- **FR-008** (BR-WL-05, AC-02.1): Tạm giữ slot `reserved`, lượt chờ `notified`, `expires_at = now() + 15 phút` (Q1).
- **FR-009** (US-03, AC-03.1, AC-03.5): Chấp nhận đề xuất trong transaction + `SELECT ... FOR UPDATE`; chấp nhận trễ trả 409.
- **FR-010** (BR-WL-06, AC-03.2, AC-03.3): Từ chối/quá hạn đóng lượt và giải phóng slot cho người kế tiếp; sweeper chạy định kỳ 60 giây.
- **FR-011** (US-06, BR-WL-08, AC-03.4): Slot `reserved` bị hủy do bác sĩ bận → lượt chờ về `waiting` ưu tiên cao.
- **FR-012** (US-03, BP §4): Bệnh nhân xem lượt chờ của mình và đề xuất đang mở (`GET /api/waiting-list/my`).
- **FR-013** (constitution I): 16 endpoint cũ và 14 test cũ giữ nguyên.

### Key Entities

- **WaitingListEntry (`waiting_list`)**: lượt chờ của một bệnh nhân cho một chuyên khoa, tùy chọn bác sĩ, mức ưu tiên, trạng thái `waiting | notified | accepted | declined | expired | cancelled`, slot đang tạm giữ, `notified_at`, `expires_at`, `created_at`, `updated_at` (BP §3.2).
- **Slot (`slots`)**: mở rộng trạng thái `reserved`, `unavailable` (BP §3.2) — chỉ áp dụng ở task chạm tới ghép nối.

## Success Criteria *(mandatory)*

- **SC-001**: 100% AC của các task đã hiện thực có ít nhất 1 test tự động trỏ về AC đó (constitution VIII).
- **SC-002**: Không có trường hợp 2 lượt chờ hoạt động cùng (bệnh nhân, chuyên khoa) kể cả khi gửi đồng thời.
- **SC-003**: 14 test cũ luôn PASS sau mỗi task.

## Assumptions & điểm [CẦN XÁC NHẬN]

- [CẦN XÁC NHẬN] **Khóa ngoại `patient_id`**: BP §3.2 / IA ghi `REFERENCES users(id)`, nhưng codebase (`appointments.patient_id → patients(id)`, `req.user.patientId`) dùng `patients`. Theo prompt "mâu thuẫn thì theo codebase" → dùng `patients(id)`. Người trả lời: Architect.
- [CẦN XÁC NHẬN] **Định dạng lỗi**: IA/BP ghi `{ error: { code, message } }`, codebase trả `{ error: "<thông điệp>" }`. Đổi định dạng sẽ phá hợp đồng 16 endpoint cũ → giữ `{ error }`, chỉ **bổ sung** trường `code` khi lỗi nghiệp vụ có mã (vd. `ALREADY_IN_WAITING_LIST`).
- [CẦN XÁC NHẬN] **Tên file**: BP dùng `waitingListRoutes.js`, `src/middlewares/authMiddleware.js`, `errorHandler.js`, `src/database/db.js` — không tồn tại; codebase dùng `src/routes/*.routes.js`, `src/middleware/demoAuth.js`, `requireRole.js`, error handler trong `server.js`, `src/db/pool.js`. Theo codebase.
- [CẦN XÁC NHẬN] **`doctor_id` khi `any_doctor = true`**: chú thích DDL (BP §3.2) ghi "NULL nếu any_doctor = true", trong khi BR-WL-03 bậc 3 "khớp đích danh bác sĩ" ngụ ý có thể lưu bác sĩ ưa thích. Tạm theo DDL.
- [CẦN XÁC NHẬN] **Đánh số AC lệch US**: `AcceptanceCriteria.md` gọi Bảng 2 là "US-02 (Tự động ghép nối)" và Bảng 3 là "US-03", trong khi `UserStories.md` US-02 là "Khớp bác sĩ linh hoạt". Spec này ánh xạ theo nội dung.
- **Lưu mã nhân viên tạo (AC-01.4)** — đã chốt khi làm CT-02: thêm cột `created_by → users(id)`; staff gửi `patientId` trong body khi đăng ký hộ. (Trước đây là [CẦN XÁC NHẬN] vì DDL của BP không có cột này.)
- **Service gọi Service** — đề xuất khi làm CT-06: BP cho `appointmentService` gọi `waitingListService.matchWaitingListForSlot()`, trái constitution III. Thay bằng module miền `src/domain/slotMatching.js` (không phải service, không mở transaction, chỉ gọi Repository, nhận `client` của transaction nơi gọi). Các service cùng dùng module này nên không có phụ thuộc vòng. [CẦN XÁC NHẬN] Architect duyệt cách tách này.
- [CẦN XÁC NHẬN] **Slot trong quá khứ (R-01)**: chỉ ghép slot có `date + start_time` sau thời điểm hiện tại; chưa đặt ngưỡng "quá cận giờ".
- **Ghép ngay khi đăng ký nếu còn slot trống** — người dùng (PO nhóm) yêu cầu ngày 09/12/2026 sau khi chạy thử: AC-01.1 giả định chuyên khoa đã hết slot, nhưng nếu còn slot phù hợp thì đề xuất ngay slot sớm nhất thay vì để bệnh nhân nằm chờ.
- **Múi giờ**: "slot trong tương lai" tính theo giờ phòng khám `Asia/Ho_Chi_Minh`.
- [CẦN XÁC NHẬN] **Slot mới tạo**: staff tạo slot mới cũng được coi là "slot trống phát sinh" và kích hoạt ghép nối (BP SC-1).
- **Endpoint staff xem danh sách** — đã chốt khi làm CT-10: dùng `GET /api/waiting-list` như IA (US-08).
- [CẦN XÁC NHẬN] **Hủy lượt của người khác**: trả 404 thay vì 403 để không lộ sự tồn tại của lượt chờ (R-08 IDOR). Người trả lời: Security/BA.

---

**Ghi chú quy trình Spec-Kit**: Không có lệnh slash; các bước `speckit-specify → plan → tasks → analyze` được thực hiện thủ công theo `.agents/skills/speckit-*/SKILL.md`. Script `create-new-feature.sh` cần tạo git branch nên được bỏ qua; thư mục `specs/001-waitlist/` được tạo trực tiếp. Bước `clarify` và `checklist` không chạy riêng: các câu hỏi mở được ghi bằng nhãn [CẦN XÁC NHẬN] ở trên để Human trả lời.
