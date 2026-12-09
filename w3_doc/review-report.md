# Bước 4 — AI-Assisted Code Review: Review Report cho CT-01

## 1. Mục tiêu bước

Review mã nguồn và test của CT-01 (commit `c981e6d`), phát hiện vấn đề về functional correctness, BR compliance, maintainability, reliability, security, chất lượng test; chỉ sửa các issue Critical/Major rõ ràng đúng spec; ghi lại quyết định chấp nhận/từ chối và chạy lại test.

## 2. Phạm vi review

`src/db/migrate.js`, `src/db/seed.js`, `src/errors.js`, `server.js`, `src/repositories/doctorRepository.js`, `src/repositories/waitingListRepository.js`, `src/services/waitingListService.js`, `src/routes/waitingList.routes.js`, `package.json`, `tests/waitlist.test.js`, và độ khớp với tài liệu `doc/`, `specs/001-waitlist/`.

## 3. Bảng issue

| ID | Vấn đề | Vị trí | Mức độ | Tác động | Đề xuất cải thiện |
| --- | --- | --- | --- | --- | --- |
| R1 | Migration thêm bảng `waiting_list` nhưng `doc/data-model.md` (ghi rõ "nếu `migrate.js` thay đổi, tài liệu này phải cập nhật"), bảng API trong `doc/prod.md` và `doc/backend-flows.md` chưa cập nhật | `doc/*.md` | **Major** | Context drift — trái constitution VII; AI/người đọc sau sẽ dựa vào tài liệu sai | Bổ sung mục bảng `waiting_list`, index, và dòng endpoint mới |
| R2 | Lỗi 500 bất ngờ (vd. user role `patient` có `patient_id = NULL` → vi phạm NOT NULL) trả `error.message` gốc của PostgreSQL, có thể lộ tên bảng/cột | `server.js` error handler (hành vi có sẵn từ trước) | **Major** | Trái ràng buộc "không lộ dấu vết kỹ thuật DB"; nhưng ảnh hưởng toàn bộ 16 endpoint cũ, không chỉ CT-01 | Tách thành task riêng: thông điệp chung "Lỗi máy chủ" cho status ≥ 500 |
| R3 | `anyDoctor = true` kèm `doctorId` → `doctorId` bị bỏ qua không báo | `waitingListService.js` | Minor | Bệnh nhân có thể tưởng đã chọn bác sĩ | Chờ BA chốt giả định A3 rồi mới quyết định từ chối (400) hay lưu làm "bác sĩ ưa thích" |
| R4 | Service kiểm tra mã lỗi PostgreSQL (`23505`, tên constraint) — chi tiết DB rò lên tầng service | `waitingListService.js` | Minor | Khó đổi DB/constraint name | Có thể để repository dịch thành lỗi miền (`DuplicateActiveWaiting`) |
| R5 | Thiếu test cho `anyDoctor` sai kiểu, `doctorId` không tồn tại / không phải số | `tests/waitlist.test.js` | Minor | Nhánh validate chưa được kiểm chứng | Bổ sung 2–3 test khi câu chữ lỗi (A4) được duyệt |
| R6 | Thông điệp lỗi chứa tên trường kỹ thuật (`specializationId không hợp lệ`) | `waitingListService.js` | Minor | UX | Giữ nguyên — nhất quán với "Thiếu slotId" có sẵn |
| R7 | Schema cho phép `any_doctor = false` với `doctor_id = NULL` (vd. sau khi bác sĩ bị xóa, `on delete set null`) | `migrate.js` | Minor | Lượt chờ "chỉ định bác sĩ" mà không có bác sĩ | Có thể thêm `CHECK (any_doctor OR doctor_id IS NOT NULL)` — nhưng đó là thay đổi DDL ngoài Blueprint |
| R8 | `updated_at` không tự cập nhật | `migrate.js` | Minor | Chưa ảnh hưởng (CT-01 chỉ insert) | Xử lý ở task có chuyển trạng thái (CT-04/CT-06) |

Không phát hiện issue **Critical**. Các kiểm tra đạt: SQL đều tham số hóa; `patient_id` lấy từ `req.user` (không từ body); route không chứa logic/SQL; service không gọi service khác; BR-WL-01 có lớp phòng thủ DB và test đồng thời; 16 endpoint cũ không đổi (error handler chỉ **thêm** `code` khi có `errorCode`).

## 4. Human Decision (đề xuất của AI — chờ nhóm xác nhận)

| ID | Đề xuất xử lý | Lý do |
| --- | --- | --- |
| R1 | **Chấp nhận — đã sửa** | Major, rõ ràng đúng constitution VII, không đổi hành vi code |
| R2 | **Từ chối trong CT-01** (ghi nhận rủi ro, đề xuất task riêng) | Sửa sẽ thay đổi phản hồi lỗi 500 của 16 endpoint cũ → vượt phạm vi CT-01, cần Tech Lead quyết định; với dữ liệu seed hợp lệ, CT-01 không phát sinh lỗi 500 |
| R3 | Từ chối (chờ [CẦN XÁC NHẬN] A3) | Minor, phụ thuộc quyết định nghiệp vụ |
| R4 | Từ chối | Minor; giữ repository mỏng theo constitution (repository không chứa luật nghiệp vụ) |
| R5 | Hoãn | Minor; câu chữ lỗi đang chờ BA duyệt |
| R6 | Từ chối | Nhất quán với codebase |
| R7 | Từ chối (ghi [CẦN XÁC NHẬN]) | Là thay đổi DDL/BR mới không có trong Blueprint |
| R8 | Hoãn sang CT-04/CT-06 | Ngoài phạm vi |

## 5. Các issue đã xử lý

| ID | Thay đổi | Commit |
| --- | --- | --- |
| R1 | `doc/data-model.md`: thêm mục 3.7 bảng `waiting_list` + 3 index vào bảng chỉ mục; `doc/prod.md`: thêm bảng API "Waiting list"; `doc/backend-flows.md`: thêm dòng `POST /api/waiting-list`. Đồng thời đánh dấu hoàn thành T001–T013 trong `specs/001-waitlist/tasks.md` | `0d7f618` |

Không có thay đổi mã nguồn `src/` hay `tests/` sau review.

## 6. Các issue chưa xử lý

R2 (Major, đề xuất task riêng), R3–R8 (Minor) — xem bảng mục 4.

## 7. Kết quả chạy lại sau khi cải thiện

```text
$ DATABASE_URL=postgres://medbook:medbook@localhost:55433/medbook npm test
# tests 27
# pass 27
# fail 0
$ npm run lint
> eslint .
(exit code 0)
```

Không có regression: 14 test cũ vẫn PASS, 13 test CT-01 PASS.

## 8. Rủi ro còn lại

- R2: lỗi 500 có thể lộ thông điệp PostgreSQL (rủi ro có sẵn của hệ thống).
- Các giả định A1–A6 (`coding-log.md`) chưa được Human/BA xác nhận; nếu đổi (đặc biệt A1 FK `users` vs `patients`, A2 định dạng lỗi) cần sửa migration/handler và test.
- Script `test` chạy tuần tự (`--test-concurrency=1`) — thời gian chạy tăng nhẹ khi có thêm file test.

## 9. Prompt đã dùng

> Bạn là một Senior Full-Stack Software Engineer đang review mã nguồn và Unit Tests của coding task CT-01 thuộc chức năng Dynamic Appointment Rescheduling & Waiting List Management trên MedBook. Dựa trên Development Context, Source Code (diff commit `c981e6d`), Unit Tests, BR-WL-01/02, AC-01.1–01.3 và constitution, hãy review và tập trung vào vấn đề ảnh hưởng đáng kể tới functional correctness, BR compliance, maintainability, reliability, security, unit test quality. Với mỗi vấn đề nêu vị trí, mức độ Critical/Major/Minor, tác động, đề xuất. Không sửa mã nguồn cho đến khi Human xác nhận; chỉ xử lý issue Critical/Major rõ ràng đúng spec và nằm trong phạm vi CT-01.

## 10. Human Review

| Câu hỏi checklist (WB-3) | Đề xuất của AI |
| --- | --- |
| AI phát hiện được vấn đề nào có giá trị nhất? | R1 (tài liệu lệch code — constitution VII) và R2 (rủi ro lộ lỗi DB ở mức hệ thống). |
| Có đề xuất nào của AI không phù hợp? Vì sao? | R7 (thêm CHECK) và R4 (đổi lớp xử lý lỗi) là thay đổi ngoài Blueprint/không cần thiết cho CT-01 → đề xuất từ chối. |
| Human đã phải đưa ra những quyết định nào? | Cần quyết định: R2 có tách task không; A3 (`doctorId` khi `anyDoctor=true`); câu chữ lỗi A4. |
| Code và Unit Tests đã đủ sẵn sàng để bàn giao sang QA chưa? | Đề xuất: sẵn sàng, kèm danh sách rủi ro mục 8. |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
