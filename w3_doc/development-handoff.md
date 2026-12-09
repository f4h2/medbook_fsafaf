# Bước 5 — Development Quality Gate: Development Handoff cho CT-01

## 1. Mục tiêu bước

Tổng hợp bằng chứng từ các artifact của Activity 1 để đánh giá CT-01 có đủ điều kiện chuyển sang QA hay không. AI chỉ đề xuất; Human ra quyết định cuối cùng.

## 2. Coding task đã thực hiện

**CT-01 — Đăng ký danh sách chờ (bệnh nhân)**: bảng `waiting_list` + `POST /api/waiting-list` (US-01, US-02; AC-01.1, 01.2, 01.3; BR-WL-01, BR-WL-02).

Codebase gốc: repo `NgDucLoc/medbook-speckit-hocvien`, thư mục `medbook/`, commit `5aec64c`.

Lịch sử commit cục bộ (không push):

| Commit | Nội dung |
| --- | --- |
| `7c2fdc8` | Baseline: code gốc + Specification tuần 2 + Spec-Kit (14/14 PASS) |
| `1fdfc1d` | `specs/001-waitlist/{spec,plan,tasks}.md` — tài liệu trước code |
| `c981e6d` | Mã nguồn + test CT-01 |
| `0d7f618` | Cập nhật `doc/` theo review (R1), đánh dấu tasks |

## 3. Các thành phần chính đã thay đổi

| Lớp | File |
| --- | --- |
| Database | `src/db/migrate.js` (bảng + 3 index), `src/db/seed.js` (truncate khi reset) |
| Repository | `src/repositories/waitingListRepository.js` (mới), `src/repositories/doctorRepository.js` (+2 hàm) |
| Service | `src/services/waitingListService.js` (mới) |
| Route | `src/routes/waitingList.routes.js` (mới), `server.js` (mount + trường `code` trong lỗi) |
| Hạ tầng | `src/errors.js` (tham số `errorCode` tùy chọn), `package.json` (script `test` chạy tuần tự) |
| Test | `tests/waitlist.test.js` (13 test mới) |
| Tài liệu | `doc/data-model.md`, `doc/prod.md`, `doc/backend-flows.md` |

## 4. Đánh giá 6 tiêu chí

| # | Tiêu chí | Đánh giá | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Coding task được thực hiện đúng phạm vi | **Đạt** | Chỉ 1 endpoint mới; không đụng `slots.status`, không có `reserved`/sweeper/ghép nối; `tests/api.test.js` không đổi; phụ trợ ngoài code nghiệp vụ (script `test`, trường `code`) đã khai báo trong `plan.md` và `development-context.md` |
| 2 | BR và AC liên quan đã được hiện thực | **Đạt** | AC-01.1 → test 15, 16; AC-01.2 → 17, 18, 19; AC-01.3 → 20, 21; BR-WL-01 → partial unique index + test 20–24; BR-WL-02 → 16, 17, 19 (`unit-test-report.md` mục 4) |
| 3 | Unit Tests đã được thực thi và đạt yêu cầu | **Đạt** | `npm test`: **27 tests · 27 pass · 0 fail** (14 cũ + 13 mới), chạy 3 lần ổn định; `npm run lint`: exit 0; mutation check xác nhận test đồng thời bắt được lỗi khi bỏ unique index |
| 4 | Code Review đã hoàn thành | **Đạt** (phía AI) | `review-report.md`: 8 issue (0 Critical, 2 Major, 6 Minor); R1 đã sửa, R2 từ chối có lý do; Human chưa xác nhận |
| 5 | Không còn Critical Issue chưa được xử lý | **Đạt** | Không có Critical. Major R2 là rủi ro có sẵn của hệ thống (error handler 500), ngoài phạm vi CT-01 |
| 6 | Hạn chế, giả định, rủi ro còn lại đã được ghi nhận | **Đạt** | A1–A6 (`coding-log.md` mục 6), mục [CẦN XÁC NHẬN] (`development-context.md` Q8), rủi ro (`review-report.md` mục 8) |

## 5. Tóm tắt những gì đã hoàn thành

- Phân rã feature thành 11 coding task, chọn CT-01, chạy `speckit-analyze` (1 CRITICAL ngoài phạm vi: service gọi service ở CT-06).
- Development Context trả lời đủ 8 câu hỏi, có căn cứ US/AC/BR cho từng mục.
- Hiện thực CT-01 theo `Route → Service → Repository`, SQL tham số hóa, migration idempotent (đã chạy `migrate()` 2 lần liên tiếp).
- 13 test hành vi, gồm test đồng thời 5 request.
- Review, sửa tài liệu lệch code, chạy lại test xanh.

## 6. Known Issues và rủi ro QA cần biết

| # | Nội dung | Ảnh hưởng tới QA |
| --- | --- | --- |
| K1 | Staff gọi `POST /api/waiting-list` nhận 403 (AC-01.4 thuộc CT-02) | Không test luồng staff/urgent ở đợt này |
| K2 | `priority` bệnh nhân gửi lên bị bỏ qua, luôn `normal` | Kỳ vọng đúng theo SEC 1.2 |
| K3 | `anyDoctor=true` kèm `doctorId` → lưu `doctorId = null` (A3 [CẦN XÁC NHẬN]) | Không coi là bug cho tới khi BA chốt |
| K4 | Câu chữ lỗi đầu vào là đề xuất của AI (A4 [CẦN XÁC NHẬN]) | QA kiểm mã HTTP, câu chữ có thể đổi |
| K5 | Lỗi 500 có thể lộ thông điệp DB (R2, rủi ro sẵn có) | Ghi nhận, không chặn |
| K6 | Chưa có UI và chưa có API xem/hủy lượt chờ | Kiểm thử qua API; dữ liệu kiểm tra bằng SQL |
| K7 | FK `patient_id → patients(id)` khác Blueprint (`users(id)`) (A1) | Ảnh hưởng nếu QA dùng `users.id` làm `patientId` |

## 7. Kết luận của AI

**Đề xuất: PASS – Ready for QA.**

Lý do: cả 6 tiêu chí đạt với bằng chứng chạy thật (27/27 test, lint sạch); không có Critical; các giả định và rủi ro đã được ghi rõ. Điều kiện kèm theo: nhóm cần xác nhận các mục [CẦN XÁC NHẬN] A1–A6 trước hoặc trong Activity 2; nếu A1/A2 thay đổi, phải quay lại Development.

## 8. Quyết định cuối cùng của Human

☐ **PASS – Ready for QA** ☐ **FAIL – Return to Development** — (chờ nhóm xác nhận)

## 9. Prompt đã dùng

> Bạn là Technical Lead của dự án MedBook. Dựa trên Task Plan, Development Context, Source Code và Coding Log, Unit Tests và Unit Test Report, Code Review Report của CT-01, hãy đánh giá mức độ sẵn sàng trước khi bàn giao sang QA. Với từng tiêu chí (1) đúng phạm vi, (2) BR/AC đã hiện thực, (3) Unit Tests đã thực thi và đạt, (4) Code Review đã hoàn thành, (5) không còn Critical Issue, (6) hạn chế/giả định/rủi ro đã ghi nhận — đánh giá Đạt/Chưa đạt và nêu bằng chứng. Tóm tắt những gì đã hoàn thành, rủi ro còn tồn tại, và đề xuất PASS – Ready for QA hoặc FAIL – Not Ready for QA. Chỉ đề xuất PASS khi đã chạy thật và toàn bộ test pass.

## 10. Human Review

| Câu hỏi checklist (WB-3) | Đề xuất của AI |
| --- | --- |
| Coding task có được thực hiện đúng phạm vi đã lựa chọn không? | Có (tiêu chí 1). |
| BR và AC liên quan đã được hiện thực chưa? | Có (tiêu chí 2). |
| Unit Tests đã được thực thi và đạt yêu cầu chưa? | Có — 27/27 PASS (tiêu chí 3). |
| Code Review đã hoàn thành chưa? | Phía AI đã xong; chờ Human duyệt quyết định R1–R8. |
| Có Critical Issue hoặc rủi ro nào ngăn cản bàn giao sang QA không? | Không có Critical; rủi ro K1–K7 không chặn. |
| Những hạn chế hoặc vấn đề nào QA cần biết trước khi kiểm thử? | Mục 6 (K1–K7). |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
