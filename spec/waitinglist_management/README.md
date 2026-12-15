# Waiting List Management — Bộ đặc tả

Tài liệu của chức năng **Dynamic Appointment Rescheduling & Waiting List Management** của MedBook, xếp theo giai đoạn làm việc: yêu cầu → kiến trúc → hiện thực → kiểm thử.

Trạng thái (16/12/2026): đã hiện thực toàn bộ CT-01 → CT-11 và T031 → T040; `npm test` 89/89 đạt. Code review đã phủ toàn bộ, R9 đã sửa; còn Major R2 chưa xử lý (xem [`testing/review-report.md`](testing/review-report.md), [`testing/development-handoff.md`](testing/development-handoff.md)).

## Cấu trúc

| Thư mục | Trả lời câu hỏi | Mục lục |
| --- | --- | --- |
| [`requirements/`](requirements/README.md) | Làm gì và vì sao: user story, quy tắc nghiệp vụ, tiêu chí chấp nhận, các quyết định đã chốt | [README](requirements/README.md) |
| [`architecture/`](architecture/README.md) | Làm bằng cách nào: phân tích tác động, phương án, quyết định, blueprint, review bảo mật | [README](architecture/README.md) |
| [`implementation/`](implementation/) | Đã làm gì: kế hoạch task, bối cảnh, nhật ký code, hợp đồng API | bảng dưới |
| [`testing/`](testing/) | Đã kiểm chứng ra sao: test case, báo cáo test, review, bàn giao QA | bảng dưới |
| [`prompts/`](prompts/) | Đề bài và slide của workshop WB-3, chỉ để tham khảo | bảng dưới |
| `temp/` | Chỗ làm việc tạm: hướng dẫn test so sánh, tài khoản test, các prompt, diff nguồn | không phải tài liệu chính thức |

## `implementation/`

| File | Nội dung |
| --- | --- |
| [task-plan.md](implementation/task-plan.md) | 11 coding task, dependency, trạng thái hiện thực, kết quả `speckit-analyze` |
| [development-context.md](implementation/development-context.md) | Task Context: 8 câu hỏi WB-3 trả lời cho cả chức năng |
| [coding-log.md](implementation/coding-log.md) | Task đã làm, file thay đổi theo lớp, BR đã hiện thực, giả định, phần chưa làm |
| [api-specification.md](implementation/api-specification.md) | 6 endpoint của danh sách chờ: request, response, mã lỗi, ví dụ |

## `testing/`

| File | Nội dung |
| --- | --- |
| [test-cases-tu-acceptance-criteria.md](testing/test-cases-tu-acceptance-criteria.md) | Test case Given–When–Then suy ra từ AC, gắn với test tự động |
| [unit-test-report.md](testing/unit-test-report.md) | 89 test theo scenario, bảng bao phủ AC/BR, phần chưa kiểm thử |
| [review-report.md](testing/review-report.md) | Code review hai đợt: CT-01 (R1 → R8) và phần còn lại (R9 → R19) |
| [development-handoff.md](testing/development-handoff.md) | Đánh giá 6 tiêu chí, known issues K1 → K15, kết luận gửi QA |

## `prompts/`

| File | Nội dung |
| --- | --- |
| [WB-3_Activity_1_Slides.md](prompts/WB-3_Activity_1_Slides.md) | Nội dung slide Activity 1 của WB-3 |

## Nên đọc theo thứ tự nào

1. **Muốn hiểu chức năng:** `requirements/README.md` → `architecture/README.md`.
2. **Muốn biết code đang có gì:** `implementation/coding-log.md` → `implementation/api-specification.md`.
3. **Muốn kiểm thử hoặc nghiệm thu:** `testing/development-handoff.md` → `testing/unit-test-report.md`.

Chạy test và hướng dẫn thử thủ công: `temp/huong-dan-test-so-sanh.md`, `temp/tai-khoan-test.md` và script `test-so-sanh.sh` ở gốc repo.
