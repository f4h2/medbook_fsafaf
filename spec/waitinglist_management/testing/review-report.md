# Bước 4 — AI-Assisted Code Review: Review Report (đợt 1: CT-01; đợt 2: phần còn lại)

> **Cập nhật 16/12/2026:** báo cáo gồm **hai đợt review**.
> - **Đợt 1 (mục 1 → 10):** CT-01, commit `c981e6d`, 27 test, issue R1 → R8. Giữ nguyên số liệu lúc đó.
> - **Đợt 2 (mục 11 → 18):** toàn bộ phần còn lại của chức năng (CT-02 → CT-11, T031 → T040), mã nguồn tại working tree ngày 16/12/2026 (86 test), issue R9 → R19.
>
> Đợt 2 đọc và đánh giá. Cùng ngày **R9 đã được sửa** (mục 16); các issue còn lại chưa xử lý.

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

## 11. Đợt 2 — Mục tiêu và phạm vi

Review phần mã của chức năng chưa được review ở đợt 1: đúng AC/BR, tranh chấp dữ liệu, bảo mật, độ tin cậy, khả năng bảo trì và độ phủ test. Không sửa mã trong đợt này.

**Đã đọc toàn bộ:** `src/domain/slotMatching.js`, `src/workers/timeoutSweeper.js`, `src/services/{waitingListService,slotService,appointmentService}.js`, `src/repositories/{waitingListRepository,slotRepository}.js`, `src/routes/waitingList.routes.js`, `server.js`, `src/errors.js`, `src/config.js`, phần `waiting_list` và `slots` trong `src/db/migrate.js`, `public/js/views/{waitingList,staff}.js`, và các hàm liên quan ở `public/js/{main,ui}.js`.

**Cách xác minh:** đọc mã và lần theo luồng khóa dòng. Riêng R9 đã được tái hiện và kiểm chứng bằng test sau khi sửa (3 test mới); các issue còn lại chưa tái hiện bằng test. Kết quả test hiện tại: 89/89 đạt trên `postgres:16-alpine` (16/12/2026).

## 12. Đợt 2 — Bảng issue

| ID | Vấn đề | Vị trí | Mức độ | Tác động | Đề xuất cải thiện |
| --- | --- | --- | --- | --- | --- |
| R9 (đã sửa 16/12/2026) | Lượt chờ có `desiredDate` đã qua không bao giờ được đóng. Ghép nối không chọn nó nữa, sweeper chỉ đóng lượt `notified`, nên nó nằm ở `waiting` mãi | `waitingListService.js` (`parseDesiredDate`, `matchPendingEntries`), `waitingListRepository.js` (`findOverdueForUpdate`, `listWaitingIdsInPriorityOrder`), index `uq_patient_active_waiting` | **Major** | Index chống trùng chỉ xét `status`, nên bệnh nhân không đăng ký lại được chuyên khoa đó (409 `ALREADY_IN_WAITING_LIST`) cho tới khi tự hủy; lễ tân thấy lượt "Đang chờ" vô hạn; sweeper quét ngày một nhiều | Sweeper đóng (`expired`) các lượt `waiting` có `desired_date` nhỏ hơn hôm nay theo `CLINIC_TIMEZONE`, kèm test |
| R10 | `PUT /api/slots/:id` đổi `startTime`/`endTime` không xét trạng thái slot. Slot đang `reserved` vẫn đổi giờ được | `slotService.js` (`updateSlot`, nhánh đổi giờ) | Minor | Giờ đề xuất đổi âm thầm; có thể trùng lịch của người đang giữ đề xuất hoặc rơi vào khoảng đệm 30 phút | Chặn đổi giờ khi slot `reserved`, hoặc coi như hủy đề xuất giống BR-WL-08 |
| R11 | Giao diện bệnh nhân nhớ lượt đã báo bằng `seenOffers` theo id lượt chờ. Sau BR-WL-08 cùng lượt đó nhận đề xuất mới nhưng không có toast và thông báo trình duyệt | `waitingList.js` (`renderOfferBanner`) | Minor | Banner vẫn hiện, chỉ mất thông báo bật lên | Khóa theo `${id}:${reservedSlotId}` |
| R12 | Nút Chấp nhận, Từ chối, Nhận hộ không bị khóa khi đang gửi | `ui.js` (`onClick`), `waitingList.js` (`respondOffer`) | Minor | Bấm đúp: lần hai trả 409 và ô kết quả báo "Bị từ chối" dù lần đầu thành công | Khóa nút trong lúc chờ phản hồi |
| R13 | Chấp nhận đề xuất không kiểm tra trùng giờ với lịch bệnh nhân đặt trực tiếp trong lúc đang giữ đề xuất. BR-WL-04 chỉ áp lúc ghép | `waitingListService.js` (`acceptOffer`), `appointmentService.js` | Minor | Bệnh nhân có thể có hai lịch cùng giờ. `bookAppointment` gốc cũng không kiểm tra, nên đây là hạn chế sẵn có | Kiểm tra trùng giờ khi đặt trực tiếp và khi chấp nhận, hoặc ghi nhận là chấp nhận rủi ro |
| R14 | Mỗi 60 giây sweeper mở một transaction cho từng lượt `waiting` | `waitingListService.js` (`matchPendingEntries`) | Minor | Chi phí tăng theo số lượt chờ; không đáng kể ở quy mô demo | Chỉ xét lượt có slot trống cùng chuyên khoa, hoặc gộp truy vấn |
| R15 | `lockDoctor` dùng `FOR UPDATE` trên bảng `doctors` | `slotRepository.js` | Minor | Xung đột với khóa `FOR KEY SHARE` của khóa ngoại (`slots`, `waiting_list` tham chiếu bác sĩ): đăng ký chờ chỉ định bác sĩ có thể chờ ngắn khi lễ tân đang tạo slot | Dùng `FOR NO KEY UPDATE` |
| R16 | Hàm `withTransaction` lặp ở hai service; `cancelWaitingList`, `appointmentService` tự viết `begin/commit/rollback` | `waitingListService.js`, `slotService.js`, `appointmentService.js` | Minor | Khó bảo trì; dễ quên `rollback` khi thêm luồng | Gom về một tiện ích dùng chung |
| R17 | Migration chạy `drop constraint` và `add constraint slots_status_check` mỗi lần server khởi động | `migrate.js` | Minor | Mỗi lần khởi động lấy khóa độc quyền trên `slots` và quét lại bảng; hai bản server khởi động cùng lúc có thể đụng nhau | Chỉ đổi khi ràng buộc hiện có chưa chứa `reserved` |
| R18 | Form đăng ký hộ lấy bệnh nhân từ `/api/demo-users`; danh sách chờ của nhân viên không phân trang | `staff.js`, `waitingListService.js` | Minor | Chỉ dùng được ở bản demo; trả toàn bộ lượt chờ | Cần endpoint tìm bệnh nhân và phân trang khi đưa vào thực tế |
| R19 | Test chưa phủ một số nhánh (mục 14) | `tests/` | Minor | Các nhánh này chỉ được đảm bảo bằng đọc mã | Bổ sung test theo mục 14 |

**Vẫn còn từ đợt 1:** R2 (lỗi 500 trả nguyên `error.message`) vẫn ở `server.js`. Từ khi có thêm 5 endpoint danh sách chờ và luồng ghép nối trong transaction, lỗi DB bất ngờ có nhiều đường để lộ hơn; R2 nên được xử lý toàn hệ thống. R4 (service đọc mã lỗi PostgreSQL) và R7 (không có CHECK `any_doctor` hoặc `doctor_id`) không đổi. R3 và R5 đã chốt (Q11, Q12). R8 (`updated_at`) đã được xử lý: mọi chuyển trạng thái đều cập nhật `updated_at`.

Không phát hiện issue **Critical**.

## 13. Đợt 2 — Các điểm đã kiểm tra và đạt

| Chủ đề | Kết quả |
| --- | --- |
| **Thứ tự khóa dòng (deadlock)** | Mọi luồng chuyển trạng thái khóa lượt chờ trước rồi mới khóa slot: chấp nhận, từ chối, hủy, quét quá hạn, chặn slot (`updateSlot`). Các luồng khóa slot trước (hủy lịch, tạo slot) chỉ lấy lượt chờ bằng `SKIP LOCKED`, không bao giờ chờ nên không tạo vòng khóa |
| **Tranh chấp chấp nhận / quá hạn** | Chấp nhận kiểm tra lại `status`, `offer_valid` và trạng thái slot sau khi khóa; sweeper dùng `SKIP LOCKED`; bên đến sau thấy trạng thái mới và nhận 409 |
| **Một slot chỉ đề xuất cho một người** | Chọn ứng viên bằng `FOR UPDATE SKIP LOCKED` và có `uq_waiting_reserved_slot` làm lớp phòng thủ cuối |
| **Quyền sở hữu** | Bệnh nhân luôn lấy `patient_id` từ `req.user`; xem, hủy, chấp nhận, từ chối lượt người khác đều trả 404 (không lộ sự tồn tại). Từ chối hộ vẫn chỉ dành cho bệnh nhân |
| **Phân quyền route** | Mỗi route có `demoAuth` và `requireRole` đúng vai trò; danh sách chờ toàn bộ chỉ cho staff |
| **SQL** | Tham số hóa toàn bộ. Điểm duy nhất nối chuỗi là `CLINIC_TIMEZONE` (cấu hình máy chủ, đã kiểm tra định dạng bằng regex ở `config.js`) |
| **XSS ở giao diện** | Mọi giá trị động trong `waitingList.js` và `staff.js` đều qua `escapeHtml`; chỉ các giá trị số hoặc hằng được chèn trực tiếp |
| **Đệm 30 phút và múi giờ** | `has_lead_time` và bộ lọc slot so sánh theo giờ phòng khám; BR-WL-12 dùng đệm 0 nên slot sắp bắt đầu vẫn buộc đặt trực tiếp, nhất quán với BR-WL-09 |
| **Nhả slot** | Từ chối, hủy, quá hạn đều nhả slot rồi ghép ngay cho người kế tiếp trong cùng transaction; staff chặn slot đang giữ thì hoàn trả lượt về `waiting` với `urgent` (BR-WL-08) |
| **Thời hạn đề xuất** | Hạn lưu ở DB (`expires_at`), tính theo giờ máy chủ; khởi động lại không mất; sweeper quét ngay lúc khởi động |
| **Phân lớp** | Route → Service → Repository; ghép nối dùng chung ở module miền, service không gọi service khác |

## 14. Đợt 2 — Test chưa phủ (R19)

| Nhánh | Ghi chú |
| --- | --- |
| Lượt `waiting` có `desiredDate` đã qua (R9) | Chưa có test vì hành vi chưa được định nghĩa |
| Đổi giờ slot đang `reserved` (R10) | Không có test |
| Vòng lặp sweeper theo chu kỳ và quét khi khởi động | Test gọi trực tiếp `expireOverdueOffers` và `matchPendingEntries` |
| Chấp nhận đúng lúc sweeper đang thu hồi cùng đề xuất | Chỉ có test đồng thời giữa nhiều lần chấp nhận |
| Trùng giờ khi chấp nhận với lịch đặt trực tiếp (R13) | Không có test |
| Giao diện (form, banner, nút) | Không có test tự động |

## 15. Đợt 2 — Human Decision (đề xuất của AI — chờ nhóm xác nhận)

| ID | Đề xuất xử lý | Lý do |
| --- | --- | --- |
| R9 | **Đã sửa 16/12/2026** | Major, sửa nhỏ, không đổi AC; có 3 test |
| R2 | Quyết định có tách task toàn hệ thống không | Đã nêu ở đợt 1; ảnh hưởng 16 endpoint cũ |
| R10, R11, R12 | Nên sửa khi có thời gian | Minor, sửa nhỏ, cải thiện độ đúng và trải nghiệm |
| R13 | Hoãn, ghi nhận là hạn chế sẵn có | Cần quyết định nghiệp vụ cho cả đặt lịch trực tiếp |
| R14, R15, R16, R17, R18 | Hoãn | Minor, không ảnh hưởng đúng sai ở quy mô demo |
| R19 | Đã bổ sung phần R9; các nhánh còn lại để sau | Đóng một phần khoảng trống kiểm chứng |

## 16. Đợt 2 — Các issue đã xử lý và chưa xử lý

**Đã xử lý R9** (16/12/2026):

| Thay đổi | Vị trí |
| --- | --- |
| Hàm `expireStaleWaiting`: một câu `UPDATE` đóng thành `expired` các lượt `waiting` có `desired_date` nhỏ hơn hôm nay theo `CLINIC_TIMEZONE`; không đụng lượt `notified` hay lượt cũ không có ngày | `src/repositories/waitingListRepository.js` |
| Hàm `expireStaleWaitingEntries` | `src/services/waitingListService.js` |
| Sweeper gọi hàm này mỗi lần quét, sau khi thu hồi đề xuất quá hạn và trước khi ghép lượt còn sót | `src/workers/timeoutSweeper.js` |
| 3 test: đóng đúng lượt (giữ lượt hôm nay và lượt không ngày); đăng ký lại được sau khi đóng (trước đó 409 `ALREADY_IN_WAITING_LIST`); đề xuất đang mở không bị đóng | `tests/matching.test.js` (#56 → #58) |

Kết quả chạy lại: `npm test` **89 tests · 89 pass · 0 fail** trên `postgres:16-alpine` (container tạm, cổng riêng, đã xóa sau khi chạy); `npm run lint` exit 0.

**Chưa xử lý:** R2 và R10 → R19 (trừ phần R9 của R19).

## 17. Đợt 2 — Rủi ro còn lại

- Bệnh nhân không nhận thông báo khi lượt quá ngày bị đóng (sau khi sửa R9).
- R2: lỗi 500 có thể lộ thông điệp PostgreSQL.
- Các issue đợt 2 còn lại (trừ R9) được xác minh bằng đọc mã, chưa tái hiện bằng test.

## 18. Đợt 2 — Human Review

| Câu hỏi checklist (WB-3) | Đề xuất của AI |
| --- | --- |
| AI phát hiện được vấn đề nào có giá trị nhất? | R9 (lượt chờ quá ngày không đóng, chặn đăng ký lại; đã sửa) và R2 (lộ lỗi DB). |
| Có đề xuất nào của AI không phù hợp? | R15 và R17 phụ thuộc cách vận hành thật, không cần sửa cho bản demo. |
| Human đã phải đưa ra những quyết định nào? | R2 có tách task không; R13 coi là hạn chế hay sửa. (R9 đã sửa.) |
| Code và Unit Tests đã đủ sẵn sàng để bàn giao sang QA chưa? | Đủ: không có Critical; R9 đã sửa; còn R2 (Major, có từ trước) cần nhóm quyết định. |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
