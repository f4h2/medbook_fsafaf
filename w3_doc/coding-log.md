# Bước 2 — AI-Assisted Coding: Coding Log cho CT-01

## 1. Mục tiêu bước

Hiện thực coding task CT-01 dựa trên `development-context.md`, theo đúng phân lớp `Route → Service → Repository`, SQL tham số hóa, migration idempotent, thông báo lỗi tiếng Việt; không mở rộng phạm vi.

## 2. Tóm tắt trước khi sinh mã (theo yêu cầu prompt WB-3)

| Hạng mục | Nội dung |
| --- | --- |
| Thành phần tái sử dụng | `demoAuth`, `requireRole`, `toInt`/`required`, `httpError`, `query` (pool), mẫu route/service/repository hiện có |
| Thành phần thay đổi | `migrate.js`, `seed.js`, `errors.js`, `server.js`, `doctorRepository.js`, `package.json` (script `test`) |
| Thành phần mới | `waitingListRepository.js`, `waitingListService.js`, `waitingList.routes.js` |
| Business Rules hiện thực | BR-WL-01, BR-WL-02, biện pháp SEC 1.2 |
| Giả định cần Human xác nhận | Các mục [CẦN XÁC NHẬN] ở `development-context.md` mục Q8 |

## 3. Coding task đã thực hiện

**CT-01 — Đăng ký danh sách chờ (bệnh nhân)**: bảng `waiting_list` + `POST /api/waiting-list`.
Codebase gốc: `NgDucLoc/medbook-speckit-hocvien` (`medbook/`, commit `5aec64c`), baseline cục bộ `7c2fdc8`.
Commit cục bộ: `c981e6d feat(CT-01): ...` (sau commit tài liệu `1fdfc1d docs(001-waitlist): ...`).

## 4. File / thành phần đã thay đổi

| File | Loại | Thay đổi | Căn cứ |
| --- | --- | --- | --- |
| `src/db/migrate.js` | Extend | Thêm `create table if not exists waiting_list` (DDL BP §3.2, `patient_id → patients(id)`), `idx_waiting_list_matching`, `idx_waiting_list_timeout`, partial unique `uq_patient_active_waiting` | BR-WL-01, BP §3.2 |
| `src/db/seed.js` | Extend | Thêm `waiting_list` vào `truncate` khi `reset` | Test cần dữ liệu sạch |
| `src/errors.js` | Extend | `httpError(statusCode, message, errorCode?)` — tham số thứ ba tùy chọn, tương thích ngược | AC-01.3 |
| `server.js` | Extend | Mount `waitingList.routes`; error handler thêm trường `code` khi lỗi < 500 có `errorCode` (giữ nguyên `error`) | AC-01.3, constitution I |
| `src/repositories/doctorRepository.js` | Extend | `findSpecializationById`, `findDoctorById` | AC-01.2 |
| `src/repositories/waitingListRepository.js` | New | `create`, `findDetailedById`, `waitingListSelect` | BP §1.2 |
| `src/services/waitingListService.js` | New | `registerWaitingList` | US-01, US-02 |
| `src/routes/waitingList.routes.js` | New | `POST /waiting-list` (demoAuth + `requireRole("patient")`) | BP §4 mục 1 |
| `package.json` | Extend (script) | `"test": "node --test --test-concurrency=1 tests/*.test.js"`; **không** thêm dependency | plan.md Complexity Tracking |
| `tests/waitlist.test.js` | New | 13 test (xem `unit-test-report.md`) | constitution VIII |

Không sửa `tests/api.test.js` (`git diff` rỗng). 16 endpoint cũ không đổi logic.

## 5. Business Rules đã hiện thực

| Rule | Cách hiện thực | Vị trí |
| --- | --- | --- |
| BR-WL-01 | Không pre-check; `insert` trực tiếp, partial unique index `uq_patient_active_waiting` chặn trùng; service bắt lỗi PostgreSQL `23505` đúng constraint → `409` + `code: ALREADY_IN_WAITING_LIST` + "Bạn đã có một lượt chờ đang hoạt động cho chuyên khoa này" | `migrate.js`, `waitingListService.js` |
| BR-WL-02 | `anyDoctor` mặc định `true`; `false` bắt buộc `doctorId` tồn tại và thuộc đúng chuyên khoa | `waitingListService.js` |
| SEC 1.2 | Route không chuyển `priority` từ body; service luôn ghi `normal` cho bệnh nhân | `waitingList.routes.js`, `waitingListService.js` |
| Sở hữu dữ liệu | `patient_id` lấy từ `req.user.patientId`, không lấy từ body | `waitingList.routes.js` |

## 6. Giả định đã áp dụng (chờ Human xác nhận)

| # | Giả định | Nguồn mâu thuẫn |
| --- | --- | --- |
| A1 | `patient_id` tham chiếu `patients(id)` | BP/IA ghi `users(id)` [CẦN XÁC NHẬN] |
| A2 | Lỗi giữ dạng `{ error: "..." }` + thêm `code` | IA ghi `{ error: { code, message } }` [CẦN XÁC NHẬN] |
| A3 | `anyDoctor = true` → lưu `doctor_id = NULL`, `doctorId` gửi kèm bị bỏ qua | Chú thích DDL BP §3.2 vs BR-WL-03 bậc 3 [CẦN XÁC NHẬN] |
| A4 | Câu chữ & mã lỗi đầu vào: 400 "Thiếu specializationId", 400 "specializationId/doctorId không hợp lệ", 400 "anyDoctor phải là true hoặc false", 400 "Vui lòng chọn bác sĩ khi chỉ khám đúng bác sĩ này", 400 "Bác sĩ không thuộc chuyên khoa đã chọn", 404 "Không tìm thấy chuyên khoa", 404 "Không tìm thấy bác sĩ" | Contract không định nghĩa [CẦN XÁC NHẬN] |
| A5 | Không chặn đăng ký khi chuyên khoa còn slot trống | US-01 không có BR tương ứng [CẦN XÁC NHẬN] |
| A6 | Staff gọi endpoint nhận 403 cho tới CT-02 | AC-01.4 thiếu contract [CẦN XÁC NHẬN] |

## 7. Nội dung chưa hiện thực (ngoài phạm vi CT-01)

- AC-01.4 (staff đăng ký hộ, `urgent`, lưu mã nhân viên) → CT-02.
- AC-01.5 / BR-WL-07 (hủy lượt chờ) → CT-04.
- Thông báo thành công trên UI (AC-01.1 "Đã đăng ký danh sách chờ thành công") → CT-11.
- Mở rộng `slots.status` (`reserved`, `unavailable`), ghép nối, sweeper → CT-05…CT-09.
- `updated_at` chưa có cơ chế tự cập nhật (chỉ có giá trị mặc định khi tạo); sẽ cần khi có chuyển trạng thái ở task sau.

## 8. Kết quả chạy ngay sau khi code (trước review)

`DATABASE_URL=postgres://medbook:medbook@localhost:55433/medbook npm test` → `# tests 27 · # pass 27 · # fail 0` (14 cũ + 13 mới). `npm run lint` → không có lỗi. Chạy `migrate()` hai lần liên tiếp + `seed()` không reset → OK (idempotent).

## 9. Prompt đã dùng

> Bạn là một Senior Full-Stack Software Engineer đang hiện thực hóa coding task CT-01 của chức năng Dynamic Appointment Rescheduling & Waiting List Management trên MedBook. Dựa trên Development Context (`Day03/activity1-development/development-context.md`), Existing Source Code và Coding Standards (constitution), hãy hiện thực coding task. Trước khi sinh mã, tóm tắt thành phần thay đổi/tái sử dụng, Business Rules sẽ hiện thực, giả định cần Human xác nhận. Sau đó sinh mã, tóm tắt thay đổi, liệt kê nội dung chưa hiện thực. Không mở rộng phạm vi ngoài Development Context. Tuân thủ Route → Service → Repository, SQL tham số hóa, migration idempotent, lỗi tiếng Việt, không thêm dependency.

## 10. Human Review

| Câu hỏi checklist (WB-3) | Đề xuất của AI |
| --- | --- |
| Coding task đã được hiện thực đầy đủ chưa? | Đủ cho AC-01.1, 01.2, 01.3 và BR-WL-01/02 trong phạm vi CT-01. |
| AI có tái sử dụng đúng các thành phần hiện có không? | Có — middleware, validate, httpError, pool, mẫu route/repository. |
| BR và AC đã được hiện thực đúng chưa? | Đề xuất: đúng; BR-WL-01 dựa trên unique index nên đúng cả khi đồng thời. |
| AI có giả định hoặc thay đổi nào ngoài Development Context không? | Có thay đổi phụ trợ đã báo trước: script `test`, trường `code` trong JSON lỗi. Giả định A1–A6 cần duyệt. |
| Mã nguồn đã sẵn sàng chuyển sang Unit Testing chưa? | Đề xuất: sẵn sàng. |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
