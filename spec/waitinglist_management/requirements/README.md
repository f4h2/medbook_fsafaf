# Requirements — Yêu cầu nghiệp vụ của Danh sách chờ

Bộ tài liệu trả lời câu hỏi **"hệ thống phải làm gì và vì sao"** cho chức năng Dynamic Appointment Rescheduling & Waiting List Management của MedBook. Đây là đầu vào của phần thiết kế ([`../architecture/`](../architecture/README.md)) và của phần hiện thực ([`../coding-log.md`](../implementation/coding-log.md)).

Bộ tài liệu do Phạm Đàm Quân soạn ngày 26/11/2026 (Senior Business Analyst, Activity 1 tuần 2). Ngày 15/12/2026 nhóm bổ sung các quyết định mới (Q8 → Q18) và các quy tắc BR-WL-09 → 13 sau khi chạy thử và đối chiếu với week4.

## Đọc theo thứ tự nào

| Thứ tự | File | Nội dung | Dùng khi |
| --- | --- | --- | --- |
| 1 | [BusinessProblem.md](BusinessProblem.md) | Business Problem Canvas (9 mục): vấn đề, các bên liên quan, mục tiêu | Cần hiểu bối cảnh và lý do làm chức năng |
| 2 | [UserStories.md](UserStories.md) | US-01 → US-14 kèm actor, tiêu chí và ràng buộc | Cần biết ai làm gì và để làm gì |
| 3 | [PrioritizedBacklog.md](PrioritizedBacklog.md) | Xếp ưu tiên MoSCoW; US-12 → US-14 (Push/SMS/đặt cọc) bị loại khỏi MVP | Cần biết phạm vi MVP |
| 4 | [BusinessRules.md](BusinessRules.md) | BR-WL-01 → BR-WL-13: giới hạn đăng ký, ưu tiên 3 tầng, tạm giữ 15 phút, đệm 30 phút, `desiredDate`... | Cần biết luật nghiệp vụ chính xác |
| 5 | [AcceptanceCriteria.md](AcceptanceCriteria.md) | 14 AC dạng Given–When–Then (AC-01.1 → AC-03.5), kèm ghi chú AC-01.6, 01.7 | Cần biết khi nào một việc được coi là xong |
| 6 | [RequirementClarificationLog.md](RequirementClarificationLog.md) | Q1 → Q18: câu hỏi mở, tác động, người trả lời, quyết định | Cần biết vì sao một quy tắc được chốt như vậy |
| 7 | [RequirementReview.md](RequirementReview.md) | Rà soát độ đầy đủ, nhất quán của bộ yêu cầu | Cần biết các điểm yếu đã được phát hiện |

## Quy ước mã

| Mã | Ý nghĩa | Nơi định nghĩa |
| --- | --- | --- |
| `US-xx` | User Story | `UserStories.md` |
| `AC-xx.y` | Acceptance Criteria (nhóm xx, mục y) | `AcceptanceCriteria.md` |
| `BR-WL-xx` | Business Rule của danh sách chờ | `BusinessRules.md` |
| `Qx` | Câu hỏi làm rõ yêu cầu | `RequirementClarificationLog.md` |

Các mã này được dùng xuyên suốt `architecture/`, `specs/001-waitlist/`, test và code, nên không đổi số khi sửa nội dung.

## Điều cần biết khi đọc

- **Actor:** chỉ có ba vai trò trên giao diện: Bệnh nhân, Nhân viên y tế, Quản trị hệ thống. Bác sĩ **không đăng nhập**; việc "bác sĩ bận" do nhân viên thao tác (US-05, US-06).
- **Nội dung gốc được giữ nguyên.** Các thay đổi sau 26/11/2026 xuất hiện dưới dạng ghi chú "Cập nhật 15/12/2026" hoặc dòng mới (BR-WL-09 → 13, Q8 → Q18), không ghi đè câu chữ ban đầu.
- **Quyết định đã chốt ngày 15/12/2026:** khoảng đệm 30 phút (Q9), nhân viên chấp nhận hộ (Q10), `doctorId` bị bỏ qua khi `anyDoctor = true` (Q11), câu chữ lỗi (Q12), giữ `patients(id)` (Q13), giữ `{ error, code? }` (Q14), `desiredDate` bắt buộc (Q15), từ chối đăng ký khi còn slot trống (Q16), bệnh nhân gửi `urgent` bị 403 (Q17). Ngày 16/12/2026: khớp đích danh bác sĩ đứng trước FIFO (Q18). Chế tài khi từ chối nhiều lần: không áp dụng trong MVP (Q8).
- **Nguồn đối chiếu:** `AcceptanceCriteria.md` và `BusinessRules.md` là chuẩn khi các tài liệu khác đánh số khác nhau.

## Liên quan

- Thiết kế đáp ứng các yêu cầu này: [`../architecture/`](../architecture/README.md)
- Test case suy ra từ AC: [`../test-cases-tu-acceptance-criteria.md`](../testing/test-cases-tu-acceptance-criteria.md)
- Hợp đồng API: [`../api-specification.md`](../implementation/api-specification.md)
