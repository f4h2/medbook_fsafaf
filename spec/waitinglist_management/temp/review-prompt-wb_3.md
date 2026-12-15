# Review prompt `prompts/wb_3.md` (repo it5433-vibe-coding)

**Kết luận:** Prompt đi đúng hướng (bám WB-3, bắt buộc tuân thủ constitution, dùng Spec-Kit, cấm báo PASS khi chưa chạy test, tiếng Việt có dấu). Tuy vậy, nếu đưa nguyên văn cho AI thực thi thì sẽ gặp một số lỗi chặn hoặc kết quả lệch so với WB-3. Đã sửa thành bản v2: `prompt-wb3-activity1-v2.md`.

## Các vấn đề phát hiện

| # | Vấn đề | Mức độ | Tác động | Đã sửa trong v2 |
|---|---|---|---|---|
| 1 | Không chỉ ra codebase nào sẽ được sửa. Trong repo, `week3/session_3_activity_1` là gitlink (submodule trỏ tới `nhvthanh246/session_3_activity_1@d82f94a` nhưng không có `.gitmodules`), clone về thì thư mục **rỗng**. | Critical | AI không có source code để implement, hoặc tự tạo code mới không khớp MedBook. | Chỉ rõ codebase `tuan3_bai_nap/medbook/` = code từ `NgDucLoc/medbook-speckit-hocvien` (thư mục `medbook/`) + spec tuần 2 + Spec-Kit. |
| 1b | (Phát hiện khi chạy thử lần 1) Prompt không ép thứ tự "tài liệu trước, code sau". AI nhảy thẳng vào sửa `src/` trước khi có `task-plan.md` / `development-context.md`. | Major | Vi phạm constitution nguyên tắc VII và trình tự Bước 0 → 1 → 2 của WB-3. | Thêm ràng buộc: phải viết xong spec, task-plan và development-context trước khi chạm vào code. |
| 2 | Phạm vi mơ hồ: "Activity 1 và Activity 2 (nếu có)". WB-3 **có** Activity 2 (QA), nên AI sẽ làm luôn cả QA. | Major | Lẫn sản phẩm QA vào bài nộp Activity 1, tốn thời gian. | Chỉ làm Activity 1, Activity 2 nằm ngoài phạm vi. |
| 3 | Không nêu tên/đường dẫn file output cho từng bước, trong khi WB-3 quy định `Day03/activity1-development/...` và Activity 2 cần đúng tên file trong Development Package. | Major | Tên file tự đặt, không khớp đầu vào của Activity 2. | Liệt kê đúng 7 file: `task-plan.md`, `development-context.md`, `coding-log.md`, `unit-test-report.md`, `review-report.md`, `api-specification.md`, `development-handoff.md`. |
| 4 | WB-3 nói input duy nhất là `spec/waitlist-feature.md`, nhưng file này **không có** trong repo. Prompt không nói cách xử lý. | Major | AI có thể bịa nội dung spec package. | Dùng tài liệu tuần 2 làm Specification Package; ghi rõ khoảng trống là `[CẦN XÁC NHẬN]`. |
| 5 | Không có điểm dừng Human-in-the-loop. WB-3 yêu cầu Human Review ở mọi bước, và ở Bước 4 ghi "Không sửa mã nguồn cho đến khi Human xác nhận". | Major | AI tự duyệt thay con người, trái nguyên tắc HITL. | Khi chạy một mạch: AI chỉ **đề xuất** quyết định, mục "Quyết định của Human" để ở trạng thái chờ xác nhận, AI không tự tick "đã duyệt". |
| 6 | Bắt buộc "Persistent DB Sweeper, `SELECT ... FOR UPDATE`" cho mọi trường hợp, trong khi WB-3 chỉ làm **1 coding task** (có thể không chạm tới sweeper). | Minor | AI cố nhồi thêm sweeper, phình phạm vi. | Chỉ áp dụng ràng buộc kiến trúc **nếu** task chạm tới phần đó, không mở rộng phạm vi. |
| 7 | Chuỗi Spec-Kit trong constitution là Specify → Clarify → Plan → Checklist → Tasks → Analyze → Implement → Converge, nhưng prompt chỉ nhắc `tasks`/`analyze`. Repo cũng chưa có `spec.md`/`plan.md`. | Minor | `speckit-tasks` không chạy được nếu thiếu `spec.md`/`plan.md`. | Tạo `specs/001-waitlist/spec.md`, `plan.md`, `tasks.md` từ tài liệu tuần 2, sau đó chạy analyze. |
| 8 | Không nêu môi trường chạy test (DB). | Minor | Test fail vì không có DB, hoặc ghi vào DB của người khác. | Dùng DB riêng `DATABASE_URL=postgres://medbook:medbook@localhost:55433/medbook`. |
| 9 | Slide: chưa nói nội dung theo 5 mục Deliverables của Activity 1. | Minor | Slide lan man. | Slide bám đúng 5 mục: Task, Implementation Summary, Verification, Human–AI Collaboration, Quality Gate Decision. |

## Điểm tốt nên giữ
- Bắt buộc đọc constitution và các Spec-Kit skills.
- "Chỉ báo PASS khi đã chạy thực tế": chống AI báo cáo khống.
- Mỗi bước một file `.md` riêng, có Human Review.
- Tiếng Việt có dấu, thống nhất với constitution.
