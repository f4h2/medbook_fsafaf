# Architecture — Thiết kế kiến trúc của Danh sách chờ

Bộ tài liệu trả lời câu hỏi **"hệ thống làm việc đó bằng cách nào và vì sao chọn cách này"**. Đầu vào là [`../requirements/`](../requirements/README.md); đầu ra là các coding task ở [`../task-plan.md`](../implementation/task-plan.md) và mã nguồn.

Do Phạm Đàm Quân soạn ngày 26/11/2026 (Software Architect, Activity 2 tuần 2). Ngày 15/12/2026 các tài liệu được sửa cho khớp mã nguồn: tên file và hàm, DDL, API, định dạng lỗi, mã BR/AC. Mỗi file có ghi chú "Cập nhật 15/12/2026" nêu chỗ đã sửa.

## Đọc theo thứ tự nào

Năm bước theo quy trình thiết kế; đọc tuần tự để thấy lý do của từng quyết định.

| Bước | File | Nội dung | Kết quả chính |
| --- | --- | --- | --- |
| 1 | [Step1-ImpactAnalysis.md](Step1-ImpactAnalysis.md) | Task context và ma trận tác động lên các thành phần hiện có | Danh sách thành phần phải sửa, thêm, giữ nguyên |
| 2 | [Step2-ArchitectureExploration.md](Step2-ArchitectureExploration.md) | Ba phương án: A (bộ đếm trong RAM), B (hạn giờ lưu DB + sweeper), C (hàng đợi sự kiện Redis/RabbitMQ) | Bảng so sánh phương án |
| 3 | [Step3-ArchitectureDecision.md](Step3-ArchitectureDecision.md) | Trade-off, phản biện độc lập và Architecture Decision Record | **Chọn phương án B**: monolith mở rộng, khóa PostgreSQL, sweeper quét DB mỗi 60 giây |
| 4 | [Step4-ArchitectureBlueprint.md](Step4-ArchitectureBlueprint.md) | Blueprint: thành phần và trách nhiệm, luồng tương tác, DDL, máy trạng thái, danh mục API | Bản thiết kế chuẩn để code theo |
| 5a | [Step5-SecurityAndReliabilityReview.md](Step5-SecurityAndReliabilityReview.md) | Rủi ro bảo mật và độ tin cậy: tranh chấp khi chấp nhận, thông báo thất bại, chấp nhận quá hạn, IDOR, bác sĩ bận | Biện pháp giảm thiểu cho từng rủi ro |
| 5b | [Step5-RequirementTraceabilityReview.md](Step5-RequirementTraceabilityReview.md) | Ma trận truy vết từ yêu cầu tới thành phần kiến trúc | Mọi US trong MVP đều có thành phần chịu trách nhiệm |

## Quyết định kiến trúc cốt lõi

- **Phương án B (Step 3):** hạn 15 phút lưu trong cột `expires_at`, nên khởi động lại server không làm mất đếm ngược; không thêm dependency; chạy trọn trong Docker Compose hiện tại (constitution II). Đánh đổi: đề xuất bỏ mặc bị thu hồi trễ tối đa khoảng 60 giây; bấm "Từ chối" thì nhả slot ngay.
- **Chống tranh chấp:** `FOR UPDATE` khi đổi trạng thái slot, `FOR UPDATE SKIP LOCKED` khi chọn ứng viên, partial unique index `uq_patient_active_waiting` và `uq_waiting_reserved_slot` làm lớp phòng thủ cuối.
- **Phân lớp:** `Route → Service → Repository`; service không gọi service khác, nên phần ghép nối dùng chung nằm ở `src/domain/slotMatching.js` (khác bản 26/11/2026, nơi `appointmentService` gọi `waitingListService`).

## Quy ước viết tắt

Trong các tài liệu hiện thực, `BP` = `Step4-ArchitectureBlueprint.md`, `IA` = `Step1-ImpactAnalysis.md`, `SEC` = `Step5-SecurityAndReliabilityReview.md`. Mã `US`, `AC`, `BR-WL`, `Q` lấy từ [`../requirements/`](../requirements/README.md).

## Điểm blueprint khác code hiện tại

Các điểm này đã được nhóm quyết định giữ theo code và đã ghi vào blueprint:

- `waiting_list.patient_id` trỏ `patients(id)`, không phải `users(id)` (Q13).
- Lỗi trả dạng `{ error, code? }`, không phải `{ error: { code, message } }` (Q14).
- Ghép nối nằm ở module domain, không nằm trong service.

Các bổ sung sau thiết kế gốc: khoảng đệm 30 phút (BR-WL-09), chấp nhận hộ và cột `accepted_by` (BR-WL-10), cột `desired_date` (BR-WL-11).

## Liên quan

- Yêu cầu: [`../requirements/`](../requirements/README.md)
- Hợp đồng API chi tiết: [`../api-specification.md`](../implementation/api-specification.md)
- Hiện thực và kiểm thử: [`../coding-log.md`](../implementation/coding-log.md), [`../unit-test-report.md`](../testing/unit-test-report.md)
