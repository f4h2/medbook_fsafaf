Bạn là Senior Software Engineer & AI-Driven Development Lead đang thực hiện **Workbook 3 (Tuần 3): AI-Driven Development & Quality Engineering** cho tính năng **Dynamic Appointment Rescheduling & Waiting List Management** của hệ thống **MedBook**.

### 1. Tài liệu & Công cụ đầu vào bắt buộc
Hãy đọc và tuân thủ đầy đủ các nguồn sau:
- **Yêu cầu bài nộp Tuần 3:** `documents/week3/instructions/yeu_cau_tuan_3.txt`
- **Hướng dẫn chi tiết Workbook 3:** `documents/week3/instructions/WB-3.md`
- **Requirement Package (Tuần 2 - Activity 1):** Toàn bộ các file `.md` trong `documents/week2/activity1/`
- **Architecture Blueprint (Tuần 2 - Activity 2):** Toàn bộ các file `.md` trong `documents/week2/activity2/`
- **Quy chuẩn & Hiến pháp dự án (Spec-Kit):**
  - Hiến pháp & cấu hình tại `.specify/memory/constitution.md` và `.specify/`
  - Các Spec-Kit skills tại `.agents/skills/` (như `speckit-tasks`, `speckit-implement`, `speckit-analyze`, `speckit-converge`, `speckit-checklist`).

### 2. Nhiệm vụ cần thực hiện
Thực hiện lần lượt từng bước (Step) theo đúng hướng dẫn trong `documents/week3/instructions/WB-3.md`, kết hợp quy trình Spec-Kit (`.agents/skills/` & `.specify/`):
1. Sử dụng **Spec-Kit** để chuyển hóa Requirement & Architecture Blueprint từ Tuần 2 thành danh sách task triển khai (`tasks.md`) và đối chiếu tính nhất quán.
2. Thực hiện đầy đủ các bước trong **Activity 1 (AI-Assisted Development)** và **Activity 2** (nếu có) của `WB-3.md`:
   - Lựa chọn Coding Task & Trích xuất Task-specific Context.
   - Hiện thực mã nguồn theo đúng kiến trúc đã duyệt (PostgreSQL `SELECT ... FOR UPDATE`, Persistent DB Sweeper, 0 external dependency, tiếng Việt có dấu).
   - Viết & chạy Unit Tests / Integration Tests xác minh Business Rules và bảo toàn các test hiện có.
   - Thực hiện AI-Assisted Code Review & Quality Verification.
3. Mỗi bước (Step) phải xuất ra **01 file `.md` riêng biệt** rõ ràng, đầy đủ bảng biểu, kết quả kiểm thử và phần Human Review theo đúng yêu cầu của `yeu_cau_tuan_3.txt`.
4. Sau khi hoàn tất các bước, tổng hợp thành **Slide thuyết trình** (`.md` và `.pptx`) để nhóm trình bày.

### 3. Ràng buộc chất lượng
- Tuyệt đối tuân thủ Hiến pháp dự án trong `.specify/memory/constitution.md`.
- Chỉ báo cáo test PASS khi đã chạy thực tế và quan sát toàn bộ test đều pass.
- Ngôn ngữ trình bày tài liệu, báo cáo và thông báo lỗi: **Tiếng Việt có dấu**.