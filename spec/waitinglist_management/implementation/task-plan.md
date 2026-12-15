# Bước 0 — Task Planning và Decomposition

**Feature**: Dynamic Appointment Rescheduling & Waiting List Management (MedBook)
**Ngày**: 02/12/2026 · **Người thực hiện**: AI-Assisted Developer (đề xuất) — chờ nhóm duyệt

> **Cập nhật 15/12/2026:** kế hoạch này ban đầu chọn **CT-01** cho khung 35 phút của workshop. Nhóm sau đó đã làm **toàn bộ CT-01 → CT-11** và các task bổ sung T031 → T040; trạng thái từng task ở mục 3 (bảng "Trạng thái hiện thực") và phạm vi thực hiện ở mục 4.

## 1. Mục tiêu bước

Phân rã Specification Package thành các coding task có thể làm độc lập, xác định dependency và thứ tự thực hiện (ban đầu chọn **01** task cho khung 35 phút, về sau làm toàn bộ). Không sinh mã nguồn ở bước này.

## 2. Đầu vào đã dùng

| Đầu vào | Vị trí | Ghi chú |
| --- | --- | --- |
| Requirement Package tuần 2 | `medbook/specification/week2/activity1/*.md` | US-01…US-14, AC-01.1…AC-03.5, BR-WL-01…08, Q1…Q8 |
| Architecture Blueprint tuần 2 | `medbook/specification/week2/activity2/*.md` | DDL `waiting_list`, 5 endpoint, phân lớp |
| Constitution | `medbook/.specify/memory/constitution.md` | 8 nguyên tắc |
| `spec/waitlist-feature.md` | **Không tồn tại** | Thay bằng 2 bộ tài liệu trên |

Theo quy trình Spec-Kit (thực hiện thủ công theo `.agents/skills/speckit-*/SKILL.md`) đã tạo:
`medbook/specs/001-waitlist/spec.md`, `plan.md`, `tasks.md`.

## 3. Danh sách coding task

| ID | Coding task | Mục tiêu | US / AC / BR | Thành phần | Phụ thuộc | Ưu tiên | Độ phức tạp |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **CT-01** | Đăng ký danh sách chờ (bệnh nhân) | Tạo bảng `waiting_list` + `POST /api/waiting-list`, chặn trùng lượt hoạt động | US-01, US-02 · AC-01.1, 01.2, 01.3 · BR-WL-01, 02 | Database, Repository, Service, API | — | P1 | Medium |
| CT-02 | Staff đăng ký hộ, gán `urgent` | Nhân viên tạo lượt chờ ưu tiên cao thay bệnh nhân | US-07 · AC-01.4 · BR-WL-03 | API, Service, Database | CT-01 | P1 | Low–Medium |
| CT-03 | Xem lượt chờ cá nhân | `GET /api/waiting-list/my` trả lượt chờ + đề xuất + thời gian còn lại | US-03 | API, Service, Repository | CT-01 | P1 | Low |
| CT-04 | Hủy lượt chờ | `DELETE /api/waiting-list/:id`, kiểm tra sở hữu | US-04, US-08 · AC-01.5 · BR-WL-07 | API, Service, Repository | CT-01 (nhánh `notified` cần CT-06) | P1 | Low |
| CT-05 | Mở rộng trạng thái slot | Thêm `reserved`, `unavailable` vào `slots.status` | BR-WL-05 · AC-03.4 | Database, truy vấn slot, UI | — | P1 | Medium |
| CT-06 | Engine ghép nối 3 tầng | Chọn ứng viên, bỏ qua trùng lịch, tạm giữ slot 15 phút | US-05, US-10, US-11 · AC-02.1–02.4 · BR-WL-03, 04, 05 | Service, Repository (`FOR UPDATE SKIP LOCKED`), tích hợp hủy lịch | CT-01, CT-05 | P1 | High |
| CT-07 | Chấp nhận / từ chối đề xuất | Tạo appointment hoặc nhả slot cho người kế tiếp | US-03 · AC-03.1, 03.2, 03.5 · BR-WL-05, 06 | API, Service, Transaction | CT-06 | P1 | High |
| CT-08 | Timeout sweeper | Quét mỗi 60 giây, đóng lượt quá hạn, chuyển tiếp | US-09 · AC-03.3 · BR-WL-06 | Worker, Service | CT-06, CT-07 | P1 | Medium–High |
| CT-09 | Nhân viên hủy slot đang `reserved` (bác sĩ bận) | Hoàn trả lượt chờ về `waiting` ưu tiên cao | US-06 · AC-03.4 · BR-WL-08 | slotService, Repository | CT-05, CT-06 | P1 | Medium |
| CT-10 | Staff xem danh sách chờ | Xem theo chuyên khoa | US-08 | API, Service, Repository | CT-01 | P2 | Low |
| CT-11 | Giao diện web | Form đăng ký, banner đếm ngược, nút chấp nhận/từ chối | US-01, US-03 | `public/` (vanilla JS) | CT-01, CT-03, CT-07 | P2 | Medium |

### Dependency giữa các task

```text
CT-01 ──┬──> CT-02, CT-03, CT-04, CT-10
        └──> CT-06 <── CT-05
                 └──> CT-07 ──> CT-08
                 └──> CT-09 <── CT-05
CT-03 + CT-07 ──> CT-11
```

### Trạng thái hiện thực (15/12/2026)

| Task | Trạng thái | Ghi chú |
| --- | --- | --- |
| CT-01 → CT-11 | **Đã hiện thực** (11/11) | Chi tiết: `coding-log.md` mục 3 |
| T031 | Đã hiện thực | Ghép khi đăng ký (sau lần chạy thử 09/12/2026); từ 15/12/2026 chỉ còn là lớp bảo vệ vì BR-WL-12 |
| T032, T033, T034 | Đã hiện thực | Múi giờ phòng khám; banner đề xuất; màn hình lễ tân |
| T035 | Đã hiện thực | Chặn slot chồng giờ của cùng bác sĩ |
| T036, T037, T038 | Đã hiện thực | Chấp nhận hộ; đệm 30 phút; form "Đăng ký hộ" (quyết định 15/12/2026) |
| T039 | Đã hiện thực | `desiredDate` (BR-WL-11) |
| T040 | Đã hiện thực | Từ chối khi còn slot (BR-WL-12) và `403` với `urgent` (BR-WL-13) theo week4 |

## 4. Phạm vi và thứ tự thực hiện

**Phạm vi hiện tại:** toàn bộ CT-01 → CT-11 và T031 → T040 (40 task trong `specs/001-waitlist/tasks.md`, 40/40 đã tick). Ngoài phạm vi: Push/SMS/đặt cọc (US-12 → US-14, đã loại khỏi backlog), đăng nhập cho bác sĩ.

**Thứ tự đã làm:**

1. **Đợt 1 — CT-01** (khung 35 phút của workshop, 02/12/2026), vì:
   - **Là gốc của mọi dependency**: mọi task khác cần bảng `waiting_list` và có dữ liệu lượt chờ (PrioritizedBacklog: "Entry Point bắt buộc").
   - **Vừa khung 35 phút**: 1 bảng, 1 endpoint, 3 AC rõ ràng (Given–When–Then đầy đủ); không đụng trạng thái slot nên không cần `reserved`, `SKIP LOCKED`, sweeper.
   - **Rủi ro thấp với hệ thống đang chạy**: chỉ **thêm** bảng và endpoint mới; không sửa logic 16 endpoint cũ.
   - **Vẫn có bài toán kỹ thuật đáng kiểm chứng**: BR-WL-01 cần partial unique index làm lớp phòng thủ cuối và test đồng thời (constitution V, VIII).
2. **Đợt 2 — CT-02 → CT-11**, theo dependency ở mục 3: CT-05 trước CT-06, CT-06 trước CT-07, CT-08 và CT-09; CT-11 sau cùng.
3. **Đợt 3 — T031 → T035**, sau lần chạy thử ngày 09/12/2026.
4. **Đợt 4 — T036 → T040**, theo quyết định của nhóm ngày 15/12/2026 và theo week4.

**Phạm vi của đợt 1 (CT-01), giữ lại làm lịch sử:** migration `waiting_list` + 3 index; `POST /api/waiting-list` cho role `patient`; `anyDoctor` mặc định `true`; chỉ định bác sĩ với `anyDoctor=false`; 409 `ALREADY_IN_WAITING_LIST`. Ngoài phạm vi của đợt 1: các task còn lại.

## 5. Kết quả `speckit-analyze` (chỉ đọc, trên spec.md / plan.md / tasks.md)

### Báo cáo phân tích đặc tả

Kết quả của lần phân tích ngày 02/12/2026, trước khi code CT-01. Tình trạng xử lý hiện nay nằm ở bảng ngay dưới báo cáo.

| Mã | Loại vấn đề | Mức độ nghiêm trọng | Vị trí | Tóm tắt | Đề xuất xử lý |
| --- | --- | --- | --- | --- | --- |
| D1 | Nguyên tắc dự án | NGHIÊM TRỌNG (không thuộc CT-01) | BP §1.2, spec.md FR-006, tasks.md CT-06 | BP cho `appointmentService.cancelAppointment()` gọi `waitingListService.matchWaitingListForSlot()` → trái nguyên tắc III "Service không gọi chéo Service" | Người phụ trách nghiệp vụ/kiến trúc quyết định trước CT-06 (ví dụ: route gọi tuần tự 2 service, hoặc đưa logic ghép nối xuống repository + service chung). [CẦN XÁC NHẬN] |
| F1 | Không nhất quán | CAO | BP §3.2, IA dòng 114 vs `src/db/migrate.js` | `waiting_list.patient_id → users(id)` trong BP; codebase dùng `patients(id)` | Theo codebase `patients(id)`; ghi [CẦN XÁC NHẬN] |
| F2 | Không nhất quán | CAO | IA dòng 44, 82 vs `server.js` | Định dạng lỗi `{ error: { code, message } }` vs `{ error: "..." }` | Giữ `{ error }`, chỉ bổ sung `code` (không phá 14 test cũ) |
| F3 | Không nhất quán | TRUNG BÌNH | BP §1.1 | Tên file/thư mục (`waitingListRoutes.js`, `src/middlewares/`, `src/database/db.js`) không có trong repo | Theo quy ước repo `*.routes.js`, `src/middleware/`, `src/db/pool.js` |
| F4 | Không nhất quán | TRUNG BÌNH | `AcceptanceCriteria.md` Bảng 2, 3 | Gán nhãn "US-02", "US-03" cho nội dung khác `UserStories.md` | Ánh xạ theo nội dung (spec.md) |
| F5 | Không nhất quán | TRUNG BÌNH | IA dòng 148 vs BP §4 | `GET /api/waiting-list` (staff) có ở IA nhưng không có trong 5 endpoint của BP | Để ở CT-10, chờ xác nhận |
| C1 | Thiếu quy định | TRUNG BÌNH | AC-01.4, BP §3.2 | "Lưu mã nhân viên tạo yêu cầu" nhưng DDL không có cột; contract không có `patientId` cho staff | Tách thành CT-02, chặn bởi [CẦN XÁC NHẬN] |
| C2 | Thiếu quy định | TRUNG BÌNH | US-01 | "Khi đã hết slot" — không có BR quy định có chặn đăng ký khi còn slot hay không | Không chặn trong CT-01; [CẦN XÁC NHẬN] |
| C3 | Thiếu quy định | THẤP | BP §4 | Contract chưa có mã lỗi cho chuyên khoa/bác sĩ không tồn tại, bác sĩ khác khoa | Dùng mã HTTP theo quy ước codebase (400/404), ghi [CẦN XÁC NHẬN] câu chữ |
| B1 | Mơ hồ | THẤP | BP §3.2 chú thích DDL vs BR-WL-03 bậc 3 | `doctor_id` NULL khi `any_doctor=true` vs "khớp đích danh bác sĩ" | Theo DDL; [CẦN XÁC NHẬN] |

**Tóm tắt mức độ bao phủ (CT-01):**

| Requirement | Có task? | Task IDs | Ghi chú |
| --- | --- | --- | --- |
| FR-001 | Có | T003, T007, T010, T011, T006 | |
| FR-002 | Có | T008, T010, T006 | |
| FR-003 | Có | T003, T010, T006 (gồm test đồng thời) | |
| FR-004 | Một phần | T010 (ép `normal`) | Nhánh staff thuộc CT-02 |
| FR-005 … FR-012 | Chưa (ngoài phạm vi) | CT-03 … CT-11 | |
| FR-013 | Có | T013 | |

**Thống kê:** 13 FR · 13 task chi tiết cho CT-01 + 10 task lập trình còn lại · Mức độ bao phủ FR của CT-01: 4/4 · Điểm mơ hồ: 1 · Trùng lặp: 0 · Mức nghiêm trọng: 1 (không chặn CT-01).

**Việc cần làm tiếp theo:** Có thể triển khai CT-01 (không có vấn đề nghiêm trọng thuộc phạm vi). Người phụ trách cần giải quyết D1 trước CT-06.

### Tình trạng xử lý các phát hiện (15/12/2026)

| Mã | Tình trạng |
| --- | --- |
| D1 | Đã xử lý: ghép nối nằm ở `src/domain/slotMatching.js`, chạy trong transaction của nơi gọi, nên service không gọi service (constitution III) |
| F1 | Đã chốt (Q13): giữ `patients(id)` |
| F2 | Đã chốt (Q14): giữ `{ error, code? }` |
| F3, F4 | Đã xử lý trong `Step4`, `Step1`, `Step5` (tên file, đánh số BR/AC theo `BusinessRules.md` và `AcceptanceCriteria.md`) |
| F5 | Đã hiện thực ở CT-10 (`GET /api/waiting-list`) |
| C1 | Đã hiện thực ở CT-02 (cột `created_by`, `patientId` cho staff) |
| C2 | Đã chốt (Q16): còn slot trống thì từ chối `409` (BR-WL-12) |
| C3 | Đã duyệt câu chữ lỗi (Q12) |
| B1 | Đã chốt (Q11): `doctorId` gửi kèm `anyDoctor = true` bị bỏ qua |

## 6. Prompt đã dùng

> Bạn là một Technical Lead đang lập kế hoạch phát triển chức năng **Dynamic Appointment Rescheduling & Waiting List Management** cho hệ thống MedBook. Dựa trên AI-Ready Specification Package (thay bằng `specification/week2/activity1/*.md`) và Architecture Blueprint (`specification/week2/activity2/*.md`), hãy phân rã feature thành các coding tasks có thể triển khai độc lập. Không sinh mã nguồn. Với mỗi task, xác định: mục tiêu, User Story và Acceptance Criteria liên quan, thành phần chính bị ảnh hưởng, task phụ thuộc, mức độ ưu tiên, độ phức tạp (Low/Medium/High). Cuối cùng đề xuất một coding task phù hợp nhất cho workshop 35 phút và giải thích lý do. Sau đó chạy `speckit-analyze` (chỉ đọc) trên `specs/001-waitlist/`.

## 7. Human Review

| Câu hỏi checklist (WB-3) | Đề xuất của AI |
| --- | --- |
| Feature đã được phân rã thành các task hợp lý chưa? | Đề xuất: hợp lý — 11 task bám theo nhóm AC và theo lớp kiến trúc. |
| Mỗi task có phạm vi rõ ràng và có thể triển khai độc lập không? | Phần lớn có; CT-04 nhánh `notified` và CT-02 phụ thuộc điểm [CẦN XÁC NHẬN]. |
| Các dependency giữa các task đã chính xác chưa? | Đề xuất: đúng theo luồng dữ liệu; cần Human xác nhận CT-05 trước CT-06. |
| Coding Task được chọn có phù hợp với thời lượng workshop không? | Có với CT-01 (1 bảng, 1 endpoint, 3 AC); sau đó nhóm làm toàn bộ các task. |
| Task có bám sát User Story và Acceptance Criteria không? | Có — US-01/US-02, AC-01.1–01.3, BR-WL-01/02. |
| Có task nào vượt ngoài phạm vi feature không? | Không; US-12–US-14 (Push/SMS/đặt cọc) đã bị loại theo PrioritizedBacklog. |
| Nhóm đã thống nhất Coding Task sẽ triển khai chưa? | Nhóm đã triển khai toàn bộ CT-01 → CT-11 và T031 → T040; chờ xác nhận chính thức. |

Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)
