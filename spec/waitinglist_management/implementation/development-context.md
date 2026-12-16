# Bước 1 — Development Context (Task Context) cho toàn bộ chức năng Danh sách chờ (CT-01 → CT-11)

> **Cập nhật 15/12/2026:** Task Context ban đầu chỉ cho CT-01. Nhóm đã làm toàn bộ các task, nên mục 2 và 4 dưới đây mô tả context của **cả chức năng**. Prompt và checklist Human Review (mục 5, 6) là của đợt CT-01 và được giữ nguyên làm bản ghi.

## 1. Mục tiêu bước

Trích xuất những thông tin liên quan tới các coding task CT-01 → CT-11 (và T031 → T040 bổ sung) từ Specification Package, Architecture Blueprint và codebase hiện có, trả lời đủ 8 câu hỏi của WB-3. Không sinh mã, không lập kế hoạch coding.

## 2. Coding task

| Thuộc tính | Giá trị |
| --- | --- |
| Phạm vi | CT-01 → CT-11 (`task-plan.md`) và T031 → T040 (`specs/001-waitlist/tasks.md`) |
| Mục tiêu | Chức năng danh sách chờ: bệnh nhân và nhân viên đăng ký chờ theo chuyên khoa, ngày muốn khám và (tùy chọn) bác sĩ; hệ thống tự ghép khi có slot trống, tạm giữ 15 phút, bệnh nhân chấp nhận hoặc từ chối, quá hạn thì chuyển cho người kế tiếp; nhân viên xem, hủy hộ, chấp nhận hộ |
| User Story liên quan | US-01 → US-11 (US-05 và US-06 do nhân viên thực hiện; US-12 → US-14 đã loại) |
| Đợt 1 (lịch sử) | CT-01 — Đăng ký danh sách chờ (bệnh nhân): bảng `waiting_list` + `POST /api/waiting-list` |

## 3. Ghi chú về nguồn Specification Package

**Codebase gốc:** repo [`NgDucLoc/medbook-speckit-hocvien`](https://github.com/NgDucLoc/medbook-speckit-hocvien), thư mục `medbook/`, commit `5aec64c`. Baseline cục bộ là commit `7c2fdc8`, chạy `npm test` được 14/14 PASS.

**Nguồn spec tuần 2:** bộ tài liệu do Phạm Đàm Quân soạn (repo `ZeroGxMax/it5433-vibe-coding`, thư mục `documents/week2/`), được nhóm thống nhất làm đầu vào cho tuần 3. Mã US/AC/BR trong tài liệu này (US-01, AC-01.x, BR-WL-xx) theo bộ spec đó, không theo bài cá nhân tuần 2 của từng thành viên.

`spec/waitlist-feature.md` (WB-3 nhắc tới) **không có** trong repo. Specification Package dùng cho task này gồm:
- Requirement Package tuần 2: `medbook/specification/week2/activity1/*.md`
- Architecture Blueprint tuần 2: `medbook/specification/week2/activity2/*.md`
- Bản tổng hợp Spec-Kit: `medbook/specs/001-waitlist/{spec,plan,tasks}.md`

Viết tắt nguồn: BP = `Step4-ArchitectureBlueprint.md`, IA = `Step1-ImpactAnalysis.md`, SEC = `Step5-SecurityAndReliabilityReview.md`.

## 4. Task Context — trả lời 8 câu hỏi

### Q1. Coding task thuộc User Story và Acceptance Criteria nào?

| Thông tin | Liên hệ với task | Cách dùng | Căn cứ |
| --- | --- | --- | --- |
| US-01, US-02 | Đăng ký chờ, khớp bác sĩ linh hoạt | `POST /api/waiting-list` | `UserStories.md` |
| US-03, US-04 | Xem đề xuất, đếm ngược; hủy lượt chờ | `GET /my`, `DELETE`, banner | `UserStories.md` |
| US-05, US-06 | Ghép tự động khi slot trống; nhân viên chặn slot khi bác sĩ bận | `slotMatching`, `slotService.updateSlot` | `UserStories.md` (actor "Nhân viên y tế") |
| US-07, US-08 | Nhân viên đăng ký hộ `urgent`; xem danh sách chờ | `resolveRegistrant`, `GET /api/waiting-list` | `UserStories.md` |
| US-09 → US-11 | Quá hạn, ưu tiên 3 tầng, đồng thời | `timeoutSweeper`, `findMatchCandidate`, `SKIP LOCKED` | `UserStories.md` |
| AC-01.1 → 01.5 | Đăng ký, chỉ định bác sĩ, trùng, đăng ký hộ, hủy | Service đăng ký, hủy | `AcceptanceCriteria.md` |
| AC-01.6, 01.7 | Còn slot thì từ chối; bệnh nhân không gán `urgent` | `existsAvailableForEntry`, `resolveRegistrant` | week4, Q16, Q17 |
| AC-02.1 → 02.4 | Ghép nối, FIFO, trùng lịch, không ai chờ | `slotMatching.matchSlot` | `AcceptanceCriteria.md` |
| AC-03.1 → 03.5 | Chấp nhận, từ chối, quá hạn, bác sĩ bận, chấp nhận khi đã hết hạn | `acceptOffer`, `declineOffer`, sweeper | `AcceptanceCriteria.md` |

### Q2. Business Rules cần hiện thực

| Rule | Nội dung | Thành phần | Căn cứ |
| --- | --- | --- | --- |
| BR-WL-01 | Tối đa 1 lượt `waiting`/`notified` mỗi (bệnh nhân, chuyên khoa); partial unique index là lớp phòng thủ cuối | DB index + Service | `BusinessRules.md`, constitution V |
| BR-WL-02 | Mặc định `any_doctor = true`; `false` khi chỉ định bác sĩ | Service | Q4, Q11 |
| BR-WL-03, 04 | Ưu tiên `urgent` → khớp bác sĩ chỉ định → FIFO; bỏ qua người trùng lịch | Repository (`findMatchCandidate`) | |
| BR-WL-05, 06 | Tạm giữ 15 phút; từ chối/quá hạn thì nhả slot cho người kế tiếp | Domain, Service, Worker | |
| BR-WL-07, 08 | Phân quyền hủy; hoàn trả `urgent` khi bác sĩ bận | Service | |
| BR-WL-09 → 11 | Đệm 30 phút; staff chấp nhận hộ; `desiredDate` | Domain, Service | Q9, Q10, Q15 |
| BR-WL-12, 13 | Chỉ chờ khi hết slot; bệnh nhân không gán `urgent` | Service | Q16, Q17 (week4) |

### Q3. Module, màn hình, UI component liên quan

| Thành phần | Liên hệ | Cách dùng | Căn cứ |
| --- | --- | --- | --- |
| `public/index.html`, `main.js` | Khung giao diện, đăng nhập demo, vòng làm mới | Thêm khung "Danh sách chờ" cho bệnh nhân và nhân viên, banner đề xuất | CT-11, T033, T034 |
| `public/js/views/waitingList.js` | Form đăng ký, lượt chờ của tôi, đề xuất, chấp nhận/từ chối | Mới | CT-11 |
| `public/js/views/staff.js` | Danh sách chờ, "Nhận hộ", "Hủy hộ", form "Đăng ký hộ", hủy slot (bác sĩ bận) | Mở rộng | CT-10, T036, T038 |

### Q4. Service, API, utility tái sử dụng hoặc thay đổi

| Thành phần | Liên hệ | Cách dùng | Căn cứ |
| --- | --- | --- | --- |
| `demoAuth`, `requireRole`, `validate`, `httpError`, `pool.query` | Xác thực, phân quyền, validate, lỗi, SQL | Tái sử dụng; `httpError` thêm tham số `code` | constitution |
| Error handler trong `server.js` | JSON lỗi | Thêm trường `code`, giữ `{ error }` | Q14 |
| `doctorRepository`, `patientRepository` | Kiểm tra chuyên khoa, bác sĩ, bệnh nhân | Thêm hàm đọc theo id | |
| `slotService`, `appointmentService` | Slot trống thì kích hoạt ghép nối; chặn slot trùng giờ; staff chặn slot | Mở rộng | CT-05, CT-06, CT-09, T035 |
| API mới | `POST /`, `GET /my`, `GET /`, `DELETE /:id`, `POST /:id/accept`, `POST /:id/decline` dưới `/api/waiting-list` | Thêm mới | `api-specification.md` |
| Lớp mới | `waitingListService`, `waitingListRepository`, `waitingList.routes`, `domain/slotMatching`, `workers/timeoutSweeper` | Thêm mới | BP §1.2 |

### Q5. Data entity, DTO, trạng thái dữ liệu bị ảnh hưởng

| Thành phần | Nội dung | Căn cứ |
| --- | --- | --- |
| Bảng `waiting_list` (mới) | `id, patient_id, specialization_id, doctor_id, any_doctor, priority, status, reserved_slot_id, notified_at, expires_at, desired_date, created_by, accepted_by, created_at, updated_at` + `idx_waiting_list_matching`, `idx_waiting_list_timeout`, `uq_patient_active_waiting`, `uq_waiting_reserved_slot` | BP §3.2 và các quyết định sau |
| Trạng thái lượt chờ | `waiting → notified → accepted / declined / expired / cancelled` (`notified` về `waiting` khi bác sĩ bận) | BP §3.3 |
| Bảng `slots` | `status` mở rộng: `available`, `booked`, `reserved`, `unavailable` | CT-05 |
| Bảng `appointments` | Tạo khi chấp nhận đề xuất | CT-07 |
| Request đăng ký | `{ specializationId, desiredDate, doctorId?, anyDoctor?, priority?, patientId? }` (`patientId`, `priority = urgent` chỉ dành cho staff) | `api-specification.md` |
| Response | `{ data, message }`; lỗi `{ error, code? }` | Q14 |

### Q6. File hoặc source code cần xem xét

| File | Lý do |
| --- | --- |
| `src/db/migrate.js`, `src/db/seed.js` | DDL idempotent; reset; giữ trạng thái slot do hệ thống đặt |
| `server.js`, `src/errors.js`, `src/config.js` | Mount router, sweeper, mã lỗi, múi giờ |
| `src/routes/*.routes.js`, `src/services/*.js`, `src/repositories/*.js` | Mẫu và nơi mở rộng |
| `src/domain/slotMatching.js`, `src/workers/timeoutSweeper.js` | Ghép nối, thu hồi quá hạn |
| `public/js/*`, `public/index.html` | Giao diện |
| `tests/*.test.js` | 14 test gốc phải giữ xanh |
| `doc/data-model.md`, `doc/prod.md`, `doc/backend-flows.md` | Phải cập nhật khi mã nguồn đổi |

### Q7. Coding conventions và technical constraints

| Ràng buộc | Căn cứ |
| --- | --- |
| `Route → Service → Repository`; route không SQL; service không gọi service khác (ghép nối dùng module domain dùng chung); repository không quyết định HTTP status | constitution III |
| SQL thuần, tham số hóa `$1..$n`, không ORM | constitution IV, ADR-001 |
| Không thêm dependency runtime | constitution II |
| Migration idempotent (`if not exists`, `drop constraint if exists`) | ADR-005 |
| Đổi `slots.status` phải có transaction + `FOR UPDATE` | constitution V |
| Thông báo lỗi tiếng Việt, không lộ SQL / tên constraint | constitution — Technical Constraints |
| Kiểm tra sở hữu ở Service: `patient_id` của bệnh nhân lấy từ `req.user.patientId` | constitution, SEC 1.1 |
| Mỗi AC ≥ 1 test; luồng chạm unique index hoặc tranh chấp phải có test đồng thời | constitution VIII |
| Giờ tính theo `CLINIC_TIMEZONE` (mặc định `Asia/Ho_Chi_Minh`) | T032 |
| ESLint: `semi: always`, `no-unused-vars` (cho phép `_` prefix) | `.eslintrc.json` |

### Q8. Dependencies, rủi ro kỹ thuật, thông tin chưa rõ

| Mục | Mô tả | Xử lý |
| --- | --- | --- |
| Rủi ro: test chạy song song | Các file test cùng truncate một DB | Script `test` dùng `--test-concurrency=1` |
| Rủi ro: race đăng ký trùng | Hai request đồng thời vượt qua kiểm tra ở service | Không pre-check; insert và bắt lỗi unique → 409 |
| Rủi ro: hai slot cùng trống, chấp nhận đồng thời, slot trùng giờ | Tranh chấp dữ liệu | `FOR UPDATE SKIP LOCKED`, `uq_waiting_reserved_slot`, `lockDoctor`; có test đồng thời |
| FK `patient_id` | BP/IA ghi `users(id)`, codebase `patients(id)` | **Đã chốt** giữ `patients(id)` (Q13) |
| Định dạng lỗi | IA ghi `{ error: { code, message } }`, codebase `{ error: "..." }` | **Đã chốt** giữ `{ error, code? }` (Q14) |
| `doctor_id` khi `anyDoctor = true` | Chú thích DDL vs BR-WL-03 bậc 3 | **Đã chốt** bỏ qua (Q11) |
| Câu chữ lỗi đầu vào | Contract không định nghĩa | **Đã duyệt** (Q12) |
| Đăng ký khi còn slot trống | US-01 nói "khi đã hết slot" nhưng không có BR chặn | **Đã chốt** từ chối `409` (Q16, BR-WL-12) |
| Bệnh nhân gửi `urgent` | Ép về `normal` hay từ chối | **Đã chốt** từ chối `403` (Q17, BR-WL-13) |
| Staff gọi endpoint đăng ký / chấp nhận | AC-01.4 thiếu contract | **Đã hiện thực** (CT-02, T036) |
| Chế tài khi từ chối nhiều lần | Có khóa đăng ký không | **Đã chốt** không áp dụng trong MVP (Q8) |

## 5. Prompt đã dùng (đợt đầu, cho CT-01)

> Bạn là một Senior Full-Stack Software Engineer chuẩn bị hiện thực hóa một coding task của chức năng **Dynamic Appointment Rescheduling & Waiting List Management** trên hệ thống MedBook. Coding task: Task ID CT-01; Task name: Đăng ký danh sách chờ (bệnh nhân); Task objective: tạo bảng `waiting_list` và `POST /api/waiting-list`, chặn trùng lượt hoạt động; Related User Story: US-01, US-02. Dựa trên Specification Package (Requirement Package + Architecture Blueprint tuần 2), Existing Source Code, Existing APIs, Existing Data Model, Coding Standards (constitution), hãy xây dựng Task Context. Không sinh mã nguồn và không lập kế hoạch coding. Chỉ trình bày thông tin liên quan trực tiếp; với mỗi nội dung chỉ rõ thành phần, mối liên hệ, cách dùng/tái sử dụng/thay đổi và căn cứ (US/AC/BR). Không tự tạo Business Rule, API contract hay giả định mới; chỗ thiếu căn cứ đánh dấu [CẦN XÁC NHẬN].

## 6. Human Review (đợt đầu, cho CT-01)

| Câu hỏi checklist (WB-3) | Đề xuất của AI |
| --- | --- |
| Task Context có bám đúng coding task đã lựa chọn không? | Có — chỉ xoay quanh CT-01. |
| Có thông tin nào không liên quan hoặc làm context quá rộng không? | Không; BR-WL-03…08 chỉ nhắc để khẳng định nằm ngoài phạm vi. |
| US, AC, BR liên quan đã đầy đủ chưa? | US-01/02, AC-01.1–01.3, BR-WL-01/02, SEC 1.2. |
| AI có xác định đúng module, UI, service, API liên quan không? | Có, theo tên file thật trong repo. |
| Thành phần hiện có được ưu tiên tái sử dụng hợp lý không? | Có — `demoAuth`, `requireRole`, `validate`, `httpError`, `pool`. |
| Data entity, DTO, trạng thái có nhất quán với BR và API Contract không? | Nhất quán với BP §3.2/§4, trừ 2 điểm lệch đã gắn [CẦN XÁC NHẬN] (FK, định dạng lỗi). |
| AI có đề xuất thay đổi vượt phạm vi không? | Có 2 thay đổi phụ trợ cần Human duyệt: sửa script `test` (`--test-concurrency=1`) và thêm trường `code` vào JSON lỗi. |
| Conventions và constraints có phù hợp với source code hiện tại không? | Có. |
| Dependencies và rủi ro quan trọng đã được nhận diện chưa? | Có (test song song, race đăng ký). |
| Có assumption nào AI tự tạo mà chưa được Human xác nhận không? | Có — các mục [CẦN XÁC NHẬN] ở Q8, đặc biệt câu chữ lỗi đầu vào và `doctor_id` khi `anyDoctor=true`. |
| Thông tin thiếu / câu hỏi mở đã được đánh dấu rõ chưa? | Có. |
| Task Context đã đủ để chuyển sang coding chưa? | Đề xuất: đủ, với điều kiện Human chấp nhận các lựa chọn tạm thời ở Q8. |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
