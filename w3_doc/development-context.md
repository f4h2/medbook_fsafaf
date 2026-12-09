# Bước 1 — Development Context (Task Context) cho CT-01

## 1. Mục tiêu bước

Trích xuất **chỉ** những thông tin liên quan trực tiếp tới coding task CT-01 từ Specification Package, Architecture Blueprint và codebase hiện có, trả lời đủ 8 câu hỏi của WB-3. Không sinh mã, không lập kế hoạch coding.

## 2. Coding task

| Thuộc tính | Giá trị |
| --- | --- |
| Task ID | CT-01 |
| Task name | Đăng ký danh sách chờ (bệnh nhân) |
| Task objective | Tạo bảng `waiting_list` (migration idempotent) và API `POST /api/waiting-list` để bệnh nhân đăng ký lượt chờ theo chuyên khoa, có/không chỉ định bác sĩ; chặn trùng lượt hoạt động cùng chuyên khoa |
| Related User Story | US-01, US-02 |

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
| US-01 Đăng ký danh sách chờ | Hành vi chính của task | Endpoint tạo lượt chờ | `UserStories.md` |
| US-02 Khớp bác sĩ linh hoạt | Tham số `anyDoctor`, `doctorId` | Lưu `any_doctor`, `doctor_id` | `UserStories.md`, Q4 |
| AC-01.1 Happy path | Tạo lượt `waiting`, `normal`, `created_at = now()` | Kết quả 201 + dữ liệu lượt chờ | `AcceptanceCriteria.md` |
| AC-01.2 Chỉ định bác sĩ | `doctor_id`, `any_doctor = false` | Validate bác sĩ thuộc chuyên khoa | `AcceptanceCriteria.md` |
| AC-01.3 Trùng lượt | 409, mã `ALREADY_IN_WAITING_LIST`, thông điệp "Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này" | Bắt vi phạm `uq_patient_active_waiting` | `AcceptanceCriteria.md` |
| AC-01.4, AC-01.5 | **Không thuộc CT-01** (staff/urgent → CT-02; hủy → CT-04) | Không hiện thực | task-plan.md |

### Q2. Business Rules cần hiện thực

| Rule | Nội dung áp dụng trong CT-01 | Thành phần | Căn cứ |
| --- | --- | --- | --- |
| BR-WL-01 | Tối đa 1 lượt `waiting`/`notified` mỗi (bệnh nhân, chuyên khoa). Partial unique index là lớp phòng thủ cuối | DB index + Service | `BusinessRules.md`, Q6, constitution V |
| BR-WL-02 | Mặc định `any_doctor = true`; `false` khi chỉ định bác sĩ | Service | `BusinessRules.md`, Q4 |
| SEC 1.2 (biện pháp đã duyệt) | Bệnh nhân gửi `priority = urgent` → ép về `normal` | Service | `Step5-SecurityAndReliabilityReview.md` dòng 39–42 |
| BR-WL-03 … 08 | Không thuộc CT-01 (chỉ cần cột `priority`, `status` đúng DDL để task sau dùng) | — | — |

### Q3. Module, màn hình, UI component liên quan

| Thành phần | Liên hệ | Cách dùng | Căn cứ |
| --- | --- | --- | --- |
| `public/` (UI vanilla) | Form đăng ký chờ | **Không làm trong CT-01** (CT-11). AC-01.1 nói "hiển thị thông báo thành công" → thuộc UI | constitution "vanilla" |

### Q4. Service, API, utility tái sử dụng hoặc thay đổi

| Thành phần | Liên hệ | Cách dùng | Căn cứ |
| --- | --- | --- | --- |
| `src/middleware/demoAuth.js` | Xác thực `X-Demo-User-Id` | Tái sử dụng nguyên trạng | constitution, BP (`authMiddleware` = file này) |
| `src/middleware/requireRole.js` | Chỉ role `patient` gọi được CT-01 | Tái sử dụng `requireRole("patient")` | US-01 actor = Patient |
| `src/utils/validate.js` (`toInt`, `required`) | Validate `specializationId`, `doctorId` | Tái sử dụng | codebase |
| `src/errors.js` (`httpError`) | Lỗi nghiệp vụ | **Mở rộng** tham số tùy chọn `code` để trả `ALREADY_IN_WAITING_LIST` | AC-01.3 |
| Error handler trong `server.js` | Trả JSON lỗi | **Mở rộng bổ sung** trường `code` khi có; giữ `{ error: "<thông điệp>" }` | AC-01.3, constitution I |
| `src/repositories/doctorRepository.js` | Kiểm tra chuyên khoa, bác sĩ tồn tại | **Mở rộng** 2 hàm đọc theo id | AC-01.2 |
| `src/db/pool.js` (`query`) | Chạy SQL | Tái sử dụng | ADR-001 |
| API mới `POST /api/waiting-list` | Endpoint của task | **Thêm mới** (body `specializationId`, `doctorId`, `anyDoctor`, `priority`) | BP §4 mục 1 |
| `waitingListService.js`, `waitingListRepository.js`, `waitingList.routes.js` | Lớp mới | **Thêm mới** | BP §1.2 (đặt tên theo quy ước repo) |

### Q5. Data entity, DTO, trạng thái dữ liệu bị ảnh hưởng

| Thành phần | Nội dung | Căn cứ |
| --- | --- | --- |
| Bảng `waiting_list` (mới) | Cột theo BP §3.2: `id, patient_id, specialization_id, doctor_id, any_doctor, priority, status, reserved_slot_id, notified_at, expires_at, created_at, updated_at` + `idx_waiting_list_matching`, `idx_waiting_list_timeout`, `uq_patient_active_waiting` | BP §3.2 |
| Trạng thái tạo ra | Chỉ `waiting` (các trạng thái khác thuộc task sau) | AC-01.1, BP §3.3 |
| Request DTO | `{ specializationId: number (bắt buộc), doctorId?: number, anyDoctor?: boolean (mặc định true), priority?: 'normal'|'urgent' (bệnh nhân luôn bị ép 'normal') }` | BP §4 |
| Response DTO | `201 { data: { id, patientId, specializationId, specialization, doctorId, doctorName, anyDoctor, priority, status, createdAt } }` — theo kiểu `{ data }` của các endpoint hiện có | Quy ước codebase [CẦN XÁC NHẬN: BP không đặc tả response] |
| Bảng `slots`, `appointments` | **Không thay đổi** trong CT-01 | — |

### Q6. File hoặc source code cần xem xét

| File | Lý do |
| --- | --- |
| `src/db/migrate.js` | Thêm DDL idempotent |
| `src/db/seed.js` | `resetData()` truncate — cần thêm `waiting_list` để test reset sạch |
| `server.js` | Mount router, error handler |
| `src/routes/appointments.routes.js` | Mẫu route (try/catch → `next(error)`, `{ data }`) |
| `src/services/appointmentService.js` | Mẫu service (validate bằng `toInt/required`, `httpError`) |
| `src/repositories/appointmentRepository.js` | Mẫu SQL select có alias camelCase |
| `tests/api.test.js` | Mẫu test HTTP; 14 test phải giữ xanh |
| `doc/data-model.md` | Phải cập nhật khi `migrate.js` thay đổi (ghi chú đầu file) |

### Q7. Coding conventions và technical constraints

| Ràng buộc | Căn cứ |
| --- | --- |
| `Route → Service → Repository`; route không SQL; service không gọi service khác; repository không quyết định HTTP status | constitution III |
| SQL thuần, tham số hóa `$1..$n`, không ORM | constitution IV, ADR-001 |
| Không thêm dependency runtime | constitution II |
| Migration idempotent (`if not exists`) | ADR-005, prompt |
| Thông báo lỗi tiếng Việt, không lộ SQL / tên constraint | constitution — Technical Constraints |
| Kiểm tra sở hữu ở Service: `patient_id` lấy từ `req.user.patientId`, **không** lấy từ body | constitution, SEC 1.1 |
| Đổi `slots.status` phải có transaction + `FOR UPDATE` | constitution V — **không áp dụng** vì CT-01 không đổi slot |
| Mỗi AC ≥ 1 test; luồng chạm unique index phải có test đồng thời | constitution VIII |
| ESLint: `semi: always`, `no-unused-vars` (cho phép `_` prefix) | `.eslintrc.json` |

### Q8. Dependencies, rủi ro kỹ thuật, thông tin chưa rõ

| Mục | Mô tả | Ảnh hưởng | Căn cứ / người trả lời |
| --- | --- | --- | --- |
| Rủi ro: test chạy song song | `node --test` chạy các file test song song; file test mới và `api.test.js` cùng truncate một DB | Test chập chờn | Đề xuất: `--test-concurrency=1` trong script `test` (không thêm dependency) |
| Rủi ro: race đăng ký trùng | Hai request đồng thời vượt qua kiểm tra ở service | Vi phạm BR-WL-01 | Không pre-check; insert và bắt lỗi unique `uq_patient_active_waiting` → 409 |
| [CẦN XÁC NHẬN] FK `patient_id` | BP/IA: `users(id)`; codebase: `patients(id)` | Sai FK làm hỏng join/IDOR | Theo codebase `patients(id)`. Người trả lời: Architect |
| [CẦN XÁC NHẬN] Định dạng lỗi | IA: `{ error: { code, message } }`; codebase: `{ error: "..." }` | Đổi sẽ phá 14 test | Giữ `{ error }` + thêm `code`. Người trả lời: Tech Lead |
| [CẦN XÁC NHẬN] `doctor_id` khi `anyDoctor = true` | Chú thích DDL: NULL; BR-WL-03 bậc 3 ngụ ý có bác sĩ ưa thích | Ảnh hưởng thuật toán CT-06 | Theo DDL: lưu NULL, bỏ qua `doctorId`. Người trả lời: BA |
| [CẦN XÁC NHẬN] Mã lỗi/câu chữ cho đầu vào sai | Contract không định nghĩa lỗi cho chuyên khoa/bác sĩ không tồn tại, bác sĩ khác khoa, thiếu `doctorId` khi `anyDoctor=false`, `anyDoctor` sai kiểu | UX & QA | Dùng 400/404 theo quy ước codebase; câu chữ do AI đề xuất, chờ BA duyệt |
| [CẦN XÁC NHẬN] Đăng ký khi chuyên khoa còn slot | US-01 nói "khi đã hết slot" nhưng không có BR chặn | Có thể tạo lượt chờ không cần thiết | Không chặn (không tự đặt rule). Người trả lời: BA / Clinic Manager |
| [CẦN XÁC NHẬN] Thông báo thành công | AC-01.1: "Đã đăng ký danh sách chờ thành công" — endpoint hiện có chỉ trả `{ data }` | UI hiển thị | Để UI (CT-11) hiển thị; API không thêm trường `message` |
| [CẦN XÁC NHẬN] Staff gọi endpoint | AC-01.4 cần `patientId` + `created_by` không có trong contract/DDL | — | CT-01 chỉ cho `patient`; staff nhận 403 cho tới CT-02 |

## 5. Prompt đã dùng

> Bạn là một Senior Full-Stack Software Engineer chuẩn bị hiện thực hóa một coding task của chức năng **Dynamic Appointment Rescheduling & Waiting List Management** trên hệ thống MedBook. Coding task: Task ID CT-01; Task name: Đăng ký danh sách chờ (bệnh nhân); Task objective: tạo bảng `waiting_list` và `POST /api/waiting-list`, chặn trùng lượt hoạt động; Related User Story: US-01, US-02. Dựa trên Specification Package (Requirement Package + Architecture Blueprint tuần 2), Existing Source Code, Existing APIs, Existing Data Model, Coding Standards (constitution), hãy xây dựng Task Context. Không sinh mã nguồn và không lập kế hoạch coding. Chỉ trình bày thông tin liên quan trực tiếp; với mỗi nội dung chỉ rõ thành phần, mối liên hệ, cách dùng/tái sử dụng/thay đổi và căn cứ (US/AC/BR). Không tự tạo Business Rule, API contract hay giả định mới; chỗ thiếu căn cứ đánh dấu [CẦN XÁC NHẬN].

## 6. Human Review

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
