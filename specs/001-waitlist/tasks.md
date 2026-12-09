---
description: "Danh sách coding task cho tính năng Waiting List — chỉ CT-01 được hiện thực trong Activity 1 tuần 3"
---

# Tasks: Dynamic Appointment Rescheduling & Waiting List Management

**Input**: `specs/001-waitlist/spec.md`, `specs/001-waitlist/plan.md`

**Tests**: Bắt buộc theo constitution VIII (mỗi AC ≥ 1 test; luồng chạm unique index phải có test đồng thời).

## Format: `[ID] [P?] [Story] Mô tả`

## Bảng coding task (mức feature)

| ID | Coding task | US / AC / BR | Thành phần | Phụ thuộc | Ưu tiên | Độ phức tạp |
| --- | --- | --- | --- | --- | --- | --- |
| **CT-01** | Bảng `waiting_list` + `POST /api/waiting-list` cho bệnh nhân | US-01, US-02; AC-01.1, 01.2, 01.3; BR-WL-01, 02 | DB, Repository, Service, API | — | P1 | Medium |
| CT-02 | Staff đăng ký hộ + gán `urgent` | US-07; AC-01.4; BR-WL-03 (đầu vào) | API, Service, DB (`created_by`) | CT-01 | P1 | Low–Medium |
| CT-03 | `GET /api/waiting-list/my` — xem lượt chờ & đề xuất | US-03 | API, Service, Repository | CT-01 | P1 | Low |
| CT-04 | Hủy lượt chờ `DELETE /api/waiting-list/:id` (trạng thái `waiting`) | US-04, US-08; AC-01.5; BR-WL-07 | API, Service, Repository | CT-01 (nhánh `notified` cần CT-06) | P1 | Low |
| CT-05 | Mở rộng `slots.status` thêm `reserved`, `unavailable` | BR-WL-05; AC-03.4 | DB, toàn bộ truy vấn slot, UI | — | P1 | Medium |
| CT-06 | Engine ghép nối 3 tầng + tạm giữ slot | US-05, US-10, US-11; AC-02.1–02.4; BR-WL-03, 04, 05 | Service, Repository (`FOR UPDATE SKIP LOCKED`), tích hợp hủy lịch | CT-01, CT-05 | P1 | High |
| CT-07 | Chấp nhận / từ chối đề xuất | US-03; AC-03.1, 03.2, 03.5; BR-WL-05, 06 | API, Service, Transaction | CT-06 | P1 | High |
| CT-08 | Timeout sweeper 60 giây | US-09; AC-03.3; BR-WL-06 | Worker, Service | CT-06, CT-07 | P1 | Medium–High |
| CT-09 | Bác sĩ hủy slot `reserved` → hoàn trả lượt chờ | US-06; AC-03.4; BR-WL-08 | slotService, Repository | CT-05, CT-06 | P1 | Medium |
| CT-10 | Staff xem danh sách chờ theo chuyên khoa | US-08 | API, Service, Repository | CT-01 | P2 | Low |
| CT-11 | UI vanilla: form đăng ký, banner đếm ngược 15 phút | US-01, US-03 | `public/` | CT-01, CT-03, CT-07 | P2 | Medium |

Thứ tự đề xuất: CT-01 → (CT-02, CT-03, CT-04, CT-10 song song) → CT-05 → CT-06 → CT-07 → CT-08, CT-09 → CT-11.

---

## Phase 1: Setup

- [x] T001 Xác nhận baseline: `npm test` 14/14 PASS trên DB riêng cổng 55433
- [x] T002 Tạo `specs/001-waitlist/{spec,plan,tasks}.md`, `Day03/activity1-development/task-plan.md`, `development-context.md` trước khi sửa code

## Phase 2: Foundational (CT-01 — phần dữ liệu)

- [x] T003 [US1] Thêm bảng `waiting_list`, 2 index thường và partial unique index `uq_patient_active_waiting` (idempotent) vào `src/db/migrate.js`
- [x] T004 [US1] Thêm `waiting_list` vào lệnh `truncate` của `resetData()` trong `src/db/seed.js`
- [x] T005 [P] [US1] Cập nhật `doc/data-model.md` mô tả bảng mới

## Phase 3: User Story 1 — Đăng ký danh sách chờ (CT-01) 🎯 phạm vi Activity 1

**Goal**: Bệnh nhân tạo được lượt chờ; trùng lượt hoạt động bị chặn kể cả khi đồng thời.

**Independent Test**: `tests/waitlist.test.js`

- [x] T006 [P] [US1] Viết test theo AC trong `tests/waitlist.test.js` (AC-01.1, 01.2, 01.3, đồng thời, chuyên khoa khác, đăng ký lại sau khi lượt đóng, ép `urgent → normal`, staff bị chặn ở CT-01, validate đầu vào)
- [x] T007 [P] [US1] `src/repositories/waitingListRepository.js`: `create`, `findDetailedById`
- [x] T008 [P] [US1] `src/repositories/doctorRepository.js`: `findSpecializationById`, `findDoctorById`
- [x] T009 [US1] `src/errors.js`: `httpError(status, message, code)`; `server.js`: trả thêm `code` nếu có
- [x] T010 [US1] `src/services/waitingListService.js`: `registerWaitingList` (validate, BR-WL-02, ép `normal`, bắt vi phạm `uq_patient_active_waiting` → 409 `ALREADY_IN_WAITING_LIST`)
- [x] T011 [US1] `src/routes/waitingList.routes.js`: `POST /waiting-list` (demoAuth + requireRole("patient")); mount trong `server.js`
- [x] T012 [US1] `package.json` script `test`: thêm `--test-concurrency=1`
- [x] T013 [US1] Chạy `npm test`, `npm run lint`; ghi kết quả thật

**Checkpoint**: 14 test cũ + test mới PASS.

## Phase 4: Hoàn thiện bảng US-01 của spec tuần 2 (CT-02, CT-03, CT-04, CT-10)

**Goal**: Đủ 5 AC của bảng US-01 trong `specification/week2/activity1/AcceptanceCriteria.md` (AC-01.1 → AC-01.5) và BR-WL-07.

**Independent Test**: `tests/waitlist.test.js` (nhóm test CT-02, CT-03, CT-04, CT-10)

- [x] T014 [US1] AC-01.1: `POST /api/waiting-list` trả thêm `message: "Đã đăng ký danh sách chờ thành công"`
- [x] T015 [US2] CT-02 / AC-01.4: thêm cột `waiting_list.created_by → users(id)` (idempotent, `alter table ... add column if not exists`); staff đăng ký hộ bằng `patientId` trong body, được chọn `priority = normal | urgent`; bệnh nhân vẫn bị ép `normal`; mọi lượt chờ đều lưu `created_by`
- [x] T016 [P] [US2] `src/repositories/patientRepository.js`: `findById` (kiểm tra bệnh nhân tồn tại khi staff đăng ký hộ)
- [x] T017 [US3] CT-03: `GET /api/waiting-list/my` (patient) — lượt chờ của chính mình, mới nhất trước
- [x] T018 [US3] CT-04 / AC-01.5 / BR-WL-07: `DELETE /api/waiting-list/:id` — transaction + `SELECT ... FOR UPDATE`; bệnh nhân chỉ hủy lượt của mình (lượt của người khác trả 404 để không lộ dữ liệu, R-08); staff hủy hộ bất kỳ ai; chỉ hủy khi `waiting`/`notified`, còn lại 409 `WAITING_LIST_NOT_ACTIVE`; nếu đang `notified` thì trả slot `reserved` về `available` (chỉ có tác dụng sau CT-05)
- [x] T019 [US3] CT-10: `GET /api/waiting-list` (staff) — lọc `specializationId`, `status` (mặc định lượt đang hoạt động), sắp theo BR-WL-03: `urgent` trước, rồi FIFO `created_at`
- [x] T020 Test theo AC cho T014–T019; chạy `npm test`, `npm run lint`

## Phase 5: Ghép nối slot trống và phản hồi đề xuất (CT-05 → CT-09)

**Goal**: Đủ AC-02.1 → AC-02.4 và AC-03.1 → AC-03.5 của `specification/week2/activity1/AcceptanceCriteria.md`; BR-WL-03, 04, 05, 06, 08.

**Independent Test**: `tests/matching.test.js`

- [x] T021 CT-05: `slots.status` thêm `reserved`, `unavailable` (đổi CHECK constraint idempotent); staff được đặt `unavailable`, không được tự đặt `reserved`; slot `reserved`/`unavailable` không hiện ở danh sách công khai và không đặt trực tiếp được
- [x] T022 CT-05: partial unique index `uq_waiting_reserved_slot (reserved_slot_id) where status = 'notified'` — một slot chỉ được đề xuất cho đúng một lượt chờ (lớp phòng thủ cuối, constitution V)
- [x] T023 CT-06: `src/domain/slotMatching.js` — `matchSlot(client, slotId)` chạy trong transaction của nơi gọi: khóa slot `FOR UPDATE`; chỉ ghép slot `available` trong tương lai; chọn ứng viên `status = waiting` cùng chuyên khoa, `any_doctor` hoặc đúng bác sĩ; bỏ qua ứng viên trùng giờ với lịch `booked`/`confirmed` hoặc đề xuất đang mở (BR-WL-04, `SCHEDULE_CONFLICT`); thứ tự `urgent` → `created_at ASC` → khớp đích danh bác sĩ (BR-WL-03); khóa ứng viên `FOR UPDATE SKIP LOCKED`; slot → `reserved`, lượt chờ → `notified`, `expires_at = now() + 15 phút` (BR-WL-05, Q1). Không có ứng viên thì slot giữ `available` (AC-02.4)
- [x] T024 CT-06: gọi `matchSlot` mỗi khi slot trở thành trống: hủy lịch hẹn, staff mở lại slot, staff tạo slot mới, từ chối, quá hạn, hủy lượt đang `notified`
- [x] T025 CT-07: `POST /api/waiting-list/:id/accept` (AC-03.1, AC-03.5) — khóa lượt chờ và slot `FOR UPDATE`; còn hạn và slot vẫn `reserved` thì tạo `appointments` (`booked`), slot → `booked`, lượt chờ → `accepted`; ngược lại 409 `OFFER_NOT_AVAILABLE` "Đề xuất đã hết hạn hoặc không còn khả dụng"
- [x] T026 CT-07: `POST /api/waiting-list/:id/decline` (AC-03.2) — lượt chờ → `declined`, slot → `available`, ghép ngay cho người kế tiếp
- [x] T027 CT-08: `waitingListService.expireOverdueOffers()` + `src/workers/timeoutSweeper.js` chạy mỗi 60 giây khi khởi động server (AC-03.3, BR-WL-06); trạng thái nằm trong DB nên restart không mất đếm ngược (R-04)
- [x] T028 CT-09: staff đổi slot `reserved` sang `unavailable` (hoặc chặn `booked`) → hủy đề xuất, lượt chờ về `waiting` với `priority = urgent`, xóa `reserved_slot_id`, `notified_at`, `expires_at` (AC-03.4, BR-WL-08); mở lại slot `reserved` thành `available` bị chặn 409
- [x] T029 CT-11 (phần tối thiểu): giao diện bệnh nhân hiện đề xuất kèm đếm ngược và nút Chấp nhận / Từ chối; giao diện staff hiện trạng thái `reserved`/`unavailable` và nút "Hủy slot (bác sĩ bận)"
- [x] T030 Test theo AC cho T021–T028 (gồm test đồng thời chấp nhận đề xuất); chạy `npm test`, `npm run lint`

## Phase 6: Sửa sau khi chạy thử trên giao diện (09/12/2026)

- [x] T031 Ghép theo lượt chờ: khi đăng ký chờ (và khi lượt được hoàn trả ở CT-09) mà chuyên khoa/bác sĩ còn slot trống phù hợp thì đề xuất ngay slot sớm nhất (`domain/slotMatching.matchEntry`); sweeper mỗi 60 giây cũng quét các lượt `waiting` còn sót theo thứ tự BR-WL-03. Lý do: người dùng chạy thử thấy bệnh nhân nằm chờ trong khi bác sĩ vẫn còn slot trống.
- [x] T032 Múi giờ phòng khám: kiểm tra "slot còn ở tương lai" theo `CLINIC_TIMEZONE` (mặc định `Asia/Ho_Chi_Minh`) thay vì giờ UTC của DB.
- [x] T033 Thông báo đề xuất (US-03 Web Banner; US-12 ở mức trình duyệt đang mở): giao diện bệnh nhân tự kiểm tra mỗi 15 giây; có đề xuất mới thì hiện banner cố định đầu trang kèm đếm ngược và nút "Có, nhận lịch" / "Không", kèm thông báo trình duyệt nếu người dùng cho phép. Không dùng Web Push server/SMS (US-12 server push, US-13 ngoài phạm vi).
- [x] T034 Màn hình lễ tân: ẩn lịch đã hủy (có ô "Hiện lịch đã hủy"); thêm khung "Danh sách chờ" (US-08: xem theo thứ tự xét, hủy hộ); tự làm mới mỗi 15 giây.

- [x] T035 Chặn slot trùng giờ: một bác sĩ không được có hai slot chồng thời gian trong cùng ngày (tạo mới hoặc đổi giờ) → 409 "Bác sĩ đã có khung giờ trùng thời gian này"; giờ kết thúc phải sau giờ bắt đầu → 400. Kiểm tra trong transaction có khóa dòng bác sĩ (`SELECT ... FOR UPDATE`) để hai yêu cầu đồng thời không cùng lọt. Lý do: chạy thử phát hiện lễ tân bấm "Thêm khung giờ" nhiều lần tạo ra 3–5 slot giống hệt nhau, khiến ghép nối có thể đẩy hai bệnh nhân vào cùng một giờ. (Lỗi có sẵn từ codebase gốc.) Chưa thêm exclusion constraint ở DB vì cần extension `btree_gist` và dữ liệu demo đang có bản trùng — [CẦN XÁC NHẬN].

## Phase 7+: Ngoài phạm vi

- US-12 – US-14 (Web Push, SMS/Zalo, đặt cọc) bị loại theo PrioritizedBacklog.

## Dependencies

- T003 → T004 → T007/T010; T008 → T010; T009 → T010 → T011; T006 có thể viết song song nhưng chỉ chạy được sau T011; T012 trước T013.
