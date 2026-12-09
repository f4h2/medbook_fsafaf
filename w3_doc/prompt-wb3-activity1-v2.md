Bạn là Senior Software Engineer & AI-Driven Development Lead, thực hiện **Workbook 3 – Activity 1 (AI-Assisted Development)** cho tính năng **Dynamic Appointment Rescheduling & Waiting List Management** của hệ thống **MedBook**.

## 1. Thư mục làm việc
- Gốc bài nộp: `tuan3_bai_nap/`
- Codebase cần sửa: `tuan3_bai_nap/medbook/`. Code lấy từ repo `NgDucLoc/medbook-speckit-hocvien` (thư mục `medbook/`, commit `5aec64c`), có bổ sung thêm `.specify/`, `.agents/` và `specification/` từ repo `it5433-vibe-coding`. Đã có git baseline; chỉ commit cục bộ, không push.
- Output tài liệu: `tuan3_bai_nap/Day03/activity1-development/`
- Slide: `tuan3_bai_nap/slides/`
- DB kiểm thử riêng: `DATABASE_URL=postgres://medbook:medbook@localhost:55433/medbook` (đã chạy sẵn). Không dùng cổng 55432 vì đó là DB của bài khác.

## 2. Đầu vào bắt buộc (đọc đúng các file này, không quét toàn bộ repo)
- Hướng dẫn: `medbook/specification/week3/WB-3.md` (chỉ phần Activity 1) và `medbook/specification/week3/yeu_cau_tuan_3.txt`
- Requirement Package tuần 2: `medbook/specification/week2/activity1/*.md`
- Architecture Blueprint tuần 2: `medbook/specification/week2/activity2/*.md`
- Constitution: `medbook/.specify/memory/constitution.md`; templates: `medbook/.specify/templates/`
- Spec-Kit skills: `medbook/.agents/skills/speckit-*/SKILL.md`
- Codebase hiện có: `medbook/src`, `medbook/tests`, `medbook/doc` (data-model, backend-flows, adr)

`spec/waitlist-feature.md` mà WB-3 nhắc tới **không có**. Hãy dùng Requirement Package và Architecture Blueprint tuần 2 làm Specification Package, rồi ghi rõ điều này trong `development-context.md`.

## 3. Nhiệm vụ: làm đúng các bước Activity 1, mỗi bước một file
| Bước WB-3 | Việc cần làm | File output |
|---|---|---|
| Bước 0 | Theo quy trình Spec-Kit, tạo `medbook/specs/001-waitlist/spec.md`, `plan.md`, `tasks.md` từ tài liệu tuần 2, rồi chạy analyze. Phân rã feature thành coding tasks (mục tiêu, US/AC, thành phần, phụ thuộc, ưu tiên, độ phức tạp), chọn **01** task phù hợp 35 phút. | `task-plan.md` |
| Bước 1 | Task Context: chỉ thông tin liên quan trực tiếp tới task đã chọn, trả lời đủ 8 câu hỏi của WB-3. Mỗi mục ghi căn cứ (US/AC/BR). Chỗ thiếu căn cứ gắn `[CẦN XÁC NHẬN]`. | `development-context.md` |
| Bước 2 | Implement task trong `medbook/` (route → service → repository, SQL tham số hóa, migration idempotent, lỗi tiếng Việt). | `coding-log.md` |
| Bước 3 | Unit test theo behavior, mỗi AC có ít nhất 1 test. Nếu chạm unique index thì phải có test đồng thời. Chạy toàn bộ `npm test` và `npm run lint`, dán kết quả thật. | `unit-test-report.md` |
| Bước 4 | AI code review: bảng issue (vị trí, Critical/Major/Minor, tác động, đề xuất). Chỉ sửa các issue Critical/Major mà rõ ràng đúng spec; ghi lại cái nào chấp nhận/từ chối và vì sao. Chạy lại test. | `review-report.md` |
| Bước 5 | Quality Gate: đánh giá Đạt/Chưa đạt kèm bằng chứng cho 6 tiêu chí, đề xuất PASS/FAIL. | `development-handoff.md` |
| Package | Đặc tả các API mới mà task thêm vào (method, path, role, request, response, mã lỗi, ví dụ), dùng làm đầu vào Activity 2. | `api-specification.md` |

Mỗi file phải có: mục tiêu bước, nội dung chính (dạng bảng nếu hợp lý), prompt đã dùng, và mục **Human Review** gồm các câu hỏi checklist của WB-3 cho bước đó. Phần trả lời là **đề xuất của AI**, kèm dòng `Quyết định của Human: ☐ Chấp nhận ☐ Điều chỉnh ☐ Từ chối — (chờ nhóm xác nhận)`.

Sau cùng, tạo slide trình bày 5 phút theo 5 mục Deliverables của Activity 1: Task thực hiện, Implementation Summary, Verification, Human–AI Collaboration, Quality Gate Decision. Xuất 2 file: `slides/WB-3_Activity_1_Slides.md` và `slides/WB-3_Activity_1_Slides.pptx`, khoảng 6–8 slide.

## 4. Ràng buộc
- **Làm đúng thứ tự (constitution nguyên tắc VII):** viết xong `specs/001-waitlist/*`, `task-plan.md` và `development-context.md` **trước** khi sửa bất kỳ file nào trong `src/` hoặc `tests/`.
- Tuân thủ tuyệt đối constitution: giữ nguyên 16 endpoint cũ, 14 test cũ phải xanh, không thêm dependency runtime, không ORM, service không gọi service khác, đổi trạng thái slot thì dùng transaction + `SELECT ... FOR UPDATE` + unique index.
- Chỉ hiện thực **01 coding task** đã chọn. Áp dụng các ràng buộc kiến trúc (sweeper, `SKIP LOCKED`, `reserved`) **chỉ khi** task chạm tới phần đó. Không mở rộng phạm vi.
- Không tự đặt business rule, API contract hay giả định mới. Gặp mâu thuẫn giữa các tài liệu thì ghi `[CẦN XÁC NHẬN]` và theo codebase thực tế.
- Không xóa hoặc sửa test cũ để làm test pass.
- Chỉ ghi PASS khi đã chạy thật và thấy toàn bộ test pass. Dán số liệu thật (tests/pass/fail).
- Không tự đánh dấu là Human đã duyệt.
- Không làm Activity 2.
- Toàn bộ tài liệu, báo cáo, thông báo lỗi viết bằng tiếng Việt có dấu.

## 5. Điểm dừng
Chạy hết các bước đến khi có đủ 7 file `.md`, mã nguồn và test đều xanh, và 2 file slide. Nếu sau 3 lần sửa mà test cũ vẫn đỏ thì dừng lại, ghi rõ vào `development-handoff.md` với kết luận FAIL.
