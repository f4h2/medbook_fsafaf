# Bước 2 — AI-Assisted Coding: Coding Log cho toàn bộ chức năng Danh sách chờ (CT-01 → CT-11 và T031 → T040)

> **Cập nhật 15/12/2026:** tài liệu mô tả **toàn bộ** phần đã hiện thực, không chỉ CT-01. Bản ghi riêng của đợt CT-01 (27 test) nằm ở mục 10 và 11. Số liệu hiện tại: 92 test, 92 pass.

## 1. Mục tiêu bước

Hiện thực chức năng Dynamic Appointment Rescheduling & Waiting List Management trên MedBook theo `task-plan.md` (11 coding task CT-01 → CT-11) và các task bổ sung T031 → T040 của `specs/001-waitlist/tasks.md`, theo đúng phân lớp `Route → Service → Repository`, SQL tham số hóa, migration idempotent, thông báo lỗi tiếng Việt, không thêm dependency runtime.

## 2. Nguồn và cách làm

- Codebase gốc: `NgDucLoc/medbook-speckit-hocvien` (`medbook/`, commit `5aec64c`), baseline cục bộ `7c2fdc8` (14/14 test).
- Đợt 1 (02/12/2026): CT-01, lúc đó 27 test. Commit `c981e6d feat(CT-01): ...`.
- Các đợt sau: CT-02 → CT-11, rồi T031 → T035 sau lần chạy thử ngày 09/12/2026, rồi T036 → T040 ngày 15/12/2026 theo quyết định của nhóm (`RequirementClarificationLog.md` Q8 – Q17) và theo week4.
- Quy tắc kiến trúc: ghép nối nằm ở `src/domain/slotMatching.js` (module dùng chung, chạy trong transaction của nơi gọi) nên service không gọi service khác (constitution III, xử lý phát hiện D1 của `speckit-analyze`).

## 3. Coding task đã thực hiện

| Task | Nội dung | Thành phần chính | Spec |
| --- | --- | --- | --- |
| CT-01 | Bảng `waiting_list`, `POST /api/waiting-list` cho bệnh nhân | `migrate.js`, `waitingListRepository.create`, `waitingListService.registerWaitingList` | US-01, US-02; AC-01.1 → 01.3; BR-WL-01, 02 |
| CT-02 | Staff đăng ký hộ, chọn `normal`/`urgent`, lưu `created_by` | `resolveRegistrant`, `patientRepository.findById`, cột `created_by` | US-07; AC-01.4 |
| CT-03 | `GET /api/waiting-list/my` kèm đề xuất và thời gian còn lại | `waitingListRepository.listByPatient` | US-03 |
| CT-04 | `DELETE /api/waiting-list/:id` (transaction, `FOR UPDATE`) | `waitingListService.cancelWaitingList` | AC-01.5; BR-WL-07 |
| CT-05 | `slots.status` thêm `reserved`, `unavailable`; `uq_waiting_reserved_slot`; seed chạy lại không xóa trạng thái do hệ thống đặt | `migrate.js`, `seed.js`, `slotService.js` | BR-WL-05 |
| CT-06 | Ghép nối 3 tầng, tạm giữ 15 phút, bỏ qua người trùng lịch | `src/domain/slotMatching.js`, `waitingListRepository.findMatchCandidate` (`FOR UPDATE SKIP LOCKED`) | AC-02.1 → 02.4; BR-WL-03, 04, 05 |
| CT-07 | `POST /api/waiting-list/:id/accept` và `/decline` | `waitingListService.acceptOffer`, `declineOffer` | AC-03.1, 03.2, 03.5; BR-WL-05, 06 |
| CT-08 | Thu hồi đề xuất quá hạn mỗi 60 giây và lúc khởi động | `src/workers/timeoutSweeper.js`, `expireOverdueOffers`, `matchPendingEntries` | AC-03.3; BR-WL-06 |
| CT-09 | Nhân viên hủy slot đang `reserved` (bác sĩ bận): hoàn trả lượt chờ về `waiting` với `urgent` | `slotService.updateSlot`, `waitingListRepository.restoreToWaiting` | AC-03.4; BR-WL-08 |
| CT-10 | `GET /api/waiting-list` cho staff, lọc và sắp xếp | `waitingListRepository.listForStaff` | US-08 |
| CT-11 | Giao diện bệnh nhân (form, banner đề xuất) và nhân viên (danh sách chờ) | `public/index.html`, `public/js/views/waitingList.js`, `staff.js`, `main.js` | US-01, 03, 08 |
| T031 | Ghép theo lượt chờ khi đăng ký và khi hoàn trả; từ 15/12/2026 chỉ còn là lớp bảo vệ (Q16) | `slotMatching.matchEntry` | Sau lần chạy thử 09/12/2026 |
| T032 | "Slot còn ở tương lai" tính theo `CLINIC_TIMEZONE` | `src/config.js` | |
| T033, T034 | Banner đề xuất tự làm mới 15 giây; màn hình lễ tân ẩn lịch đã hủy, có khung "Danh sách chờ" | `public/js/*` | US-03, 08 |
| T035 | Chặn hai slot chồng giờ của cùng một bác sĩ | `slotRepository.lockDoctor`, `findOverlapping` | |
| T036 | Staff chấp nhận hộ, lưu `accepted_by`; nút "Nhận hộ" | `waitingListService.acceptOffer`, `markAccepted`, `staff.js` | BR-WL-10; Q10 |
| T037 | Chỉ ghép slot còn cách giờ khám ít nhất 30 phút | `MIN_LEAD_MINUTES` trong `slotMatching.js` | BR-WL-09; Q9 |
| T038 | Form "Đăng ký hộ" cho nhân viên | `index.html`, `staff.js` | AC-01.4 |
| T039 | `desiredDate` bắt buộc, chỉ ghép slot đúng ngày | `parseDesiredDate`, cột `desired_date`, `findMatchCandidate`, `findAvailableForEntry`, hai form | BR-WL-11; Q15; week4 AC-01.8 |
| T040 | Còn slot trống thì từ chối `409 SLOTS_AVAILABLE`; bệnh nhân gửi `urgent` thì `403` | `slotRepository.existsAvailableForEntry`, `resolveRegistrant` | BR-WL-12, 13; Q16, Q17; week4 AC-01.6, 01.7 |
| R9 | Sweeper đóng (`expired`) lượt `waiting` có `desiredDate` đã qua theo giờ phòng khám, để lượt đó không chặn đăng ký lại (kết quả review 16/12/2026) | `waitingListRepository.expireStaleWaiting`, `waitingListService.expireStaleWaitingEntries`, `timeoutSweeper.js` | BR-WL-11, BR-WL-01 |

## 4. File / thành phần đã thay đổi

| Lớp | File | Thay đổi |
| --- | --- | --- |
| Database | `src/db/migrate.js` | Bảng `waiting_list` (cột `reserved_slot_id`, `notified_at`, `expires_at`, `created_by`, `accepted_by`, `desired_date`), index `idx_waiting_list_matching`, `idx_waiting_list_timeout`, `uq_patient_active_waiting`, `uq_waiting_reserved_slot`; CHECK của `slots.status` thêm `reserved`, `unavailable`. Mọi thay đổi idempotent |
| | `src/db/seed.js` | Truncate `waiting_list` khi reset; chạy lại không xóa slot `reserved`/`unavailable`; dữ liệu mẫu có lượt chờ |
| Cấu hình, lỗi | `src/config.js`, `src/errors.js`, `server.js` | `CLINIC_TIMEZONE`; `httpError(status, message, errorCode?)`; trường `code` trong JSON lỗi; mount router; khởi động sweeper |
| Domain | `src/domain/slotMatching.js` | `matchSlot`, `matchEntry`, `OFFER_MINUTES` (15), `MIN_LEAD_MINUTES` (30) |
| Repository | `waitingListRepository.js` | `create`, `findDetailedById`, `listByPatient`, `listForStaff`, `findForUpdate`, `updateStatus`, `findMatchCandidate`, `findWaitingForMatch`, `listWaitingIdsInPriorityOrder`, `markNotified`, `markAccepted`, `restoreToWaiting`, `findOverdueForUpdate`, `findNotifiedBySlotForUpdate` |
| | `slotRepository.js` | `findForMatching`, `findAvailableForEntry`, `existsAvailableForEntry`, `releaseReserved`, `lockDoctor`, `findOverlapping`, `insertSlot`, `updateTimes` |
| | `doctorRepository.js`, `patientRepository.js` | `findSpecializationById`, `findDoctorById`; `findById` |
| Service | `waitingListService.js` | `registerWaitingList`, `listMyWaitingList`, `listWaitingListForStaff`, `cancelWaitingList`, `acceptOffer`, `declineOffer`, `expireOverdueOffers`, `matchPendingEntries` |
| | `slotService.js`, `appointmentService.js` | Kích hoạt ghép nối khi slot trống; hủy đề xuất khi staff chặn slot; chặn slot trùng giờ |
| Route | `waitingList.routes.js` | 6 endpoint (xem `api-specification.md`) |
| Worker | `src/workers/timeoutSweeper.js` | Quét mỗi 60 giây, bỏ qua lượt quét chồng nhau |
| Giao diện | `public/index.html`, `public/js/main.js`, `views/waitingList.js`, `views/staff.js` | Form và banner của bệnh nhân; danh sách chờ, "Nhận hộ", "Hủy hộ", form "Đăng ký hộ" của nhân viên |
| Test | `tests/matching.test.js`, `tests/waitlist.test.js` (+ `api.test.js` gốc) | 92 test, xem `unit-test-report.md` |
| Hạ tầng | `package.json` | Script `test` chạy tuần tự (`--test-concurrency=1`); không thêm dependency |
| Tài liệu | `doc/data-model.md`, `doc/prod.md`, `doc/backend-flows.md`, `specs/001-waitlist/*` | Cập nhật theo mã nguồn (constitution VII) |

`tests/api.test.js` không bị sửa; 16 endpoint cũ giữ nguyên hành vi.

## 5. Business Rules đã hiện thực

| Rule | Cách hiện thực | Vị trí |
| --- | --- | --- |
| BR-WL-01 | Không pre-check; `insert` trực tiếp, partial unique index `uq_patient_active_waiting` chặn trùng, kể cả khi gửi đồng thời; service bắt lỗi `23505` → `409 ALREADY_IN_WAITING_LIST` | `migrate.js`, `waitingListService.js` |
| BR-WL-02 | `anyDoctor` mặc định `true`; `false` bắt buộc `doctorId` thuộc đúng chuyên khoa; `doctorId` gửi kèm `anyDoctor = true` bị bỏ qua (Q11) | `waitingListService.js` |
| BR-WL-03 | Thứ tự `urgent` → khớp bác sĩ chỉ định → FIFO (`created_at`) (Q18, 16/12/2026) | `findMatchCandidate` |
| BR-WL-04 | Bỏ qua người đã có lịch `booked`/`confirmed` hoặc đang có đề xuất trùng giờ | `findMatchCandidate`, `findAvailableForEntry` |
| BR-WL-05 | Slot `reserved` 15 phút, `uq_waiting_reserved_slot`, không hiện công khai, không đặt trực tiếp được | `slotMatching.js`, `migrate.js`, `slotService.js` |
| BR-WL-06 | Từ chối hoặc quá hạn: đóng lượt, nhả slot, ghép ngay cho người kế tiếp; sweeper thu hồi quá hạn | `declineOffer`, `expireOverdueOffers`, `timeoutSweeper.js` |
| BR-WL-07 | Bệnh nhân chỉ hủy lượt của mình (404 với lượt người khác); staff hủy hộ; hủy lượt `notified` nhả slot | `cancelWaitingList` |
| BR-WL-08 | Staff chặn slot `reserved`: lượt chờ về `waiting` với `urgent` | `slotService.updateSlot`, `restoreToWaiting` |
| BR-WL-09 | Chỉ ghép slot còn cách giờ khám ít nhất 30 phút (theo `CLINIC_TIMEZONE`); slot cận giờ vẫn `available` | `MIN_LEAD_MINUTES` |
| BR-WL-10 | Staff được chấp nhận hộ (lưu `accepted_by`); từ chối hộ vẫn 403 | `acceptOffer`, `markAccepted` |
| BR-WL-11 | `desiredDate` bắt buộc (`YYYY-MM-DD`, không ở quá khứ); chỉ ghép slot đúng ngày; lượt cũ rỗng ngày thì ghép mọi ngày | `parseDesiredDate`, hai truy vấn ghép |
| BR-WL-12 | Còn slot `available` chưa qua giờ trong ngày muốn khám thì `409 SLOTS_AVAILABLE` | `existsAvailableForEntry` |
| BR-WL-13 | Bệnh nhân gửi `urgent` → `403 URGENT_NOT_ALLOWED`; `normal`/bỏ trống → `normal`; giá trị lạ → 400 | `resolveRegistrant` |
| Sở hữu dữ liệu | `patient_id` của bệnh nhân lấy từ `req.user.patientId`, không lấy từ body | `waitingList.routes.js` |

## 6. Giả định và quyết định

| # | Giả định ban đầu (CT-01) | Trạng thái |
| --- | --- | --- |
| A1 | `patient_id` tham chiếu `patients(id)` (thiết kế ghi `users(id)`) | Đã chốt 15/12/2026: giữ `patients(id)` (Q13); `Step4` đã sửa theo |
| A2 | Lỗi giữ dạng `{ error: "..." }` + thêm `code` | Đã chốt 15/12/2026: giữ (Q14) |
| A3 | `anyDoctor = true` thì bỏ qua `doctorId` gửi kèm | Đã chốt 15/12/2026 (Q11) |
| A4 | Câu chữ và mã lỗi đầu vào do AI đề xuất | Đã duyệt 15/12/2026 (Q12); thêm lỗi của staff, của `desiredDate`, `SLOTS_AVAILABLE`, `URGENT_NOT_ALLOWED` |
| A5 | Không chặn đăng ký khi còn slot | Đổi ngày 09/12/2026 thành "đề xuất ngay" (T031), rồi **từ chối `409`** ngày 15/12/2026 (Q16, BR-WL-12) |
| A6 | Staff gọi endpoint đăng ký nhận 403 cho tới CT-02 | Hết hiệu lực: staff đăng ký hộ được từ CT-02 |

Các quyết định còn lại của nhóm ngày 15/12/2026: khoảng đệm 30 phút (Q9), nhân viên chấp nhận hộ (Q10), không phạt khi từ chối nhiều lần (Q8), `desiredDate` bắt buộc (Q15), bệnh nhân gửi `urgent` bị 403 (Q17). Chi tiết: `RequirementClarificationLog.md`.

## 7. Nội dung chưa hiện thực

- API đổi mức ưu tiên sau khi đã tạo lượt chờ.
- Phân trang cho `GET /api/waiting-list`.
- Lượt chờ quá ngày muốn khám được sweeper đóng thành `expired` mỗi 60 giây (R9); chưa có thông báo cho bệnh nhân khi lượt bị đóng.
- Thông báo ngoài trình duyệt (Push, SMS, email; US-12 → US-14 đã bị loại khỏi backlog).
- Đăng nhập cho bác sĩ: hệ thống chỉ có vai trò `patient` và `staff`.

## 8. Kết quả chạy

- `npm test` ngày 16/12/2026: **92 test, 92 pass, 0 fail** (14 gốc + 47 trong `tests/matching.test.js` + 31 trong `tests/waitlist.test.js`), chạy trên `postgres:16-alpine` (container tạm, cổng riêng).
- `npm run lint`: không có lỗi.
- `migrate()` chạy nhiều lần liên tiếp và `seed()` không reset đều idempotent.
- Giao diện đã được kiểm tra thủ công trên trình duyệt cho nút "Nhận hộ" và form "Đăng ký hộ"; chưa có test tự động cho giao diện.

## 9. Lịch sử số liệu test

| Mốc | Số test | Ghi chú |
| --- | --- | --- |
| Baseline | 14 | Code gốc |
| Sau CT-01 | 27 | 14 + 13 (`waitlist.test.js`) |
| Trước các quyết định 15/12/2026 | 70 | CT-01 → CT-11, T031 → T035 |
| Sau T036 → T038 | 77 | Chấp nhận hộ, đệm 30 phút |
| Sau T039 | 83 | `desiredDate` |
| Sau T040 | 86 | Từ chối khi còn slot, `403` với `urgent` |
| Sau R9 (16/12/2026) | 89 | Đóng lượt chờ quá ngày muốn khám |
| Sau Q18 (16/12/2026) | 92 | Bác sĩ chỉ định đứng trước FIFO |

## 10. Prompt đã dùng (đợt đầu, cho CT-01)

> Bạn là một Senior Full-Stack Software Engineer đang hiện thực hóa coding task CT-01 của chức năng Dynamic Appointment Rescheduling & Waiting List Management trên MedBook. Dựa trên Development Context (`Day03/activity1-development/development-context.md`), Existing Source Code và Coding Standards (constitution), hãy hiện thực coding task. Trước khi sinh mã, tóm tắt thành phần thay đổi/tái sử dụng, Business Rules sẽ hiện thực, giả định cần Human xác nhận. Sau đó sinh mã, tóm tắt thay đổi, liệt kê nội dung chưa hiện thực. Không mở rộng phạm vi ngoài Development Context. Tuân thủ Route → Service → Repository, SQL tham số hóa, migration idempotent, lỗi tiếng Việt, không thêm dependency.

## 11. Human Review (đợt đầu, cho CT-01)

| Câu hỏi checklist (WB-3) | Đề xuất của AI |
| --- | --- |
| Coding task đã được hiện thực đầy đủ chưa? | Đủ cho AC-01.1, 01.2, 01.3 và BR-WL-01/02 trong phạm vi CT-01. |
| AI có tái sử dụng đúng các thành phần hiện có không? | Có — middleware, validate, httpError, pool, mẫu route/repository. |
| BR và AC đã được hiện thực đúng chưa? | Đề xuất: đúng; BR-WL-01 dựa trên unique index nên đúng cả khi đồng thời. |
| AI có giả định hoặc thay đổi nào ngoài Development Context không? | Có thay đổi phụ trợ đã báo trước: script `test`, trường `code` trong JSON lỗi. Giả định A1–A6 cần duyệt. |
| Mã nguồn đã sẵn sàng chuyển sang Unit Testing chưa? | Đề xuất: sẵn sàng. |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)

