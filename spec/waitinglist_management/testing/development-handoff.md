# Bước 5 — Development Quality Gate: Development Handoff cho toàn bộ chức năng Danh sách chờ

> **Cập nhật 15/12/2026:** tài liệu đánh giá **toàn bộ** phần đã làm (CT-01 → CT-11, T031 → T040), không chỉ CT-01. Code review đã phủ toàn bộ phạm vi ngày 16/12/2026; kết luận ở mục 7.

## 1. Mục tiêu bước

Tổng hợp bằng chứng từ các artifact của Activity 1 để đánh giá chức năng có đủ điều kiện chuyển sang QA hay không. AI chỉ đề xuất; Human ra quyết định cuối cùng.

## 2. Phạm vi đã thực hiện

**Toàn bộ 11 coding task CT-01 → CT-11** (`task-plan.md`) và các task bổ sung **T031 → T040** (`specs/001-waitlist/tasks.md`): đăng ký, đăng ký hộ, xem và hủy lượt chờ, ghép nối tự động, chấp nhận/từ chối, thu hồi quá hạn, bác sĩ bận, giao diện bệnh nhân và nhân viên, khoảng đệm 30 phút, chấp nhận hộ, `desiredDate`, từ chối khi còn slot, `403` với `urgent`. Danh sách chi tiết: `coding-log.md` mục 3.

Codebase gốc: repo `NgDucLoc/medbook-speckit-hocvien`, thư mục `medbook/`, commit `5aec64c`. Lịch sử commit cục bộ của đợt CT-01 (không push):

| Commit | Nội dung |
| --- | --- |
| `7c2fdc8` | Baseline: code gốc + Specification tuần 2 + Spec-Kit (14/14 PASS) |
| `1fdfc1d` | `specs/001-waitlist/{spec,plan,tasks}.md` — tài liệu trước code |
| `c981e6d` | Mã nguồn + test CT-01 |
| `0d7f618` | Cập nhật `doc/` theo review (R1), đánh dấu tasks |

Các thay đổi sau CT-01 nằm trong working tree hoặc các commit mới hơn của repo này.

## 3. Các thành phần chính đã thay đổi

| Lớp | File |
| --- | --- |
| Database | `src/db/migrate.js` (bảng `waiting_list`, 4 index, mở rộng `slots.status`, các cột `created_by`, `accepted_by`, `desired_date`), `src/db/seed.js` |
| Domain | `src/domain/slotMatching.js` (ghép nối, đệm 30 phút) |
| Repository | `waitingListRepository.js`, `slotRepository.js`, `doctorRepository.js`, `patientRepository.js` |
| Service | `waitingListService.js`, `slotService.js`, `appointmentService.js` |
| Route, hạ tầng | `waitingList.routes.js`, `server.js`, `src/errors.js`, `src/config.js`, `package.json` |
| Worker | `src/workers/timeoutSweeper.js` |
| Giao diện | `public/index.html`, `public/js/main.js`, `views/waitingList.js`, `views/staff.js` |
| Test | `tests/matching.test.js` (41), `tests/waitlist.test.js` (31), `tests/api.test.js` (14, không đổi) |
| Tài liệu | `doc/*.md`, `specs/001-waitlist/*`, `specification/waitinglist_management/*` |

## 4. Đánh giá 6 tiêu chí

| # | Tiêu chí | Đánh giá | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Coding task được thực hiện đúng phạm vi | **Đạt** | CT-01 → CT-11 và T031 → T040 khớp `task-plan.md` và `tasks.md` (40/40 task tick); `tests/api.test.js` không đổi; ngoài phạm vi: Push/SMS (US-12 → 14), đăng nhập bác sĩ |
| 2 | BR và AC liên quan đã được hiện thực | **Đạt** | AC-01.1 → 03.5 cùng AC-01.6, 01.7 (week4) và BR-WL-01 → 13; bảng bao phủ ở `unit-test-report.md` mục 4 và `test-cases-tu-acceptance-criteria.md` |
| 3 | Unit Tests đã được thực thi và đạt yêu cầu | **Đạt, kèm lưu ý** | `npm test`: **92 tests · 92 pass · 0 fail** trên `postgres:16-alpine` (16/12/2026); `npm run lint`: exit 0. Lưu ý: chưa có test giao diện tự động |
| 4 | Code Review đã hoàn thành | **Đạt** | `review-report.md` đợt 1 (CT-01, R1 → R8) và đợt 2 ngày 16/12/2026 (phần còn lại, R9 → R19). Đợt 2 xác minh bằng đọc mã, chưa tái hiện từng issue bằng test |
| 5 | Không còn Critical Issue chưa được xử lý | **Đạt, kèm 1 Major còn mở** | Không có Critical. R9 (lượt chờ quá ngày chặn đăng ký lại) đã sửa ngày 16/12/2026 kèm 3 test. Còn Major R2 (lỗi 500 lộ thông điệp DB, có từ trước). D1 của `speckit-analyze` đã được tránh nhờ `domain/slotMatching.js` |
| 6 | Hạn chế, giả định, rủi ro còn lại đã được ghi nhận | **Đạt** | Mục 6 dưới đây, `coding-log.md` mục 6 và 7, `unit-test-report.md` mục 7, `review-report.md` mục 8 |

## 5. Tóm tắt những gì đã hoàn thành

- Phân rã feature thành 11 coding task, chạy `speckit-analyze`, làm CT-01 trước rồi toàn bộ các task còn lại.
- Hiện thực theo `Route → Service → Repository`, SQL tham số hóa, migration idempotent; ghép nối đặt ở module domain dùng chung.
- 92 test hành vi, gồm các test đồng thời: đăng ký trùng, chấp nhận đề xuất, staff và bệnh nhân cùng chấp nhận, tạo slot trùng giờ, hai slot cùng trống.
- Giao diện cho bệnh nhân và nhân viên; tài liệu `doc/`, `specs/` và `specification/` cập nhật theo mã nguồn.
- Nhóm đã chốt các điểm còn mở ngày 15/12/2026 (Q8 → Q17) và code đã theo các quyết định đó.

## 6. Known Issues và rủi ro QA cần biết

| # | Nội dung | Ảnh hưởng tới QA |
| --- | --- | --- |
| K1 | Staff đăng ký hộ được qua API và qua form "Đăng ký hộ" (CT-02, T038) | Test được cả hai đường |
| K2 | Bệnh nhân gửi `priority = urgent` bị từ chối `403 URGENT_NOT_ALLOWED` (trước 15/12/2026 bị ghi đè `normal`) | Đúng theo AC-01.7 và BR-WL-13 |
| K3 | `doctorId` gửi kèm `anyDoctor = true` bị bỏ qua (Q11, đã chốt) | Không phải bug |
| K4 | Câu chữ lỗi đã được duyệt (Q12) | Sai câu chữ thì tính là lỗi |
| K5 | `server.js` vẫn trả `error.message` cho lỗi 500 (R2, rủi ro sẵn có của hệ thống) | Ghi nhận, không chặn |
| K6 | Có giao diện cho bệnh nhân và nhân viên (CT-03, CT-04, CT-10, CT-11) | Test bằng giao diện: `huong-dan-test-so-sanh.md` mục 0 |
| K7 | `patient_id` trỏ `patients(id)` còn header `X-Demo-User-Id` là `users.id` (Q13, Q14, đã chốt) | Bảng đối chiếu ở `tai-khoan-test.md` |
| K8 | Đăng ký chờ khi chuyên khoa còn slot trống trong ngày muốn khám bị từ chối `409 SLOTS_AVAILABLE` (BR-WL-12) | Muốn tạo lượt chờ để thử thì phải chặn hết slot của chuyên khoa trước |
| K9 | Slot còn dưới 30 phút tới giờ khám không được ghép nhưng vẫn `available` (BR-WL-09) | |
| K10 | Đề xuất quá hạn được thu hồi theo chu kỳ 60 giây, nên lượt chờ có thể còn `notified` thêm tối đa khoảng 1 phút sau hạn; chấp nhận trong lúc đó vẫn bị từ chối (409) | |
| K11 | Nhân viên chấp nhận hộ được (nút "Nhận hộ"), `acceptedBy` lưu tài khoản đã bấm; từ chối hộ vẫn bị 403 (BR-WL-10) | |
| K12 | `desiredDate` bắt buộc; chỉ ghép slot đúng ngày. Lượt chờ cũ (`desired_date` rỗng) ghép mọi ngày. Lượt `waiting` đã qua ngày muốn khám được sweeper đóng thành `expired` (BR-WL-11, R9) | |
| K13 | `priority` không phải `normal`/`urgent` nhận `400` (cả bệnh nhân lẫn nhân viên) | |
| K14 | Chưa có API đổi mức ưu tiên sau khi tạo, chưa phân trang danh sách chờ | Ngoài phạm vi MVP |
| K15 | Chưa có test tự động cho giao diện, cho vòng lặp và hành vi khởi động của sweeper | Kiểm tra thủ công theo hướng dẫn |
| K16 | Lượt chờ quá ngày muốn khám bị đóng thành `expired` tối đa khoảng 60 giây sau nửa đêm theo giờ phòng khám; bệnh nhân không nhận thông báo riêng (R9 đã sửa) | Sau đó bệnh nhân đăng ký lại được chuyên khoa đó |
| K17 | Thứ tự ghép là `urgent` → bác sĩ chỉ định → FIFO (Q18). Đường sweeper ghép lượt còn sót (`matchPendingEntries`) duyệt theo lượt chờ nên chưa áp dụng bậc bác sĩ | Chỉ ảnh hưởng slot trống không đi qua luồng ghép chính (dữ liệu cũ) |

## 7. Kết luận của AI

**Đề xuất: PASS có điều kiện — chuyển QA được; còn một quyết định về R2.**

Lý do: tiêu chí 1 → 4 và 6 đạt với bằng chứng (92/92 test trên PostgreSQL 16, lint sạch, review hai đợt); tiêu chí 5 đạt vì không có Critical và R9 đã được sửa. Điều kiện: nhóm quyết định xử lý R2 (lỗi 500 trả nguyên thông điệp DB, có từ trước, ảnh hưởng 16 endpoint cũ) hoặc ghi nhận chấp nhận rủi ro. Các issue Minor R10 → R19 không chặn bàn giao.

## 8. Quyết định cuối cùng của Human

☐ **PASS – Ready for QA** ☐ **FAIL – Return to Development** — (chờ nhóm xác nhận)

## 9. Prompt đã dùng (đợt đầu, cho CT-01)

> Bạn là Technical Lead của dự án MedBook. Dựa trên Task Plan, Development Context, Source Code và Coding Log, Unit Tests và Unit Test Report, Code Review Report của CT-01, hãy đánh giá mức độ sẵn sàng trước khi bàn giao sang QA. Với từng tiêu chí (1) đúng phạm vi, (2) BR/AC đã hiện thực, (3) Unit Tests đã thực thi và đạt, (4) Code Review đã hoàn thành, (5) không còn Critical Issue, (6) hạn chế/giả định/rủi ro đã ghi nhận — đánh giá Đạt/Chưa đạt và nêu bằng chứng. Tóm tắt những gì đã hoàn thành, rủi ro còn tồn tại, và đề xuất PASS – Ready for QA hoặc FAIL – Not Ready for QA. Chỉ đề xuất PASS khi đã chạy thật và toàn bộ test pass.

## 10. Human Review

| Câu hỏi checklist (WB-3) | Đề xuất của AI |
| --- | --- |
| Coding task có được thực hiện đúng phạm vi đã lựa chọn không? | Có (tiêu chí 1): toàn bộ CT-01 → CT-11 và T031 → T040. |
| BR và AC liên quan đã được hiện thực chưa? | Có (tiêu chí 2). |
| Unit Tests đã được thực thi và đạt yêu cầu chưa? | Có — 92/92 PASS trên PostgreSQL 16 (tiêu chí 3); giao diện chưa có test tự động. |
| Code Review đã hoàn thành chưa? | Có: đợt 1 cho CT-01, đợt 2 (16/12/2026) cho phần còn lại; R9 đã sửa, còn R2 là Major chưa xử lý. |
| Có Critical Issue hoặc rủi ro nào ngăn cản bàn giao sang QA không? | Không có Critical; K1 → K17 không chặn. |
| Những hạn chế hoặc vấn đề nào QA cần biết trước khi kiểm thử? | Mục 6 (K1 → K17). |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
