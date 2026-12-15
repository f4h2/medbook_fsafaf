# MedBook · Waiting List Management — Slide trình bày (10 trang)

Chức năng: **Dynamic Appointment Rescheduling & Waiting List Management** (MedBook)
Trình tự: **Requirement → User Story → Acceptance Criteria & Business Rules → Kiến trúc → Kế hoạch → Code → Kiểm thử → Review & Quality Gate → Tổng kết & Bàn giao QA**
10 slide · thời lượng trình bày khoảng 6–7 phút · cập nhật theo trạng thái mới nhất (16/12/2026: hoàn thành CT-01 → CT-11, T031 → T040, R9; 89/89 test PASS).

---

## Slide 1 — Phát triển chức năng Danh sách chờ cho MedBook
<!-- layout: title -->

**Dynamic Appointment Rescheduling & Waiting List Management**
Trình tự End-to-End: Requirement → User Story → AC & BR → Kiến trúc → Code → Kiểm thử → Review & Quality Gate

**Speaking note (~20 giây):**
Chào thầy và các bạn. Hôm nay nhóm xin trình bày toàn bộ quá trình xây dựng chức năng Quản lý Danh sách chờ và Tự động ghép lịch (Waiting List Management) cho hệ thống MedBook. Bài trình bày gồm 10 slide, đi theo đúng trình tự từ bài toán và yêu cầu nghiệp vụ, chuyển sang User Story, Acceptance Criteria, thiết kế kiến trúc, phân rã task, hiện thực mã nguồn, kiểm thử, review và bàn giao QA.

---

## Slide 2 — Yêu cầu nghiệp vụ & Bài toán (Requirement)
<!-- layout: two-col -->

### Vấn đề & Nỗi đau hiện tại
- Hệ thống đặt lịch tĩnh: khi hết slot trống, bệnh nhân phải tự canh lịch thủ công; khi có người hủy lịch đột xuất, slot bị bỏ trống (~15–20%).
- Nhân viên y tế phải rà sổ và gọi điện từng bệnh nhân, tốn thời gian và dễ sai sót.
- Ca bệnh khẩn cấp không có cơ chế ưu tiên tiếp cận lịch trống sớm.

### Mục tiêu, Phạm vi & Ràng buộc
- **Mục tiêu:** Tự động ghép nối `< 2 giây`, giảm slot trống `< 3%`, tiết kiệm ~80% công điều phối, 0% đặt trùng chỗ.
- **In Scope:** Đăng ký chờ theo khoa/bác sĩ/ngày; ưu tiên 3 tầng; giữ chỗ 15 phút (`reserved`); chấp nhận/từ chối/tự thu hồi; hỗ trợ nhân viên đăng ký & nhận hộ.
- **Ràng buộc (Constitution):** Node.js 20, Express 4, PostgreSQL 16 (100% Raw SQL, không ORM), không thêm Redis/RabbitMQ, bảo toàn 16 API và 14 test gốc.

**Speaking note (~40 giây):**
Xuất phát từ bài toán thực tế tại phòng khám: khi bệnh nhân hủy lịch đột xuất, khung giờ bị bỏ trống trong khi nhiều người khác vẫn đang chờ. Mục tiêu của chức năng mới là tự động hóa 100% việc lấp đầy slot trống trong dưới 2 giây, giảm tỷ lệ slot lãng phí xuống dưới 3% và không để xảy ra đặt trùng chỗ. Đồng thời giải pháp phải tuân thủ hiến pháp dự án: dùng thuần Node.js, Express, PostgreSQL với Raw SQL, không thêm dependency ngoài và giữ nguyên 16 API cũ.

---

## Slide 3 — User Stories (11 US theo 3 nhóm người dùng)
<!-- layout: three-cards -->

### Bệnh nhân (`US-01` → `US-04`)
- **US-01:** Đăng ký danh sách chờ theo chuyên khoa và ngày muốn khám khi hết slot trống.
- **US-02:** Chọn bất kỳ bác sĩ cùng khoa (mặc định) hoặc chỉ định đúng bác sĩ quen.
- **US-03:** Nhận đề xuất slot kèm đếm ngược 15 phút để Chấp nhận hoặc Từ chối.
- **US-04:** Chủ động hủy lượt chờ của chính mình khi không còn nhu cầu.

### Nhân viên y tế (`US-05` → `US-08`)
- **US-05:** Hệ thống tự động lấp đầy slot trống (cách giờ khám ≥ 30 phút).
- **US-06:** Khi bác sĩ bận đột xuất phải hủy slot, bảo lưu quyền chờ cho bệnh nhân ở mức ưu tiên cao.
- **US-07:** Đăng ký chờ hộ bệnh nhân và gán mức ưu tiên khẩn cấp (`urgent`).
- **US-08:** Xem danh sách chờ theo khoa, hủy hộ và chấp nhận đề xuất hộ qua điện thoại.

### Quản trị hệ thống (`US-09` → `US-11`)
- **US-09:** Tự động quét thu hồi đề xuất quá hạn 15 phút và chuyển tiếp cho người kế tiếp.
- **US-10:** Tự động bỏ qua ứng viên bị trùng lịch khám cá nhân (`SCHEDULE_CONFLICT`).
- **US-11:** Bảo vệ giao dịch đồng thời để tuyệt đối không xảy ra đặt trùng chỗ (Double Booking).

*Ghi chú: Toàn bộ 11 User Stories đều thuộc mức Must Have (P1) cho bản MVP; bác sĩ không đăng nhập nên nhân viên y tế thực hiện các thao tác chặn/hủy slot.*

**Speaking note (~45 giây):**
Từ yêu cầu nghiệp vụ, nhóm phân rã thành 11 User Stories chuẩn mực chia cho 3 nhóm actor. Bệnh nhân có 4 story để đăng ký, chọn bác sĩ, phản hồi đề xuất 15 phút và tự hủy. Nhân viên y tế có 4 story để tự động lấp slot, bảo lưu lượt khi bác sĩ bận, đăng ký hộ ca khẩn cấp và hỗ trợ thao tác hộ. Quản trị hệ thống có 3 story bảo đảm thu hồi quá hạn tự động, tránh trùng lịch cá nhân và chống đặt trùng chỗ.

---

## Slide 4 — Acceptance Criteria & Business Rules (AC & BR)
<!-- layout: table -->

| Nhóm tình huống | Tiêu chí chấp nhận (Given – When – Then) | Quy tắc nghiệp vụ (BR) |
| --- | --- | --- |
| **Đăng ký chờ** (`AC-01.1` → `01.7`) | Chỉ tạo lượt `waiting` đúng ngày muốn khám khi chuyên khoa hết slot; còn slot → `409 SLOTS_AVAILABLE`; trùng khoa → `409 ALREADY_IN_WAITING_LIST`; bệnh nhân gửi `urgent` → `403`. | `BR-WL-01`, `02`, `11`, `12`, `13` |
| **Ghép nối tự động** (`AC-02.1` → `02.4`) | Khi slot trống (còn ≥ 30 phút trước giờ khám), chọn ứng viên theo thứ tự `urgent > FIFO > bác sĩ`; bỏ qua người trùng lịch; khóa slot `reserved` 15 phút. | `BR-WL-03`, `04`, `05`, `09` |
| **Phản hồi đề xuất** (`AC-03.1`, `03.2`) | Bấm **Chấp nhận** (hoặc staff nhận hộ) → tạo lịch `booked` trong transaction; bấm **Từ chối** → `declined`, nhả slot và ghép ngay cho người kế tiếp. | `BR-WL-05`, `06`, `10` |
| **Quá hạn & Hủy** (`AC-01.5`, `03.3`) | Hết 15 phút không phản hồi → `timeoutSweeper` đóng `expired`, nhả slot chuyển người sau; hủy lượt `notified` cũng nhả slot ngay; lượt `waiting` quá ngày tự đóng `expired`. | `BR-WL-06`, `07`, `11` |
| **Ngoại lệ & Xung đột** (`AC-03.4`, `03.5`) | Staff hủy slot `reserved` (bác sĩ bận) → hoàn trả lượt chờ về `waiting` với `urgent`; bấm Chấp nhận trễ sau hết hạn/hủy → `409 OFFER_NOT_AVAILABLE`. | `BR-WL-08`, ADR-004 |

**Speaking note (~45 giây):**
Mỗi User Story được cụ thể hóa thành bộ Acceptance Criteria theo chuẩn Given-When-Then, bao phủ đủ 5 loại tình huống: Happy Path, Alternative, Exception, Timeout và Conflict, bám sát 13 Business Rules từ BR-WL-01 đến BR-WL-13. Các điểm chốt quan trọng gồm: chỉ đăng ký chờ khi hết slot trong ngày muốn khám, ưu tiên 3 tầng với khoảng đệm 30 phút trước giờ khám, giữ chỗ 15 phút, và hoàn trả ưu tiên cao khi bác sĩ bận đột xuất.

---

## Slide 5 — Thiết kế kiến trúc & Quyết định kỹ thuật (Architecture)
<!-- layout: two-col -->

### Quyết định kiến trúc (Chọn Phương án B)
- **Persistent DB + Sweeper (thay vì RAM timer hay Redis):** Lưu `expires_at` trong PostgreSQL và chạy `timeoutSweeper` quét mỗi 60 giây.
- **Lợi ích:** Khởi động lại server không mất đếm ngược, không thêm dependency, chạy gọn trong 1 lệnh `docker compose up`.
- **Đánh đổi:** Thu hồi đề xuất bỏ mặc trễ tối đa ~60 giây (bấm Từ chối thì nhả ngay).

### Phân lớp, Dữ liệu & Chống tranh chấp
- **Phân lớp:** `Route → Service → Repository` + module dùng chung `src/domain/slotMatching.js` (tránh service gọi service khác).
- **Schema CSDL:** Thêm bảng `waiting_list` (`desired_date`, `created_by`, `accepted_by`, `reserved_slot_id`, `expires_at`), mở rộng `slots.status` (`reserved`, `unavailable`).
- **An toàn tương tranh (ADR-004):** Khóa dòng `FOR UPDATE` trên slot, `FOR UPDATE SKIP LOCKED` khi chọn ứng viên, 2 partial unique index (`uq_patient_active_waiting`, `uq_waiting_reserved_slot`).

**Speaking note (~45 giây):**
Ở giai đoạn thiết kế kiến trúc, nhóm so sánh 3 phương án và chọn Phương án B: lưu hạn 15 phút trong PostgreSQL kết hợp worker quét mỗi 60 giây. Cách này giữ hệ thống gọn nhẹ, bền vững khi restart mà không cần thêm Redis. Kiến trúc tuân thủ phân lớp Route - Service - Repository, tách logic ghép nối vào module domain dùng chung, và dùng khóa dòng FOR UPDATE cùng partial unique index để chống đặt trùng tuyệt đối.

---

## Slide 6 — Phân rã kế hoạch & Quy trình triển khai (Plan → Code)
<!-- layout: flow-table -->

**Spec tuần 2 → Task Plan → Dev Context → Coding → Unit Testing → Code Review → Quality Gate**

| Nhóm Task | Phạm vi triển khai | Kết quả |
| --- | --- | --- |
| **CT-01 → CT-04** | Bảng `waiting_list`, đăng ký chờ (bệnh nhân & staff hộ), xem danh sách cá nhân, hủy lượt chờ. | Hoàn thành |
| **CT-05 → CT-09** | Trạng thái `reserved`, ghép 3 tầng, chấp nhận/từ chối, `timeoutSweeper` 60s, khôi phục khi bác sĩ bận. | Hoàn thành |
| **CT-10 → CT-11** | API & màn hình lễ tân (đăng ký hộ, nhận hộ, hủy hộ), giao diện bệnh nhân (form & banner đếm ngược 15p). | Hoàn thành |
| **T031 → T040 & R9** | Đệm 30p, `desiredDate`, chặn khi còn slot (`409`), chặn bệnh nhân gửi `urgent` (`403`), tự đóng lượt quá ngày. | Hoàn thành |

- **Nguyên tắc "Tài liệu trước, code sau":** Mỗi bước sinh một tài liệu (`task-plan.md`, `development-context.md`, `coding-log.md`, `unit-test-report.md`, `review-report.md`, `development-handoff.md`) và có điểm dừng Human Review.

**Speaking note (~40 giây):**
Thay vì yêu cầu AI viết toàn bộ chức năng trong một lần, nhóm dùng Spec-Kit phân rã thành 11 coding task CT-01 đến CT-11 và 10 task bổ sung T031 đến T040 theo các quyết định làm rõ Q8 đến Q17. Toàn bộ quá trình tuân thủ nghiêm quy tắc tài liệu trước, code sau: sau mỗi bước đều có đầu ra cụ thể và con người kiểm duyệt trước khi đi tiếp.

---

## Slide 7 — Hiện thực mã nguồn (Code Implementation)
<!-- layout: table -->

| Lớp | Thành phần / File chính | Thay đổi nổi bật |
| --- | --- | --- |
| **Database** | `src/db/migrate.js`, `src/db/seed.js` | Migration idempotent (bảng `waiting_list`, 4 index, mở rộng `slots.status`); seed giữ slot `reserved`/`unavailable`. |
| **Domain & Worker** | `src/domain/slotMatching.js`, `src/workers/timeoutSweeper.js` | `matchSlot`, `matchEntry` (15p giữ chỗ, đệm 30p); sweeper quét mỗi 60s đóng đề xuất quá hạn & lượt quá ngày. |
| **Backend (3 tầng)** | `waitingList.routes.js`, `waitingListService.js`, `slotService.js`, `appointmentService.js`, repositories | 100% Raw SQL tham số hóa; khóa dòng transaction; trả lỗi tiếng Việt chuẩn `{ error, code? }`. |
| **Frontend** | `public/index.html`, `views/waitingList.js`, `views/staff.js` | Form đăng ký, banner đếm ngược tự làm mới 15s cho bệnh nhân; màn hình Đăng ký hộ, Nhận hộ, Hủy hộ cho lễ tân. |

- **6 API mới:** `POST /api/waiting-list` · `GET /api/waiting-list/my` · `GET /api/waiting-list` · `DELETE /api/waiting-list/:id` · `POST /:id/accept` · `POST /:id/decline`.
- **Bảo toàn hệ thống:** 16 API cũ giữ nguyên hành vi; **0** thư viện runtime được cài thêm.

**Speaking note (~45 giây):**
Về hiện thực mã nguồn, toàn bộ thay đổi bám sát thiết kế 3 tầng sẵn có của MedBook. Ở tầng dữ liệu, migration viết theo kiểu idempotent với 4 index quan trọng. Tầng domain chứa bộ ghép nối dùng chung và worker quét quá hạn chạy nền. Tổng cộng có 6 API mới phục vụ cả bệnh nhân và nhân viên y tế, đi kèm giao diện web có banner đếm ngược tự làm mới mỗi 15 giây, trong khi 16 API cũ không hề bị ảnh hưởng.

---

## Slide 8 — Kiểm thử tự động (Testing & Verification)
<!-- layout: stats -->

| 89 / 89 | 14 / 14 | 100% |
| --- | --- | --- |
| tổng test PASS (0 fail, `eslint` sạch) trên PostgreSQL 16 thật | test hồi quy của hệ thống gốc giữ nguyên và PASS | AC-01.1 → 03.5, AC-01.6/01.7 và BR-WL-01 → 13 đều có test |

- **Chiến lược không mock DB:** Chạy HTTP thật vào `app` và PostgreSQL 16 thật (reset sạch trước mỗi test) để chứng minh ràng buộc DB và transaction hoạt động đúng.
- **Phân bổ 3 bộ test:** `tests/api.test.js` (14 test gốc) · `tests/matching.test.js` (44 test ghép nối, timeout, đệm 30p, `desiredDate`, R9) · `tests/waitlist.test.js` (31 test đăng ký, phân quyền, hủy, staff).
- **Kiểm thử tương tranh (Concurrency):** 5 request đăng ký trùng cùng lúc → chỉ 1 thành công; 5 lần bấm Chấp nhận (hoặc staff + bệnh nhân cùng bấm) → chỉ 1 lịch hẹn; 2 slot cùng trống → chỉ giữ 1 slot; 5 lần tạo slot trùng giờ → chỉ 1 slot.

**Speaking note (~40 giây):**
Toàn bộ chức năng được kiểm chứng bằng 89 test tự động chạy thật trên PostgreSQL 16, đạt 89/89 pass và không có lỗi lint. Nhóm không mock cơ sở dữ liệu vì các quy tắc cốt lõi nằm ở ràng buộc unique và khóa transaction. 14 test gốc vẫn xanh hoàn toàn, chứng minh không gây hồi quy. Đặc biệt, các kịch bản gửi 5 yêu cầu đồng thời cho đăng ký trùng và chấp nhận đề xuất đều vượt qua chính xác.

---

## Slide 9 — Code Review & Quality Gate
<!-- layout: two-col -->

### Code Review (2 đợt · 0 Critical)
- **Đợt 1 (CT-01, R1 → R8):** Đã sửa ngay **R1 (Major)** cập nhật đồng bộ tài liệu `doc/` theo bảng mới.
- **Đợt 2 (phần còn lại, R9 → R19):** Phát hiện và sửa **R9 (Major)** — sweeper tự đóng `expired` lượt `waiting` quá `desiredDate` (bổ sung +3 test).
- **Còn 1 Major mở (R2):** `server.js` gốc trả nguyên `error.message` DB cho lỗi 500 (ảnh hưởng 16 API cũ → đề xuất tách task riêng). Các Minor R10–R19 ghi nhận không chặn.

### Quality Gate (6 / 6 tiêu chí Đạt)
| Tiêu chí | Kết quả |
| --- | --- |
| 1. Đúng phạm vi (40/40 task) | Đạt |
| 2. Hiện thực đủ BR & AC (`BR-WL-01 → 13`) | Đạt |
| 3. Test chạy thật & đạt (`89/89`, lint 0) | Đạt (lưu ý UI chưa auto) |
| 4. Code Review hoàn thành (2 đợt) | Đạt |
| 5. Không còn Critical Issue | Đạt (còn Major R2) |
| 6. Rủi ro & Known Issues đã ghi nhận | Đạt (`K1 → K16`) |

**Đề xuất Quality Gate: PASS có điều kiện — Ready for QA (chờ nhóm chốt phương án xử lý R2).**

**Speaking note (~45 giây):**
Ở bước review, nhóm thực hiện 2 đợt phủ toàn bộ mã nguồn và không phát hiện lỗi Critical nào. Hai lỗi Major phát sinh trong quá trình phát triển là R1 về đồng bộ tài liệu và R9 về lượt chờ quá ngày muốn khám đều đã được sửa và có test bảo vệ. Chỉ còn 1 lỗi Major R2 có sẵn từ code gốc ở error handler toàn cục nên được đề xuất tách task riêng. Cả 6 tiêu chí Quality Gate đều đạt, đủ điều kiện đề xuất PASS có điều kiện để bàn giao QA.

---

## Slide 10 — Phối hợp AI–Con người & Bàn giao QA
<!-- layout: two-col -->

### AI đề xuất, Con người quyết định
- **AI làm tốt:** Đọc và đối chiếu nhanh bộ spec, phân rã 40 task, sinh code đúng chuẩn 3 tầng & Raw SQL, viết 75 test hành vi, phát hiện lỗi lệch thiết kế và lỗi sót trạng thái (R1, R9).
- **Con người quyết định:** Chốt 17 câu hỏi làm rõ (`Q1 → Q17`), giữ tương thích hệ thống (`patients(id)`, `{ error, code }`), duyệt từng góp ý review và chịu trách nhiệm quyết định cuối cùng tại Quality Gate.

### Bàn giao QA & Bước tiếp theo
- **Hồ sơ bàn giao:** `api-specification.md` (6 API), `development-handoff.md` (K1–K16), `test-cases-tu-acceptance-criteria.md`, hướng dẫn kiểm thử thủ công & `test-so-sanh.sh`.
- **Lưu ý cho QA:** Giao diện đã kiểm tra thủ công, chưa có E2E tự động; quá hạn thu hồi theo chu kỳ 60 giây.
- **Bước tiếp theo:** Xử lý task riêng cho R2 (ẩn lỗi DB 500), thêm test UI tự động, phân trang danh sách chờ và tích hợp thông báo ngoài trình duyệt (SMS/Email).

**Speaking note (~35 giây):**
Tổng kết lại, bài học lớn nhất là AI rất mạnh trong việc đối chiếu spec, sinh code và test đúng quy ước, nhưng con người mới là người chốt nghiệp vụ, kiểm soát phạm vi và ra quyết định chất lượng cuối cùng. Toàn bộ tài liệu bàn giao gồm đặc tả API, bộ test case và danh sách known issues đã sẵn sàng cho QA. Phần trình bày của nhóm đến đây là hết, cảm ơn thầy và các bạn đã lắng nghe.
